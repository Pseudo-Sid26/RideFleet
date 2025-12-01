import cron from 'node-cron';
import Booking from '../models/Booking.model';
import Car from '../models/Car.model';
import User from '../models/User.model';
import { emailService } from './email';
import { smsService } from './sms';
import { socketService } from '../config/socket';
import { logger } from './logger';

/**
 * Scheduler utility for automated background tasks
 * - Auto-expire booking requests after 2 hours
 * - Send trip reminders (24h and 1h before)
 * - Document expiry reminders for owners
 * - Loyalty points processing
 */

// Auto-expire booking requests after 2 hours if owner doesn't respond
const expireOldBookingRequests = async (): Promise<void> => {
  try {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    
    const expiredBookings = await Booking.find({
      status: 'requested',
      createdAt: { $lt: twoHoursAgo },
    }).populate('passengerId', 'email phone profile.firstName')
      .populate('carId', 'details.make details.model');
    
    for (const booking of expiredBookings) {
      // Update booking status to expired
      booking.status = 'cancelled';
      booking.cancellation = {
        cancelledBy: 'admin', // System acts as admin for auto-expire
        reason: 'Booking request expired - Owner did not respond within 2 hours',
        refundAmount: 0,
        penaltyAmount: 0,
        date: new Date(),
      };
      booking.timeline.push({
        status: 'cancelled',
        timestamp: new Date(),
        note: 'Auto-expired: No response from owner within 2 hours',
      });
      await booking.save();
      
      // Notify passenger
      const passenger = booking.passengerId as any;
      const car = booking.carId as any;
      
      if (passenger?.email) {
        await emailService.sendBookingCancelledEmail(passenger.email, {
          userName: passenger.profile?.firstName || 'Customer',
          bookingNumber: booking.bookingNumber,
          carName: `${car?.details?.make || ''} ${car?.details?.model || ''}`.trim() || 'Car',
          pickupDate: booking.tripDetails?.pickupDateTime || new Date(),
          reason: 'Owner did not respond within 2 hours',
          refundAmount: 0,
          cancelledBy: 'System',
        });
      }
      
      // Send socket notification
      socketService.sendNotification(passenger._id.toString(), {
        type: 'booking_cancelled',
        title: 'Booking Request Expired',
        message: `Your booking request #${booking.bookingNumber} has expired as the owner did not respond in time.`,
        data: { bookingId: booking._id.toString() },
        timestamp: new Date(),
      });
      
      logger.info(`Auto-expired booking: ${booking.bookingNumber}`);
    }
    
    if (expiredBookings.length > 0) {
      logger.info(`Expired ${expiredBookings.length} old booking requests`);
    }
  } catch (error) {
    logger.error('Error expiring old booking requests:', error);
  }
};

// Send trip reminders (24 hours before)
const sendTripReminders24h = async (): Promise<void> => {
  try {
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const in25Hours = new Date(now.getTime() + 25 * 60 * 60 * 1000);
    
    const upcomingBookings = await Booking.find({
      status: 'confirmed',
      'tripDetails.pickupDateTime': { $gte: in24Hours, $lt: in25Hours },
      'reminders.sent24h': { $ne: true },
    }).populate('passengerId', 'email phone profile.firstName')
      .populate('ownerId', 'email phone profile.firstName')
      .populate('carId', 'details.make details.model details.registrationNumber')
      .populate('assignedDriverId', 'personalInfo.firstName personalInfo.lastName personalInfo.phone');
    
    for (const booking of upcomingBookings) {
      const passenger = booking.passengerId as any;
      const owner = booking.ownerId as any;
      const car = booking.carId as any;
      const driver = booking.assignedDriverId as any;
      
      const carName = `${car?.details?.make || ''} ${car?.details?.model || ''}`.trim();
      const pickupTime = new Date(booking.tripDetails.pickupDateTime).toLocaleString('en-IN');
      
      // Send reminder to passenger
      if (passenger?.email) {
        await emailService.sendTripReminderEmail(passenger.email, {
          passengerName: passenger.profile?.firstName || 'Customer',
          bookingNumber: booking.bookingNumber,
          carName,
          pickupDate: booking.tripDetails.pickupDateTime,
          pickupLocation: booking.tripDetails.pickupLocation.address,
          dropLocation: booking.tripDetails.dropLocation?.address || 'As directed',
          driverName: driver ? `${driver.personalInfo?.firstName || ''} ${driver.personalInfo?.lastName || ''}`.trim() : undefined,
          driverPhone: driver?.personalInfo?.phone,
        });
      }
      
      // Send SMS reminder to passenger
      if (passenger?.phone) {
        await smsService.sendSMS(
          passenger.phone,
          `🚗 RideFleet Reminder: Your trip with ${carName} is scheduled for ${pickupTime}. Be ready!`
        );
      }
      
      // Send reminder to owner
      if (owner?.email) {
        await emailService.sendCustomEmail({
          to: owner.email,
          subject: `Trip Reminder: Booking #${booking.bookingNumber} tomorrow`,
          html: `
            <h2>Trip Reminder</h2>
            <p>You have a booking scheduled for tomorrow!</p>
            <p><strong>Booking:</strong> #${booking.bookingNumber}</p>
            <p><strong>Car:</strong> ${carName} (${car?.details?.registrationNumber || 'N/A'})</p>
            <p><strong>Pickup:</strong> ${pickupTime}</p>
            <p><strong>Passenger:</strong> ${passenger?.profile?.firstName || 'Customer'}</p>
            <p>Please ensure the car is ready and driver is assigned.</p>
          `,
        });
      }
      
      // Mark reminder as sent
      await Booking.updateOne(
        { _id: booking._id },
        { $set: { 'reminders.sent24h': true, 'reminders.sent24hAt': new Date() } }
      );
      
      logger.info(`Sent 24h reminder for booking: ${booking.bookingNumber}`);
    }
  } catch (error) {
    logger.error('Error sending 24h trip reminders:', error);
  }
};

// Send trip reminders (1 hour before)
const sendTripReminders1h = async (): Promise<void> => {
  try {
    const now = new Date();
    const in1Hour = new Date(now.getTime() + 60 * 60 * 1000);
    const in2Hours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    
    const upcomingBookings = await Booking.find({
      status: 'confirmed',
      'tripDetails.pickupDateTime': { $gte: in1Hour, $lt: in2Hours },
      'reminders.sent1h': { $ne: true },
    }).populate('passengerId', 'email phone profile.firstName')
      .populate('carId', 'details.make details.model');
    
    for (const booking of upcomingBookings) {
      const passenger = booking.passengerId as any;
      const car = booking.carId as any;
      const carName = `${car?.details?.make || ''} ${car?.details?.model || ''}`.trim();
      
      // Send SMS reminder
      if (passenger?.phone) {
        await smsService.sendSMS(
          passenger.phone,
          `🚗 Your ${carName} trip is in 1 HOUR! Booking #${booking.bookingNumber}. Be ready at pickup location.`
        );
      }
      
      // Socket notification
      socketService.sendNotification(passenger._id.toString(), {
        type: 'system',
        title: 'Trip Starting Soon!',
        message: `Your trip with ${carName} starts in 1 hour. Please be ready at the pickup location.`,
        data: { bookingId: booking._id.toString() },
        timestamp: new Date(),
      });
      
      // Mark reminder as sent
      await Booking.updateOne(
        { _id: booking._id },
        { $set: { 'reminders.sent1h': true, 'reminders.sent1hAt': new Date() } }
      );
      
      logger.info(`Sent 1h reminder for booking: ${booking.bookingNumber}`);
    }
  } catch (error) {
    logger.error('Error sending 1h trip reminders:', error);
  }
};

// Document expiry reminders for owners (30 days, 7 days, 1 day before)
const sendDocumentExpiryReminders = async (): Promise<void> => {
  try {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const in1Day = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    
    // Find cars with expiring documents
    const carsWithExpiringDocs = await Car.find({
      isActive: true,
      $or: [
        { 'documents.insurance.expiryDate': { $lte: in30Days, $gt: now } },
        { 'documents.registration.expiryDate': { $lte: in30Days, $gt: now } },
        { 'documents.permit.expiryDate': { $lte: in30Days, $gt: now } },
        { 'documents.fitness.expiryDate': { $lte: in30Days, $gt: now } },
        { 'documents.pollution.expiryDate': { $lte: in30Days, $gt: now } },
      ],
    }).populate('ownerId', 'email phone profile.firstName');
    
    for (const car of carsWithExpiringDocs) {
      const owner = car.ownerId as any;
      const carName = `${car.details?.make || ''} ${car.details?.model || ''}`.trim();
      const expiringDocs: string[] = [];
      
      // Check each document type
      const docTypes = ['insurance', 'registration', 'permit', 'fitness', 'pollution'] as const;
      
      for (const docType of docTypes) {
        const doc = car.documents?.[docType];
        if (doc?.expiryDate) {
          const expiryDate = new Date(doc.expiryDate);
          const daysUntilExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
          
          if (daysUntilExpiry <= 1) {
            expiringDocs.push(`${docType.toUpperCase()} expires TOMORROW!`);
          } else if (daysUntilExpiry <= 7) {
            expiringDocs.push(`${docType.toUpperCase()} expires in ${daysUntilExpiry} days`);
          } else if (daysUntilExpiry <= 30) {
            expiringDocs.push(`${docType.toUpperCase()} expires in ${daysUntilExpiry} days`);
          }
        }
      }
      
      if (expiringDocs.length > 0 && owner?.email) {
        await emailService.sendCustomEmail({
          to: owner.email,
          subject: `⚠️ Document Expiry Alert: ${carName}`,
          html: `
            <h2>Document Expiry Reminder</h2>
            <p>Hi ${owner.profile?.firstName || 'Owner'},</p>
            <p>The following documents for your car <strong>${carName}</strong> (${car.details?.registrationNumber || 'N/A'}) are expiring soon:</p>
            <ul>
              ${expiringDocs.map(doc => `<li style="color: #d32f2f;">${doc}</li>`).join('')}
            </ul>
            <p>Please renew these documents to keep your car available for bookings.</p>
            <p><strong>Note:</strong> Cars with expired documents will be automatically marked as unavailable.</p>
          `,
        });
        
        logger.info(`Sent document expiry reminder for car: ${car.details?.registrationNumber}`);
      }
    }
    
    // Auto-disable cars with expired documents
    const carsWithExpiredDocs = await Car.find({
      isActive: true,
      'availability.status': { $ne: 'maintenance' },
      $or: [
        { 'documents.insurance.expiryDate': { $lt: now } },
        { 'documents.registration.expiryDate': { $lt: now } },
        { 'documents.permit.expiryDate': { $lt: now } },
      ],
    });
    
    for (const car of carsWithExpiredDocs) {
      car.availability.status = 'maintenance';
      await car.save();
      logger.info(`Auto-disabled car due to expired documents: ${car.details?.registrationNumber}`);
    }
  } catch (error) {
    logger.error('Error sending document expiry reminders:', error);
  }
};

// Award loyalty points for completed bookings
const processLoyaltyPoints = async (): Promise<void> => {
  try {
    // Find completed bookings that haven't had points awarded yet
    const completedBookings = await Booking.find({
      status: 'completed',
      'loyalty.pointsAwarded': { $ne: true },
    }).populate('passengerId');
    
    for (const booking of completedBookings) {
      const passenger = booking.passengerId as any;
      
      // Calculate points: 1 point per ₹100 spent
      const pointsEarned = Math.floor((booking.pricing?.totalAmount || 0) / 100);
      
      if (pointsEarned > 0 && passenger) {
        // Update user's loyalty points
        await User.updateOne(
          { _id: passenger._id },
          {
            $inc: { 'loyalty.points': pointsEarned, 'loyalty.totalEarned': pointsEarned },
            $push: {
              'loyalty.history': {
                type: 'earned',
                points: pointsEarned,
                description: `Earned from booking #${booking.bookingNumber}`,
                bookingId: booking._id,
                date: new Date(),
              },
            },
          }
        );
        
        // Mark booking as points awarded
        await Booking.updateOne(
          { _id: booking._id },
          { $set: { 'loyalty.pointsAwarded': true, 'loyalty.pointsEarned': pointsEarned } }
        );
        
        // Notify user
        socketService.sendNotification(passenger._id.toString(), {
          type: 'payment_received',
          title: 'Loyalty Points Earned!',
          message: `You earned ${pointsEarned} loyalty points from your recent trip!`,
          data: { bookingId: booking._id.toString() },
          timestamp: new Date(),
        });
        
        logger.info(`Awarded ${pointsEarned} loyalty points for booking: ${booking.bookingNumber}`);
      }
    }
  } catch (error) {
    logger.error('Error processing loyalty points:', error);
  }
};

// Calculate and process owner payouts
const processOwnerPayouts = async (): Promise<void> => {
  try {
    // Find completed bookings that haven't been paid out yet
    const completedBookings = await Booking.find({
      status: 'completed',
      'payout.processed': { $ne: true },
      'payment.status': 'paid',
    }).populate('ownerId', 'email profile.firstName wallet bankDetails');
    
    for (const booking of completedBookings) {
      const owner = booking.ownerId as any;
      const ownerPayout = booking.pricing?.ownerPayout || 0;
      
      if (ownerPayout > 0 && owner) {
        // Update owner's wallet balance
        await User.updateOne(
          { _id: owner._id },
          {
            $inc: { 'wallet.balance': ownerPayout },
            $push: {
              'wallet.transactions': {
                type: 'credit',
                amount: ownerPayout,
                description: `Payout for booking #${booking.bookingNumber}`,
                reference: `PAYOUT_${booking._id}`,
                date: new Date(),
              },
            },
          }
        );
        
        // Mark booking as paid out
        await Booking.updateOne(
          { _id: booking._id },
          {
            $set: {
              'payout.processed': true,
              'payout.amount': ownerPayout,
              'payout.processedAt': new Date(),
            },
          }
        );
        
        // Notify owner
        socketService.sendNotification(owner._id.toString(), {
          type: 'payment_received',
          title: 'Payout Received!',
          message: `₹${ownerPayout.toLocaleString('en-IN')} has been added to your wallet for booking #${booking.bookingNumber}`,
          data: { bookingId: booking._id.toString() },
          timestamp: new Date(),
        });
        
        logger.info(`Processed payout of ₹${ownerPayout} for booking: ${booking.bookingNumber}`);
      }
    }
  } catch (error) {
    logger.error('Error processing owner payouts:', error);
  }
};

// Initialize all scheduled jobs
export const initializeScheduler = (): void => {
  logger.info('Initializing scheduler...');
  
  // Run every 15 minutes - expire old booking requests
  cron.schedule('*/15 * * * *', expireOldBookingRequests);
  logger.info('✅ Scheduled: Auto-expire bookings (every 15 min)');
  
  // Run every hour - send trip reminders
  cron.schedule('0 * * * *', sendTripReminders24h);
  cron.schedule('0 * * * *', sendTripReminders1h);
  logger.info('✅ Scheduled: Trip reminders (every hour)');
  
  // Run daily at 9 AM - document expiry reminders
  cron.schedule('0 9 * * *', sendDocumentExpiryReminders);
  logger.info('✅ Scheduled: Document expiry reminders (daily 9 AM)');
  
  // Run every 30 minutes - process loyalty points
  cron.schedule('*/30 * * * *', processLoyaltyPoints);
  logger.info('✅ Scheduled: Loyalty points processing (every 30 min)');
  
  // Run every hour - process owner payouts
  cron.schedule('0 * * * *', processOwnerPayouts);
  logger.info('✅ Scheduled: Owner payout processing (every hour)');
  
  logger.info('All scheduled jobs initialized successfully');
};

export default {
  initializeScheduler,
  expireOldBookingRequests,
  sendTripReminders24h,
  sendTripReminders1h,
  sendDocumentExpiryReminders,
  processLoyaltyPoints,
  processOwnerPayouts,
};
