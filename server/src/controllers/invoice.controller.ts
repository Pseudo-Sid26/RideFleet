import { Request, Response, NextFunction } from 'express';
import Booking from '../models/Booking.model';
import Car from '../models/Car.model';
import User from '../models/User.model';
import { generateInvoicePDF } from '../utils/invoice';
import { logger } from '../utils/logger';

// Extend Request to include user
interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
  };
}

// Generate invoice number
const generateInvoiceNumber = (bookingId: string, date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const shortId = bookingId.toString().slice(-6).toUpperCase();
  return `RF-${year}${month}-${shortId}`;
};

// @desc    Generate and download invoice PDF for a booking
// @route   GET /api/invoices/:bookingId
// @access  Private (Passenger, Owner, Admin)
export const downloadInvoice = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { bookingId } = req.params;
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    // Find the booking
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    // Authorization check - only passenger, owner, or admin can download
    const isPassenger = booking.passengerId.toString() === userId;
    const isOwner = booking.ownerId.toString() === userId;
    const isAdmin = userRole === 'admin';

    if (!isPassenger && !isOwner && !isAdmin) {
      res.status(403).json({ message: 'Not authorized to download this invoice' });
      return;
    }

    // Check if booking is in a state where invoice can be generated
    const allowedStatuses = ['confirmed', 'in-progress', 'completed'];
    if (!allowedStatuses.includes(booking.status)) {
      res.status(400).json({ 
        message: `Invoice can only be generated for confirmed, in-progress, or completed bookings. Current status: ${booking.status}` 
      });
      return;
    }

    // Get car details
    const car = await Car.findById(booking.carId);
    if (!car) {
      res.status(404).json({ message: 'Car not found' });
      return;
    }

    // Get passenger details
    const passenger = await User.findById(booking.passengerId);
    if (!passenger) {
      res.status(404).json({ message: 'Passenger not found' });
      return;
    }
    const passengerName = passenger.profile 
      ? `${passenger.profile.firstName || ''} ${passenger.profile.lastName || ''}`.trim() 
      : 'Customer';

    // Get owner details
    const owner = await User.findById(booking.ownerId);
    if (!owner) {
      res.status(404).json({ message: 'Owner not found' });
      return;
    }
    const ownerName = owner.profile 
      ? `${owner.profile.firstName || ''} ${owner.profile.lastName || ''}`.trim() 
      : 'Service Provider';

    // Get last successful transaction for payment ID
    const successfulTransaction = booking.payment.transactions.find(t => t.status === 'success');

    // Prepare invoice data
    const invoiceData = {
      invoiceNumber: generateInvoiceNumber(booking._id.toString(), new Date()),
      invoiceDate: new Date(),
      booking: {
        _id: booking._id.toString(),
        tripType: booking.tripDetails.type,
        pickupLocation: {
          address: booking.tripDetails.pickupLocation.address,
          city: booking.tripDetails.pickupLocation.city,
          state: booking.tripDetails.pickupLocation.state,
        },
        dropLocation: {
          address: booking.tripDetails.dropLocation.address,
          city: booking.tripDetails.dropLocation.city,
          state: booking.tripDetails.dropLocation.state,
        },
        pickupDateTime: booking.tripDetails.pickupDateTime,
        returnDateTime: booking.tripDetails.returnDateTime,
        status: booking.status,
        pricing: {
          basePrice: booking.pricing.baseAmount,
          driverCharge: booking.pricing.driverCharges,
          gstAmount: booking.pricing.gst,
          platformFee: booking.pricing.platformFee,
          discount: booking.pricing.discount,
          totalAmount: booking.pricing.totalAmount,
          advanceAmount: booking.pricing.advanceAmount,
          remainingAmount: booking.pricing.remainingAmount,
        },
      },
      car: {
        brand: car.details.make,
        model: car.details.model,
        registrationNumber: car.details.registrationNumber,
        category: {
          vehicleType: car.category.type,
          seatingCapacity: car.category.seatingCapacity,
        },
      },
      passenger: {
        name: passengerName,
        email: passenger.email,
        phone: passenger.phone || 'N/A',
        gstin: (passenger as any).businessDetails?.gstin,
      },
      owner: {
        name: (owner as any).businessDetails?.businessName || ownerName,
        phone: owner.phone || 'N/A',
        businessName: (owner as any).businessDetails?.businessName,
        gstin: (owner as any).businessDetails?.gstin,
        pan: (owner as any).businessDetails?.pan,
      },
      payment: successfulTransaction ? {
        paymentId: successfulTransaction.transactionId,
        method: successfulTransaction.method,
        paidAt: successfulTransaction.date,
      } : undefined,
      companyDetails: {
        name: 'RideFleet Technologies Pvt. Ltd.',
        gstin: process.env.COMPANY_GSTIN || '29AABCR1234A1ZY',
        pan: process.env.COMPANY_PAN || 'AABCR1234A',
        address: 'Bangalore, Karnataka, India',
        sacCode: '996411', // SAC for Rental services of transport equipment with operator
      },
    };

    logger.info(`Generating invoice ${invoiceData.invoiceNumber} for booking ${bookingId}`);

    // Generate and stream PDF
    generateInvoicePDF(invoiceData, res);

  } catch (error) {
    logger.error('Invoice generation error:', error);
    next(error);
  }
};

// @desc    Get invoice details (without PDF)
// @route   GET /api/invoices/:bookingId/details
// @access  Private (Passenger, Owner, Admin)
export const getInvoiceDetails = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { bookingId } = req.params;
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    const booking = await Booking.findById(bookingId);

    if (!booking) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    // Authorization check
    const isPassenger = booking.passengerId.toString() === userId;
    const isOwner = booking.ownerId.toString() === userId;
    const isAdmin = userRole === 'admin';

    if (!isPassenger && !isOwner && !isAdmin) {
      res.status(403).json({ message: 'Not authorized to view this invoice' });
      return;
    }

    // Get related data
    const car = await Car.findById(booking.carId).select('brand model registrationNumber category images');
    const passenger = await User.findById(booking.passengerId).select('email phone profile');
    const owner = await User.findById(booking.ownerId).select('email phone profile');

    const invoiceNumber = generateInvoiceNumber(booking._id.toString(), booking.createdAt);

    res.status(200).json({
      invoiceNumber,
      booking: {
        _id: booking._id,
        tripType: booking.tripDetails.type,
        pickupLocation: booking.tripDetails.pickupLocation,
        dropLocation: booking.tripDetails.dropLocation,
        pickupDateTime: booking.tripDetails.pickupDateTime,
        returnDateTime: booking.tripDetails.returnDateTime,
        status: booking.status,
        pricing: booking.pricing,
      },
      car,
      passenger,
      owner,
      payment: booking.payment,
      createdAt: booking.createdAt,
    });

  } catch (error) {
    logger.error('Get invoice details error:', error);
    next(error);
  }
};
