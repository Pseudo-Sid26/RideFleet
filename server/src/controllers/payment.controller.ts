import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import { AuthRequest } from '../middleware/auth.middleware';
import Booking, { IBooking } from '../models/Booking.model';
import User from '../models/User.model';
import Car from '../models/Car.model';
import { AppError } from '../middleware/error.middleware';
import { logger } from '../utils/logger';
import { emailService } from '../utils/email';
import { smsService } from '../utils/sms';

// Lazy-initialize Razorpay instance
let razorpayInstance: Razorpay | null = null;

const getRazorpay = (): Razorpay => {
  if (!razorpayInstance) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      console.error('Razorpay credentials not configured. RAZORPAY_KEY_ID:', keyId ? 'set' : 'missing', 'RAZORPAY_KEY_SECRET:', keySecret ? 'set' : 'missing');
      throw new AppError('Payment gateway not configured. Please contact support.', 503);
    }

    console.log('Initializing Razorpay with key:', keyId.substring(0, 10) + '...');
    
    razorpayInstance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
  }
  return razorpayInstance;
};

interface PaymentTransaction {
  transactionId: string;
  amount: number;
  type: 'advance' | 'remaining' | 'refund';
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  method: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  createdAt: Date;
  completedAt?: Date;
  failureReason?: string;
}

const verifyObjectId = (id: string, field: string): void => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${field}`, 400);
  }
};

/**
 * @route   POST /api/payments/initiate
 * @desc    Create Razorpay order for booking payment
 * @access  Private
 */
export const initiatePayment = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { bookingId, paymentType = 'advance' } = req.body;

    if (!bookingId) {
      throw new AppError('Booking ID is required', 400);
    }

    verifyObjectId(bookingId, 'booking ID');

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    // Verify user owns this booking
    if (booking.passengerId.toString() !== req.user.id) {
      throw new AppError('You are not authorized to pay for this booking', 403);
    }

    // Determine amount based on payment type
    let amount: number;
    if (paymentType === 'advance') {
      if (booking.payment.status !== 'pending') {
        throw new AppError('Advance payment has already been made', 400);
      }
      amount = booking.pricing.advanceAmount;
    } else if (paymentType === 'remaining') {
      if (booking.payment.status !== 'partial') {
        throw new AppError('Full payment already completed or advance not paid yet', 400);
      }
      amount = booking.pricing.remainingAmount;
    } else {
      throw new AppError('Invalid payment type. Use "advance" or "remaining"', 400);
    }

    if (amount <= 0) {
      throw new AppError('Invalid payment amount', 400);
    }

    // Create Razorpay order (amount in paise)
    const orderOptions = {
      amount: Math.round(amount * 100),
      currency: 'INR',
      receipt: `booking_${booking.bookingNumber}_${paymentType}`,
      notes: {
        bookingId: booking._id.toString(),
        bookingNumber: booking.bookingNumber,
        paymentType,
        passengerId: req.user.id,
      },
    };

    const razorpayOrder = await getRazorpay().orders.create(orderOptions);

    // Store pending transaction
    const transaction: PaymentTransaction = {
      transactionId: `TXN_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      amount,
      type: paymentType,
      status: 'pending',
      method: booking.payment.method || 'razorpay',
      razorpayOrderId: razorpayOrder.id,
      createdAt: new Date(),
    };

    booking.payment.transactions = booking.payment.transactions || [];
    booking.payment.transactions.push(transaction as any);
    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Payment order created successfully',
      data: {
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        paymentType,
        keyId: process.env.RAZORPAY_KEY_ID,
        prefill: {
          email: req.user.email,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/payments/verify
 * @desc    Verify Razorpay payment signature and update booking
 * @access  Private
 */
export const verifyPayment = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !bookingId) {
      throw new AppError('Missing required payment verification fields', 400);
    }

    verifyObjectId(bookingId, 'booking ID');

    // Verify signature
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      logger.warn('Payment signature verification failed', {
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
      });
      throw new AppError('Payment verification failed - invalid signature', 400);
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    // Find and update the pending transaction
    const transactionIndex = booking.payment.transactions?.findIndex(
      (t: any) => t.razorpayOrderId === razorpay_order_id && t.status === 'pending'
    );

    if (transactionIndex === undefined || transactionIndex < 0) {
      throw new AppError('No pending transaction found for this order', 400);
    }

    const transaction = booking.payment.transactions![transactionIndex] as any;
    transaction.status = 'completed';
    transaction.razorpayPaymentId = razorpay_payment_id;
    transaction.razorpaySignature = razorpay_signature;
    transaction.completedAt = new Date();

    // Update payment status based on transaction type
    if (transaction.type === 'advance') {
      booking.payment.status = 'partial';
      booking.timeline = booking.timeline || [];
      booking.timeline.push({
        status: booking.status,
        timestamp: new Date(),
        note: `Advance payment of ₹${transaction.amount} received`,
      });
    } else if (transaction.type === 'remaining') {
      booking.payment.status = 'completed';
      booking.pricing.remainingAmount = 0;
      booking.timeline = booking.timeline || [];
      booking.timeline.push({
        status: booking.status,
        timestamp: new Date(),
        note: `Remaining payment of ₹${transaction.amount} received`,
      });
    }

    await booking.save();

    logger.info('Payment verified successfully', {
      bookingId: booking._id,
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      amount: transaction.amount,
    });

    // Send payment receipt email
    const [passenger, car] = await Promise.all([
      User.findById(booking.passengerId),
      Car.findById(booking.carId)
    ]);

    if (passenger?.email) {
      const passengerName = passenger.profile.firstName 
        ? `${passenger.profile.firstName} ${passenger.profile.lastName || ''}`.trim()
        : 'Valued Customer';
      const carName = car ? `${car.details.make} ${car.details.model}` : 'your car';
      
      emailService.sendPaymentReceiptEmail(passenger.email, {
        passengerName,
        bookingNumber: booking.bookingNumber,
        carName,
        amount: transaction.amount,
        paymentType: transaction.type === 'advance' ? 'Advance Payment' : 'Final Payment',
        transactionId: razorpay_payment_id,
        paymentDate: new Date(),
        paymentMethod: transaction.method || 'Online Payment',
      }).catch(err => console.error('Failed to send payment receipt email:', err));
    }

    // Send payment SMS notification
    if (passenger?.phone) {
      smsService.sendPaymentReceived(
        passenger.phone,
        transaction.amount,
        booking._id.toString()
      ).catch(err => console.error('Failed to send payment SMS:', err));
    }

    res.status(200).json({
      success: true,
      message: 'Payment verified successfully',
      data: {
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        paymentStatus: booking.payment.status,
        transactionId: transaction.transactionId,
        amount: transaction.amount,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/payments/refund
 * @desc    Process refund for a cancelled booking
 * @access  Private (Admin or Owner)
 */
export const processRefund = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { bookingId, amount, reason } = req.body;

    if (!bookingId) {
      throw new AppError('Booking ID is required', 400);
    }

    verifyObjectId(bookingId, 'booking ID');

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    // Only admin or booking owner (car owner) can process refunds
    const isAdmin = req.user.role === 'admin';
    const isOwner = booking.ownerId.toString() === req.user.id;
    if (!isAdmin && !isOwner) {
      throw new AppError('Only admin or car owner can process refunds', 403);
    }

    // SECURITY: Can only refund cancelled bookings
    if (booking.status !== 'cancelled') {
      throw new AppError('Can only process refunds for cancelled bookings', 400);
    }

    // SECURITY: Check if already refunded
    if (booking.payment.status === 'refunded') {
      throw new AppError('This booking has already been refunded', 400);
    }

    // Find the last completed payment transaction
    const completedTransaction = booking.payment.transactions?.find(
      (t: any) => t.status === 'completed' && t.razorpayPaymentId
    ) as any;

    if (!completedTransaction) {
      throw new AppError('No completed payment found to refund', 400);
    }

    const refundAmount = amount || booking.cancellation?.refundAmount || completedTransaction.amount;

    if (refundAmount <= 0) {
      throw new AppError('Invalid refund amount', 400);
    }

    // SECURITY: Refund amount cannot exceed the paid amount
    const totalPaid = booking.payment.transactions
      ?.filter((t: any) => t.status === 'completed' && t.type !== 'refund')
      .reduce((sum: number, t: any) => sum + t.amount, 0) || 0;
    
    if (refundAmount > totalPaid) {
      throw new AppError(`Refund amount (₹${refundAmount}) cannot exceed paid amount (₹${totalPaid})`, 400);
    }

    // Create Razorpay refund
    const refund = await getRazorpay().payments.refund(completedTransaction.razorpayPaymentId, {
      amount: Math.round(refundAmount * 100), // amount in paise
      notes: {
        bookingId: booking._id.toString(),
        reason: reason || 'Booking cancellation refund',
      },
    });

    // Add refund transaction
    const refundTransaction: PaymentTransaction = {
      transactionId: `REFUND_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      amount: refundAmount,
      type: 'refund',
      status: 'completed',
      method: 'razorpay',
      razorpayPaymentId: refund.id,
      createdAt: new Date(),
      completedAt: new Date(),
    };

    booking.payment.transactions = booking.payment.transactions || [];
    booking.payment.transactions.push(refundTransaction as any);
    booking.payment.status = 'refunded';

    booking.timeline = booking.timeline || [];
    booking.timeline.push({
      status: booking.status,
      timestamp: new Date(),
      note: `Refund of ₹${refundAmount} processed`,
    });

    await booking.save();

    logger.info('Refund processed successfully', {
      bookingId: booking._id,
      refundId: refund.id,
      amount: refundAmount,
    });

    res.status(200).json({
      success: true,
      message: 'Refund processed successfully',
      data: {
        bookingId: booking._id,
        refundId: refund.id,
        refundAmount,
        status: 'processed',
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/payments/history
 * @desc    Get payment history for user
 * @access  Private
 */
export const getPaymentHistory = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const page = Math.max(parseInt((req.query.page as string) || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt((req.query.limit as string) || '10', 10), 1), 50);
    const skip = (page - 1) * limit;

    // Fetch user's bookings with payment transactions
    const bookings = await Booking.find({
      passengerId: new mongoose.Types.ObjectId(req.user.id),
      'payment.transactions.0': { $exists: true },
    })
      .select('bookingNumber pricing payment createdAt tripDetails.pickupDateTime')
      .populate('carId', 'details.make details.model')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const totalCount = await Booking.countDocuments({
      passengerId: new mongoose.Types.ObjectId(req.user.id),
      'payment.transactions.0': { $exists: true },
    });

    // Flatten transactions for easier frontend consumption
    const transactions = bookings.flatMap((booking) => {
      const car = booking.carId as any;
      return (booking.payment.transactions || []).map((t: any) => ({
        transactionId: t.transactionId,
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        carName: car ? `${car.details?.make} ${car.details?.model}` : 'Unknown',
        amount: t.amount,
        type: t.type,
        status: t.status,
        method: t.method,
        createdAt: t.createdAt,
        completedAt: t.completedAt,
      }));
    });

    // Calculate summary
    const summary = {
      totalPaid: transactions
        .filter((t) => t.status === 'completed' && t.type !== 'refund')
        .reduce((sum, t) => sum + t.amount, 0),
      totalRefunded: transactions
        .filter((t) => t.type === 'refund')
        .reduce((sum, t) => sum + t.amount, 0),
      pendingPayments: transactions
        .filter((t) => t.status === 'pending')
        .reduce((sum, t) => sum + t.amount, 0),
    };

    res.status(200).json({
      success: true,
      message: 'Payment history fetched successfully',
      data: {
        transactions,
        summary,
      },
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/payments/webhook
 * @desc    Handle Razorpay webhook events
 * @access  Public
 */
export const webhookHandler = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    // Verify webhook signature if secret is configured
    if (webhookSecret) {
      const signature = req.headers['x-razorpay-signature'] as string;
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(JSON.stringify(req.body))
        .digest('hex');

      if (signature !== expectedSignature) {
        logger.warn('Webhook signature verification failed');
        res.status(400).json({ success: false, message: 'Invalid signature' });
        return;
      }
    }

    const { event, payload } = req.body;

    logger.info('Razorpay webhook received', { event });

    switch (event) {
      case 'payment.captured': {
        const paymentEntity = payload.payment.entity;
        const bookingId = paymentEntity.notes?.bookingId;

        if (bookingId) {
          const booking = await Booking.findById(bookingId);
          if (booking) {
            // Find and update transaction
            const transaction = booking.payment.transactions?.find(
              (t: any) => t.razorpayOrderId === paymentEntity.order_id
            ) as any;

            if (transaction && transaction.status === 'pending') {
              transaction.status = 'completed';
              transaction.razorpayPaymentId = paymentEntity.id;
              transaction.completedAt = new Date();

              if (transaction.type === 'advance') {
                booking.payment.status = 'partial';
              } else if (transaction.type === 'remaining') {
                booking.payment.status = 'completed';
                booking.pricing.remainingAmount = 0;
              }

              await booking.save();
              logger.info('Payment captured via webhook', { bookingId, paymentId: paymentEntity.id });
            }
          }
        }
        break;
      }

      case 'payment.failed': {
        const paymentEntity = payload.payment.entity;
        const bookingId = paymentEntity.notes?.bookingId;

        if (bookingId) {
          const booking = await Booking.findById(bookingId);
          if (booking) {
            const transaction = booking.payment.transactions?.find(
              (t: any) => t.razorpayOrderId === paymentEntity.order_id
            ) as any;

            if (transaction && transaction.status === 'pending') {
              transaction.status = 'failed';
              transaction.failureReason = paymentEntity.error_description || 'Payment failed';
              await booking.save();
              logger.warn('Payment failed via webhook', { bookingId, reason: transaction.failureReason });
            }
          }
        }
        break;
      }

      case 'refund.processed': {
        const refundEntity = payload.refund.entity;
        logger.info('Refund processed via webhook', { refundId: refundEntity.id });
        break;
      }

      default:
        logger.info('Unhandled webhook event', { event });
    }

    res.status(200).json({ success: true, message: 'Webhook processed' });
  } catch (error) {
    logger.error('Webhook processing error', { error });
    // Always return 200 to prevent Razorpay from retrying
    res.status(200).json({ success: false, message: 'Webhook processing error' });
  }
};
