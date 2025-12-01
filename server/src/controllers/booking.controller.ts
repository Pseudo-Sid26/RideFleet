import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Booking, { IBooking } from '../models/Booking.model';
import Car, { ICar } from '../models/Car.model';
import User from '../models/User.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';
import { socketService } from '../config/socket';
import { emailService } from '../utils/email';
import { smsService } from '../utils/sms';

interface PriceBreakdown {
  baseAmount: number;
  driverCharges: number;
  nightCharges: number;
  fuelCharges: number;
  tollCharges: number;
  parkingCharges: number;
  statePermitCharges: number;
  gst: number;
  platformFee: number;
  discount: number;
  totalAmount: number;
  advanceAmount: number;
  remainingAmount: number;
  ownerPayout: number;
  commissionAmount: number;
}

interface EstimateOptions {
  distance?: number;
  duration?: number;
  tripType: IBooking['tripDetails']['type'];
  discount?: number;
}

const roundCurrency = (value: number): number => Math.round(value);

const SUPPORTED_TRIP_TYPES: IBooking['tripDetails']['type'][] = ['one-way', 'round-trip', 'multi-day', 'hourly'];
const SUPPORTED_PAYMENT_METHODS = ['card', 'upi', 'netbanking', 'wallet', 'cash'];

const calculatePricing = (car: ICar, options: EstimateOptions): PriceBreakdown => {
  const distance = Math.max(options.distance ?? car.pricing.minimumKm, car.pricing.minimumKm);
  const baseAmount = distance * car.pricing.baseRatePerKm;

  const durationHours = options.duration ?? car.pricing.minimumDays * 24;
  const tripDays = Math.max(1, Math.ceil(durationHours / 24));

  const driverCharges = tripDays * car.pricing.driverChargePerDay;
  const nightCharges = options.tripType === 'multi-day' || tripDays > 1
    ? Math.max(tripDays - 1, 0) * car.pricing.driverChargePerNight
    : 0;
  const fuelCharges = roundCurrency(Math.max(distance - car.pricing.minimumKm, 0) * (car.pricing.extraKmCharge || 0));
  const tollCharges = 0;
  const parkingCharges = 0;
  const statePermitCharges = 0;
  const gst = roundCurrency((baseAmount + driverCharges) * 0.05);
  const platformFee = roundCurrency(baseAmount * 0.1);
  const discount = roundCurrency(Math.min(options.discount ?? 0, baseAmount));

  const grossTotal = baseAmount
    + driverCharges
    + nightCharges
    + fuelCharges
    + tollCharges
    + parkingCharges
    + statePermitCharges
    + gst
    + platformFee;
  const totalAmount = Math.max(grossTotal - discount, 0);
  const advanceAmount = roundCurrency(totalAmount * 0.3);
  const remainingAmount = totalAmount - advanceAmount;
  const ownerPayout = roundCurrency(totalAmount * 0.85);
  const commissionAmount = totalAmount - ownerPayout;

  return {
    baseAmount,
    driverCharges,
    nightCharges,
    fuelCharges,
    tollCharges,
    gst,
    platformFee,
    discount,
    totalAmount,
    advanceAmount,
    remainingAmount,
    ownerPayout,
    commissionAmount,
    parkingCharges,
    statePermitCharges,
  };
};

const verifyObjectId = (id: string, field: string): void => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${field}`, 400);
  }
};

const ensureAuthenticated = (req: AuthRequest): string => {
  if (!req.user) {
    throw new AppError('Not authorized to perform this action', 401);
  }
  return req.user.id;
};

const ensureBookingAccess = (booking: IBooking, req: AuthRequest): void => {
  if (!req.user) {
    throw new AppError('Not authorized to access this booking', 401);
  }

  const { id, role } = req.user;
  const isPassenger = booking.passengerId.toString() === id;
  const isOwner = booking.ownerId.toString() === id;
  const isAdmin = role === 'admin';

  if (!isPassenger && !isOwner && !isAdmin) {
    throw new AppError('You are not allowed to access this booking', 403);
  }
};

const appendTimeline = (booking: IBooking, status: IBooking['status'] | 'modified', note?: string): void => {
  booking.timeline = booking.timeline || [];
  booking.timeline.push({ status: status as IBooking['status'], timestamp: new Date(), note });
};

const determineCancellationRate = (pickupDate: Date): number => {
  const hoursUntilPickup = (pickupDate.getTime() - Date.now()) / (1000 * 60 * 60);
  if (hoursUntilPickup > 48) return 0.1;
  if (hoursUntilPickup > 24) return 0.25;
  if (hoursUntilPickup > 12) return 0.5;
  if (hoursUntilPickup > 0) return 0.75;
  return 1;
};

export const estimatePrice = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { carId, estimatedDistance, estimatedDuration, tripType } = req.body;

    if (!carId) {
      throw new AppError('carId is required', 400);
    }

    const resolvedTripType: IBooking['tripDetails']['type'] = SUPPORTED_TRIP_TYPES.includes(tripType)
      ? tripType
      : 'one-way';

    verifyObjectId(carId, 'car ID');

    const car = await Car.findById(carId);
    if (!car) {
      throw new AppError('Car not found', 404);
    }
    if (car.availability.status !== 'available') {
      throw new AppError('Car is not available for the selected dates', 400);
    }

    const distanceForTrip = Math.max(Number(estimatedDistance) || car.pricing.minimumKm, car.pricing.minimumKm);
    const durationForTrip = Number(estimatedDuration) || car.pricing.minimumDays * 24;
    const pricing = calculatePricing(car, {
      distance: distanceForTrip,
      duration: durationForTrip,
      tripType: resolvedTripType,
    });

    res.status(200).json({
      success: true,
      message: 'Estimate calculated successfully',
      data: {
        estimatedAmount: pricing.totalAmount,
        breakdown: pricing,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = ensureAuthenticated(req);
    const {
      carId,
      tripType,
      pickupLocation,
      dropLocation,
      pickupDateTime,
      returnDateTime,
      passengers,
      contactPerson,
      paymentMethod,
      estimatedDistance,
      estimatedDuration,
      notes,
    } = req.body;

    if (!carId || !tripType || !pickupLocation || !dropLocation || !pickupDateTime || !passengers || !contactPerson || !paymentMethod) {
      throw new AppError('Missing required booking details', 400);
    }

    if (Number(passengers) < 1) {
      throw new AppError('At least one passenger is required', 400);
    }

    if (!contactPerson.name || !contactPerson.phone) {
      throw new AppError('Contact person details are incomplete', 400);
    }

    if (!SUPPORTED_TRIP_TYPES.includes(tripType)) {
      throw new AppError('Invalid trip type supplied', 400);
    }

    if (!SUPPORTED_PAYMENT_METHODS.includes(paymentMethod)) {
      throw new AppError('Unsupported payment method', 400);
    }

    verifyObjectId(carId, 'car ID');
    const car = await Car.findById(carId);
    if (!car) {
      throw new AppError('Car not found', 404);
    }

    // SECURITY: Prevent owner from booking their own car
    if (car.ownerId.toString() === userId) {
      throw new AppError('You cannot book your own car', 400);
    }

    // SECURITY: Check car availability status
    if (car.availability.status !== 'available') {
      throw new AppError(`Car is currently ${car.availability.status} and cannot be booked`, 400);
    }

    // SECURITY: Validate passenger count against car capacity
    if (Number(passengers) > car.category.seatingCapacity) {
      throw new AppError(`This car can only accommodate ${car.category.seatingCapacity} passengers`, 400);
    }

    // SECURITY: Validate pickup date is in the future (at least 2 hours)
    const pickupDate = new Date(pickupDateTime);
    const minBookingTime = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours from now
    if (pickupDate < minBookingTime) {
      throw new AppError('Pickup time must be at least 2 hours from now', 400);
    }

    // SECURITY: Check for overlapping bookings for this car
    const overlappingBooking = await Booking.findOne({
      carId: car._id,
      status: { $in: ['requested', 'confirmed', 'in-progress'] },
      $or: [
        {
          'tripDetails.pickupDateTime': { $lte: pickupDate },
          'tripDetails.returnDateTime': { $gte: pickupDate }
        },
        {
          'tripDetails.pickupDateTime': { $lte: returnDateTime ? new Date(returnDateTime) : pickupDate },
          'tripDetails.returnDateTime': { $gte: pickupDate }
        }
      ]
    });
    if (overlappingBooking) {
      throw new AppError('This car is already booked for the selected time period', 409);
    }

    const distanceForTrip = Math.max(Number(estimatedDistance) || car.pricing.minimumKm, car.pricing.minimumKm);
    const durationForTrip = Number(estimatedDuration) || car.pricing.minimumDays * 24;
    const pricing = calculatePricing(car, {
      distance: distanceForTrip,
      duration: durationForTrip,
      tripType,
    });

    // Generate booking number before creation (since validation runs before pre-save hook)
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const bookingNumber = `RF${timestamp}${random}`;

    // Ensure location data has required fields with defaults
    const processedPickupLocation = {
      address: pickupLocation.address || 'Not specified',
      city: pickupLocation.city || 'Not specified',
      state: pickupLocation.state || pickupLocation.city || 'Not specified',
      coordinates: pickupLocation.coordinates || [0, 0],
      landmark: pickupLocation.landmark,
    };

    const processedDropLocation = {
      address: dropLocation.address || 'Not specified',
      city: dropLocation.city || 'Not specified',
      state: dropLocation.state || dropLocation.city || 'Not specified',
      coordinates: dropLocation.coordinates || [0, 0],
      landmark: dropLocation.landmark,
    };

    const booking = await Booking.create({
      bookingNumber,
      passengerId: new mongoose.Types.ObjectId(userId),
      carId: car._id,
      ownerId: car.ownerId,
      tripDetails: {
        type: tripType,
        pickupLocation: processedPickupLocation,
        dropLocation: processedDropLocation,
        pickupDateTime: new Date(pickupDateTime),
        returnDateTime: returnDateTime ? new Date(returnDateTime) : undefined,
        estimatedDistance: distanceForTrip,
        estimatedDuration: durationForTrip,
      },
      passengers: {
        count: Number(passengers),
        contactPerson,
      },
      pricing,
      payment: {
        status: 'pending',
        method: paymentMethod,
        transactions: [],
      },
      driver: {
        name: 'To be assigned',
        phone: '0000000000',
        licenseNumber: 'PENDING',
      },
      status: 'requested',
      timeline: [
        {
          status: 'requested',
          timestamp: new Date(),
          note: notes || 'Booking created by passenger',
        },
      ],
    });

    // Send real-time notification to car owner about new booking request
    const carName = `${car.details.make} ${car.details.model}`;
    socketService.notifyNewBookingRequest(car.ownerId.toString(), {
      bookingId: booking._id,
      bookingNumber: booking.bookingNumber,
      carName,
      pickupDate: booking.tripDetails.pickupDateTime,
      pickupLocation: booking.tripDetails.pickupLocation.city,
      totalAmount: booking.pricing.totalAmount,
    });

    // Send email confirmation to passenger
    const passenger = await User.findById(booking.passengerId);
    if (passenger?.email) {
      const passengerName = passenger.profile.firstName 
        ? `${passenger.profile.firstName} ${passenger.profile.lastName || ''}`.trim()
        : 'Valued Customer';
      emailService.sendBookingConfirmationEmail(passenger.email, {
        passengerName,
        bookingNumber: booking.bookingNumber,
        carName,
        pickupDate: booking.tripDetails.pickupDateTime,
        pickupLocation: `${booking.tripDetails.pickupLocation.address}, ${booking.tripDetails.pickupLocation.city}`,
        dropLocation: `${booking.tripDetails.dropLocation.address}, ${booking.tripDetails.dropLocation.city}`,
        totalAmount: booking.pricing.totalAmount,
        advanceAmount: booking.pricing.advanceAmount,
      }).catch(err => console.error('Failed to send booking confirmation email:', err));
    }

    // Send SMS notification to owner about new booking request
    const owner = await User.findById(car.ownerId);
    if (owner?.phone) {
      const passengerName = passenger?.profile?.firstName || 'A passenger';
      smsService.sendBookingRequest(
        owner.phone,
        passengerName,
        carName
      ).catch(err => console.error('Failed to send new booking SMS to owner:', err));
    }

    res.status(201).json({ success: true, message: 'Booking created successfully', data: booking });
  } catch (error) {
    next(error);
  }
};

export const getBookingById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id)
      .populate('carId', 'details category images pricing availability ownerId')
      .populate('passengerId', 'profile ratings')
      .populate('ownerId', 'profile ratings');

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    ensureBookingAccess(booking, req);

    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
};

export const confirmBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }
    if (booking.ownerId.toString() !== req.user.id && req.user.role !== 'admin') {
      throw new AppError('Only the car owner can confirm this booking', 403);
    }

    if (booking.status !== 'requested') {
      throw new AppError('Only requested bookings can be confirmed', 400);
    }

    // SECURITY: Verify the car is still available before confirming
    const car = await Car.findById(booking.carId);
    if (!car) {
      throw new AppError('Car no longer exists', 404);
    }
    
    // Check for conflicting bookings that may have been confirmed in the meantime
    const conflictingBooking = await Booking.findOne({
      _id: { $ne: booking._id },
      carId: booking.carId,
      status: { $in: ['confirmed', 'in-progress'] },
      $or: [
        {
          'tripDetails.pickupDateTime': { $lte: booking.tripDetails.pickupDateTime },
          'tripDetails.returnDateTime': { $gte: booking.tripDetails.pickupDateTime }
        },
        {
          'tripDetails.pickupDateTime': { $lte: booking.tripDetails.returnDateTime || booking.tripDetails.pickupDateTime },
          'tripDetails.returnDateTime': { $gte: booking.tripDetails.pickupDateTime }
        }
      ]
    });
    
    if (conflictingBooking) {
      throw new AppError('This car has been booked for an overlapping time period. Please reject this booking.', 409);
    }

    // SECURITY: Verify pickup date hasn't passed
    if (new Date(booking.tripDetails.pickupDateTime) < new Date()) {
      throw new AppError('Cannot confirm booking - pickup time has already passed', 400);
    }

    booking.status = 'confirmed';
    booking.payment.status = booking.payment.status === 'pending' ? 'partial' : booking.payment.status;
    appendTimeline(booking, 'confirmed', 'Booking confirmed by owner');
    await booking.save();

    await Car.findByIdAndUpdate(booking.carId, { 'availability.status': 'booked' });

    // car details already fetched above
    const carName = car ? `${car.details.make} ${car.details.model}` : 'your car';

    // Send real-time notification to passenger
    socketService.notifyBookingConfirmed(booking.passengerId.toString(), {
      bookingId: booking._id,
      bookingNumber: booking.bookingNumber,
      carName,
      pickupDate: booking.tripDetails.pickupDateTime,
    });

    // Send email to passenger about confirmation
    const passenger = await User.findById(booking.passengerId);
    if (passenger?.email) {
      const passengerName = passenger.profile.firstName 
        ? `${passenger.profile.firstName} ${passenger.profile.lastName || ''}`.trim()
        : 'Valued Customer';
      emailService.sendBookingConfirmationEmail(passenger.email, {
        passengerName,
        bookingNumber: booking.bookingNumber,
        carName,
        pickupDate: booking.tripDetails.pickupDateTime,
        pickupLocation: `${booking.tripDetails.pickupLocation.address}, ${booking.tripDetails.pickupLocation.city}`,
        dropLocation: `${booking.tripDetails.dropLocation.address}, ${booking.tripDetails.dropLocation.city}`,
        totalAmount: booking.pricing.totalAmount,
        advanceAmount: booking.pricing.advanceAmount,
        status: 'Confirmed by Owner',
      }).catch(err => console.error('Failed to send booking confirmed email:', err));
    }

    // Send SMS notification to passenger
    if (passenger?.phone) {
      const pickupDateStr = new Date(booking.tripDetails.pickupDateTime).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      smsService.sendBookingConfirmation(
        passenger.phone,
        booking._id.toString(),
        carName,
        pickupDateStr
      ).catch(err => console.error('Failed to send booking confirmed SMS:', err));
    }

    res.status(200).json({ success: true, message: 'Booking confirmed', data: booking });
  } catch (error) {
    next(error);
  }
};

export const cancelBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const isPassenger = booking.passengerId.toString() === req.user.id;
    const isOwner = booking.ownerId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (!isPassenger && !isOwner && !isAdmin) {
      throw new AppError('You are not allowed to cancel this booking', 403);
    }

    if (booking.status === 'cancelled' || booking.status === 'completed') {
      throw new AppError('Booking can no longer be cancelled', 400);
    }

    // SECURITY: Cannot cancel in-progress trip (must complete or admin override)
    if (booking.status === 'in-progress' && !isAdmin) {
      throw new AppError('Cannot cancel a trip that is already in progress. Please contact support.', 400);
    }

    // Calculate actual paid amount (not total amount)
    const paidAmount = booking.payment.transactions
      ?.filter((t: any) => t.status === 'completed' && t.type !== 'refund')
      .reduce((sum: number, t: any) => sum + (t.amount || 0), 0) || 0;

    // Apply cancellation rate to the PAID amount, not total
    const cancellationRate = determineCancellationRate(booking.tripDetails.pickupDateTime);
    
    // If owner cancels, full refund to passenger (owner at fault)
    // If passenger cancels, apply penalty based on timing
    let refundAmount: number;
    let penaltyAmount: number;
    
    if (isOwner) {
      // Owner cancels - full refund to passenger
      refundAmount = paidAmount;
      penaltyAmount = 0;
    } else {
      // Passenger/Admin cancels - apply penalty
      penaltyAmount = roundCurrency(paidAmount * cancellationRate);
      refundAmount = Math.max(paidAmount - penaltyAmount, 0);
    }

    booking.status = 'cancelled';
    booking.cancellation = {
      cancelledBy: isPassenger ? 'passenger' : isOwner ? 'owner' : 'admin',
      reason: req.body.reason || 'Cancelled via dashboard',
      refundAmount,
      penaltyAmount,
      date: new Date(),
    };
    // Only mark as refunded if there's actually something to refund AND payment was made
    booking.payment.status = (refundAmount > 0 && paidAmount > 0) ? 'refunded' : booking.payment.status;
    booking.pricing.remainingAmount = 0;
    appendTimeline(booking, 'cancelled', booking.cancellation.reason);
    await booking.save();

    await Car.findByIdAndUpdate(booking.carId, { 'availability.status': 'available' });

    // Get car details for notification
    const car = await Car.findById(booking.carId);
    const carName = car ? `${car.details.make} ${car.details.model}` : 'the car';

    // Send real-time notification to the other party
    if (isPassenger) {
      // Notify owner that passenger cancelled
      socketService.sendNotification(booking.ownerId.toString(), {
        type: 'booking_cancelled',
        title: 'Booking Cancelled',
        message: `Booking for ${carName} was cancelled by the passenger`,
        data: { bookingId: booking._id, bookingNumber: booking.bookingNumber },
        timestamp: new Date(),
      });
    } else {
      // Notify passenger that owner/admin cancelled
      socketService.notifyBookingRejected(booking.passengerId.toString(), {
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        carName,
      }, req.body.reason);
    }

    // Send cancellation email to both parties
    const [passenger, owner] = await Promise.all([
      User.findById(booking.passengerId),
      User.findById(booking.ownerId)
    ]);

    const bookingData = {
      bookingNumber: booking.bookingNumber,
      carName,
      pickupDate: booking.tripDetails.pickupDateTime,
      reason: req.body.reason || 'No reason provided',
      refundAmount,
      cancelledBy: booking.cancellation?.cancelledBy || 'system',
    };

    // Email passenger about cancellation
    if (passenger?.email) {
      const passengerName = passenger.profile.firstName 
        ? `${passenger.profile.firstName} ${passenger.profile.lastName || ''}`.trim()
        : 'Valued Customer';
      emailService.sendBookingCancelledEmail(passenger.email, {
        ...bookingData,
        userName: passengerName,
      }).catch(err => console.error('Failed to send cancellation email to passenger:', err));
    }

    // Email owner about cancellation (if passenger cancelled)
    if (isPassenger && owner?.email) {
      const ownerName = owner.profile.firstName 
        ? `${owner.profile.firstName} ${owner.profile.lastName || ''}`.trim()
        : 'Car Owner';
      emailService.sendBookingCancelledEmail(owner.email, {
        ...bookingData,
        userName: ownerName,
      }).catch(err => console.error('Failed to send cancellation email to owner:', err));
    }

    // Send SMS notifications for cancellation
    if (passenger?.phone) {
      smsService.sendBookingCancelled(
        passenger.phone,
        booking._id.toString(),
        req.body.reason
      ).catch(err => console.error('Failed to send cancellation SMS to passenger:', err));
    }
    if (isPassenger && owner?.phone) {
      smsService.sendBookingCancelled(
        owner.phone,
        booking._id.toString(),
        'Cancelled by passenger'
      ).catch(err => console.error('Failed to send cancellation SMS to owner:', err));
    }

    res.status(200).json({ success: true, message: 'Booking cancelled', data: booking });
  } catch (error) {
    next(error);
  }
};

export const startTrip = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }
    if (booking.ownerId.toString() !== req.user.id && req.user.role !== 'admin') {
      throw new AppError('Only the car owner can start the trip', 403);
    }

    if (booking.status !== 'confirmed') {
      throw new AppError('Trip can only be started for confirmed bookings', 400);
    }

    booking.status = 'in-progress';
    appendTimeline(booking, 'in-progress', 'Trip started');
    await booking.save();

    // Get car details for notification
    const car = await Car.findById(booking.carId);
    const carName = car ? `${car.details.make} ${car.details.model}` : 'your car';

    // Notify both passenger and owner
    socketService.notifyTripStatusChange(
      [booking.passengerId.toString(), booking.ownerId.toString()],
      'in-progress',
      { bookingId: booking._id, bookingNumber: booking.bookingNumber, carName }
    );

    // Send trip started email to passenger
    const passenger = await User.findById(booking.passengerId);
    if (passenger?.email) {
      const passengerName = passenger.profile.firstName 
        ? `${passenger.profile.firstName} ${passenger.profile.lastName || ''}`.trim()
        : 'Valued Customer';
      emailService.sendTripStartedEmail(passenger.email, {
        passengerName,
        bookingNumber: booking.bookingNumber,
        carName,
        driverName: booking.driver?.name || 'Your Driver',
        driverPhone: booking.driver?.phone || 'N/A',
        pickupLocation: `${booking.tripDetails.pickupLocation.address}, ${booking.tripDetails.pickupLocation.city}`,
        dropLocation: `${booking.tripDetails.dropLocation.address}, ${booking.tripDetails.dropLocation.city}`,
      }).catch(err => console.error('Failed to send trip started email:', err));
    }

    // Send trip started SMS to passenger
    if (passenger?.phone) {
      smsService.sendTripStarted(
        passenger.phone,
        carName,
        booking.driver?.name
      ).catch(err => console.error('Failed to send trip started SMS:', err));
    }

    res.status(200).json({ success: true, message: 'Trip started', data: booking });
  } catch (error) {
    next(error);
  }
};

export const completeTrip = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }
    if (booking.ownerId.toString() !== req.user.id && req.user.role !== 'admin') {
      throw new AppError('Only the car owner can complete the trip', 403);
    }

    if (booking.status !== 'in-progress') {
      throw new AppError('Only in-progress trips can be completed', 400);
    }

    const payload = req.body.payload || req.body || {};
    const { endOdometer, notes, actualDuration } = payload;
    if (typeof endOdometer !== 'undefined') {
      booking.tripDetails.actualDistance = Number(endOdometer);
    }
    if (typeof actualDuration !== 'undefined') {
      booking.tripDetails.actualDuration = Number(actualDuration);
    } else if (!booking.tripDetails.actualDuration) {
      booking.tripDetails.actualDuration = booking.tripDetails.estimatedDuration;
    }
    booking.status = 'completed';
    booking.payment.status = 'completed';
    booking.pricing.remainingAmount = 0;
    appendTimeline(booking, 'completed', notes || 'Trip completed');
    await booking.save();

    // Get car details for email
    const car = await Car.findById(booking.carId);
    const carName = car ? `${car.details.make} ${car.details.model}` : 'your car';

    // Send trip completed email to passenger
    const passenger = await User.findById(booking.passengerId);
    if (passenger?.email) {
      const passengerName = passenger.profile.firstName 
        ? `${passenger.profile.firstName} ${passenger.profile.lastName || ''}`.trim()
        : 'Valued Customer';
      emailService.sendTripCompletedEmail(passenger.email, {
        passengerName,
        bookingNumber: booking.bookingNumber,
        carName,
        totalAmount: booking.pricing.totalAmount,
        tripDate: booking.tripDetails.pickupDateTime,
        bookingId: (booking._id as string).toString(),
      }).catch(err => console.error('Failed to send trip completed email:', err));
    }

    // Send trip completed SMS to passenger
    if (passenger?.phone) {
      smsService.sendTripCompleted(
        passenger.phone,
        booking.pricing.totalAmount,
        booking._id.toString()
      ).catch(err => console.error('Failed to send trip completed SMS:', err));
    }

    // Complete referral if this is user's first completed booking
    const { completeReferral } = await import('./referral.controller');
    const completedBookingsCount = await Booking.countDocuments({
      passengerId: booking.passengerId,
      status: 'completed',
    });
    if (completedBookingsCount === 1) {
      // This is their first completed booking
      completeReferral(booking.passengerId.toString()).catch(err => 
        console.error('Failed to complete referral:', err)
      );
    }

    res.status(200).json({ success: true, message: 'Trip completed', data: booking });
  } catch (error) {
    next(error);
  }
};

export const rateBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    // SECURITY: Can only rate completed bookings
    if (booking.status !== 'completed') {
      throw new AppError('Can only rate completed bookings', 400);
    }

    const { rating, comment } = req.body.payload || req.body;
    if (!rating) {
      throw new AppError('Rating is required', 400);
    }

    // SECURITY: Validate rating value
    const ratingValue = Number(rating);
    if (isNaN(ratingValue) || ratingValue < 1 || ratingValue > 5) {
      throw new AppError('Rating must be between 1 and 5', 400);
    }

    // SECURITY: Validate comment length
    if (comment && comment.length > 500) {
      throw new AppError('Comment cannot exceed 500 characters', 400);
    }

    const ratingData = {
      overallRating: ratingValue,
      comment: comment || '',
      date: new Date(),
    };

    if (booking.passengerId.toString() === req.user.id) {
      // SECURITY: Prevent double rating by passenger
      if (booking.ratings?.byPassenger?.overallRating) {
        throw new AppError('You have already rated this booking', 400);
      }
      booking.ratings = booking.ratings || {};
      booking.ratings.byPassenger = {
        ...booking.ratings.byPassenger,
        carRating: ratingValue,
        driverRating: ratingValue,
        overallRating: ratingValue,
        comment: ratingData.comment,
        date: ratingData.date,
      };
    } else if (booking.ownerId.toString() === req.user.id) {
      // SECURITY: Prevent double rating by owner
      if (booking.ratings?.byOwner?.passengerRating) {
        throw new AppError('You have already rated this passenger', 400);
      }
      booking.ratings = booking.ratings || {};
      booking.ratings.byOwner = {
        passengerRating: ratingValue,
        comment: ratingData.comment,
        date: ratingData.date,
      };
    } else if (req.user.role === 'admin') {
      // Admin can override ratings
      booking.ratings = booking.ratings || {};
      booking.ratings.byPassenger = {
        overallRating: ratingValue,
        comment: ratingData.comment,
        date: ratingData.date,
        carRating: ratingValue,
        driverRating: ratingValue,
      };
    } else {
      throw new AppError('You are not allowed to rate this booking', 403);
    }

    await booking.save();

    res.status(200).json({ success: true, message: 'Rating submitted', data: booking });
  } catch (error) {
    next(error);
  }
};

export const getInvoice = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id)
      .populate('carId', 'details category ownerId')
      .populate('passengerId', 'profile email phone');

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    ensureBookingAccess(booking, req);

    res.status(200).json({
      success: true,
      message: 'Invoice generated',
      data: {
        bookingNumber: booking.bookingNumber,
        passenger: booking.passengerId,
        car: booking.carId,
        pricing: booking.pricing,
        payment: booking.payment,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateTracking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const isOwner = booking.ownerId.toString() === req.user.id;
    const isPassenger = booking.passengerId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isPassenger && !isAdmin) {
      throw new AppError('You cannot update tracking for this booking', 403);
    }

    const { coordinates, speed, driverStatus } = req.body;
    if (!coordinates || !Array.isArray(coordinates) || coordinates.length !== 2) {
      throw new AppError('Valid coordinates are required', 400);
    }

    booking.tracking = {
      liveLocation: {
        type: 'Point',
        coordinates: [Number(coordinates[0]), Number(coordinates[1])],
      },
      lastUpdated: new Date(),
      speed: typeof speed !== 'undefined' ? Number(speed) : (booking.tracking?.speed || 0),
      heading: booking.tracking?.heading || 0,
      driverStatus: driverStatus || booking.tracking?.driverStatus || 'on-trip',
      routeHistory: booking.tracking?.routeHistory || [],
      distanceCovered: booking.tracking?.distanceCovered || 0,
    };

    await booking.save();

    res.status(200).json({ success: true, message: 'Tracking updated', data: booking });
  } catch (error) {
    next(error);
  }
};

export const getOwnerBookings = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = ensureAuthenticated(req);
    const { page = 1, limit = 10, status } = req.query;

    const pageNum = Math.max(Number(page), 1);
    const limitNum = Math.min(Math.max(Number(limit), 1), 50);
    const skip = (pageNum - 1) * limitNum;

    const query: Record<string, any> = { ownerId: new mongoose.Types.ObjectId(userId) };
    if (status && typeof status === 'string') {
      query.status = status;
    }

    const [bookings, total] = await Promise.all([
      Booking.find(query)
        .populate('carId', 'details category images pricing')
        .populate('passengerId', 'profile email phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Booking.countDocuments(query),
    ]);

    const statusCounts = await Booking.aggregate([
      { $match: { ownerId: new mongoose.Types.ObjectId(userId) } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const stats = {
      total,
      upcoming: 0,
      completed: 0,
      cancelled: 0,
    };

    statusCounts.forEach(({ _id, count }) => {
      if (_id === 'requested' || _id === 'confirmed') stats.upcoming += count;
      else if (_id === 'completed') stats.completed = count;
      else if (_id === 'cancelled') stats.cancelled = count;
    });

    res.status(200).json({
      success: true,
      data: bookings,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
      stats,
    });
  } catch (error) {
    next(error);
  }
};

export const rejectBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }
    if (booking.ownerId.toString() !== req.user.id && req.user.role !== 'admin') {
      throw new AppError('Only the car owner can reject this booking', 403);
    }

    if (booking.status !== 'requested') {
      throw new AppError('Only requested bookings can be rejected', 400);
    }

    booking.status = 'cancelled';
    booking.cancellation = {
      cancelledBy: 'owner',
      reason: req.body.reason || 'Rejected by owner',
      refundAmount: booking.pricing.advanceAmount,
      penaltyAmount: 0,
      date: new Date(),
    };
    booking.payment.status = 'refunded';
    appendTimeline(booking, 'cancelled', `Booking rejected: ${booking.cancellation.reason}`);
    await booking.save();

    res.status(200).json({ success: true, message: 'Booking rejected', data: booking });
  } catch (error) {
    next(error);
  }
};

// Modify an existing booking (date/time/location changes)
export const modifyBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id).populate('carId');
    
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    // Only passenger or admin can modify
    if (booking.passengerId.toString() !== req.user.id && req.user.role !== 'admin') {
      throw new AppError('Only the passenger can modify this booking', 403);
    }

    // Only confirmed or pending bookings can be modified
    if (!['confirmed', 'requested'].includes(booking.status)) {
      throw new AppError('Only confirmed or pending bookings can be modified', 400);
    }

    // Cannot modify if trip starts within 4 hours
    const hoursUntilPickup = (new Date(booking.tripDetails.pickupDateTime).getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursUntilPickup < 4) {
      throw new AppError('Cannot modify booking within 4 hours of pickup time', 400);
    }

    const {
      pickupLocation,
      dropLocation,
      pickupDateTime,
      returnDateTime,
      passengers,
      notes,
    } = req.body;

    const modifications: string[] = [];

    // Track what's being modified
    if (pickupLocation) {
      booking.tripDetails.pickupLocation = {
        ...booking.tripDetails.pickupLocation,
        ...pickupLocation,
      };
      modifications.push('pickup location');
    }

    if (dropLocation) {
      booking.tripDetails.dropLocation = {
        ...booking.tripDetails.dropLocation,
        ...dropLocation,
      };
      modifications.push('drop location');
    }

    if (pickupDateTime) {
      const newPickupDate = new Date(pickupDateTime);
      // Ensure new pickup is at least 4 hours in future
      if ((newPickupDate.getTime() - Date.now()) < 4 * 60 * 60 * 1000) {
        throw new AppError('Pickup time must be at least 4 hours in the future', 400);
      }
      booking.tripDetails.pickupDateTime = newPickupDate;
      modifications.push('pickup date/time');
    }

    if (returnDateTime) {
      booking.tripDetails.returnDateTime = new Date(returnDateTime);
      modifications.push('return date/time');
    }

    if (passengers) {
      const car = booking.carId as unknown as ICar;
      if (passengers > car.category.seatingCapacity) {
        throw new AppError(`Maximum capacity is ${car.category.seatingCapacity} passengers`, 400);
      }
      booking.passengers.count = passengers;
      modifications.push('passenger count');
    }

    if (notes !== undefined) {
      (booking as any).notes = notes;
      modifications.push('notes');
    }

    // Recalculate pricing if trip details changed
    if (pickupLocation || dropLocation || pickupDateTime || returnDateTime) {
      const car = booking.carId as unknown as ICar;
      const pickupTime = booking.tripDetails.pickupDateTime.getTime();
      const returnTime = booking.tripDetails.returnDateTime
        ? booking.tripDetails.returnDateTime.getTime()
        : pickupTime + 8 * 60 * 60 * 1000;
      
      const durationMs = returnTime - pickupTime;
      const durationHours = Math.max(durationMs / (1000 * 60 * 60), 1);
      
      // Use existing distance or estimate
      const distance = booking.tripDetails.estimatedDistance || car.pricing.minimumKm;
      
      const newPricing = calculatePricing(car, {
        distance,
        duration: durationHours,
        tripType: booking.tripDetails.type,
        discount: booking.pricing.discountAmount || 0,
      });

      // Store old pricing for reference
      const priceDifference = newPricing.totalAmount - booking.pricing.totalAmount;
      
      booking.pricing = {
        ...booking.pricing,
        baseAmount: newPricing.baseAmount,
        driverCharges: newPricing.driverCharges,
        nightCharges: newPricing.nightCharges,
        gst: newPricing.gst,
        platformFee: newPricing.platformFee,
        totalAmount: newPricing.totalAmount,
        advanceAmount: newPricing.advanceAmount,
        remainingAmount: newPricing.remainingAmount,
        ownerPayout: newPricing.ownerPayout,
        commissionAmount: newPricing.commissionAmount,
      };

      if (priceDifference !== 0) {
        modifications.push(`price ${priceDifference > 0 ? 'increased' : 'decreased'} by ₹${Math.abs(priceDifference)}`);
      }
    }

    // Track modification history
    if (!booking.modificationHistory) {
      booking.modificationHistory = [];
    }
    booking.modificationHistory.push({
      modifiedAt: new Date(),
      modifiedBy: new mongoose.Types.ObjectId(req.user.id),
      changes: modifications,
    });

    appendTimeline(booking, 'modified', `Booking modified: ${modifications.join(', ')}`);
    await booking.save();

    // Notify owner about the modification
    const owner = await User.findById(booking.ownerId);
    if (owner?.email) {
      try {
        await emailService.sendCustomEmail({
          to: owner.email,
          subject: 'Booking Modified - RideFleet',
          html: `
            <h2>Booking Modified</h2>
            <p>Booking <strong>#${booking.bookingNumber}</strong> has been modified by the passenger.</p>
            <p><strong>Changes:</strong> ${modifications.join(', ')}</p>
            <p>Please log in to your dashboard to review the changes.</p>
          `,
          text: `Booking #${booking.bookingNumber} has been modified by the passenger. Changes: ${modifications.join(', ')}.`,
        });
      } catch (err) {
        console.error('Failed to send modification notification:', err);
      }
    }

    // Socket notification
    socketService.emitToUser(booking.ownerId.toString(), 'booking:modified', {
      bookingId: booking._id,
      bookingNumber: booking.bookingNumber,
      modifications,
    });

    res.status(200).json({
      success: true,
      message: 'Booking modified successfully',
      data: booking,
      modifications,
    });
  } catch (error) {
    next(error);
  }
};

// Get modification history for a booking
export const getModificationHistory = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    const booking = await Booking.findById(req.params.id)
      .select('bookingNumber modificationHistory timeline passengerId ownerId')
      .populate('modificationHistory.modifiedBy', 'email profile.firstName profile.lastName');

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    // Check if user has access to this booking
    const hasAccess =
      booking.passengerId?.toString() === req.user.id ||
      booking.ownerId?.toString() === req.user.id ||
      req.user.role === 'admin';

    if (!hasAccess) {
      throw new AppError('Not authorized to view this booking', 403);
    }

    res.status(200).json({
      success: true,
      data: {
        bookingNumber: booking.bookingNumber,
        modificationHistory: booking.modificationHistory || [],
        timeline: booking.timeline || [],
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/bookings/:id/share
 * @desc    Generate shareable tracking link for family/friends
 * @access  Private (Passenger)
 */
export const shareTripWithContacts = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');
    
    const { contacts } = req.body;
    
    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      throw new AppError('Please provide at least one contact to share with', 400);
    }
    
    if (contacts.length > 5) {
      throw new AppError('You can share with maximum 5 contacts', 400);
    }

    const booking = await Booking.findById(req.params.id)
      .populate('passengerId', 'profile.firstName profile.lastName phone')
      .populate('carId', 'details.make details.model details.registrationNumber');

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    if (booking.passengerId._id.toString() !== req.user.id) {
      throw new AppError('Only the passenger can share trip details', 403);
    }

    if (!['confirmed', 'in-progress'].includes(booking.status)) {
      throw new AppError('Trip sharing is only available for confirmed or in-progress trips', 400);
    }

    const passenger = booking.passengerId as any;
    const car = booking.carId as any;
    const passengerName = `${passenger.profile?.firstName || ''} ${passenger.profile?.lastName || ''}`.trim() || 'A RideFleet user';
    const carName = `${car.details?.make || ''} ${car.details?.model || ''}`.trim();

    // Generate unique share token
    const shareToken = `${booking._id}-${Date.now().toString(36)}`;
    const trackingLink = `${process.env.CLIENT_URL || 'http://localhost:3000'}/track/${shareToken}`;

    // Store share token in booking
    if (!(booking as any).shareTokens) {
      (booking as any).shareTokens = [];
    }
    (booking as any).shareTokens.push({
      token: shareToken,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000), // 48 hours
    });
    await booking.save();

    // Send notifications to contacts
    const notifiedContacts: { name: string; phone?: string; email?: string; status: string }[] = [];

    for (const contact of contacts) {
      try {
        if (contact.phone) {
          await smsService.sendSMS(
            contact.phone,
            `${passengerName} is sharing their trip with you! 🚗\n\nCar: ${carName}\nReg: ${car.details?.registrationNumber || 'N/A'}\n\nTrack live: ${trackingLink}\n\nTrip updates will be sent to this number.`
          );
          notifiedContacts.push({ name: contact.name, phone: contact.phone, status: 'sent' });
        }
        
        if (contact.email) {
          await emailService.sendCustomEmail({
            to: contact.email,
            subject: `${passengerName} is sharing their trip with you - RideFleet`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2>Trip Sharing 🚗</h2>
                <p><strong>${passengerName}</strong> is sharing their trip details with you for safety.</p>
                
                <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <h3>Trip Details</h3>
                  <p><strong>Car:</strong> ${carName}</p>
                  <p><strong>Registration:</strong> ${car.details?.registrationNumber || 'N/A'}</p>
                  <p><strong>Booking #:</strong> ${booking.bookingNumber}</p>
                  <p><strong>Pickup:</strong> ${booking.tripDetails.pickupLocation.address}</p>
                  <p><strong>Drop:</strong> ${booking.tripDetails.dropLocation.address}</p>
                </div>
                
                <a href="${trackingLink}" style="display: inline-block; background: #1976d2; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px;">Track Trip Live</a>
                
                <p style="margin-top: 20px; color: #666;">This link will be active for 48 hours.</p>
              </div>
            `,
          });
          notifiedContacts.push({ name: contact.name, email: contact.email, status: 'sent' });
        }
      } catch (err) {
        notifiedContacts.push({ 
          name: contact.name, 
          phone: contact.phone, 
          email: contact.email, 
          status: 'failed' 
        });
      }
    }

    res.status(200).json({
      success: true,
      message: 'Trip shared successfully',
      data: {
        trackingLink,
        shareToken,
        expiresIn: '48 hours',
        notifiedContacts,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/bookings/track/:shareToken
 * @desc    Get booking details via share token (public)
 * @access  Public
 */
export const getSharedTripDetails = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { shareToken } = req.params;

    if (!shareToken) {
      throw new AppError('Share token is required', 400);
    }

    // Find booking with this share token
    const booking = await Booking.findOne({
      'shareTokens.token': shareToken,
      'shareTokens.expiresAt': { $gt: new Date() },
    })
      .populate('carId', 'details.make details.model details.registrationNumber details.color images')
      .populate('assignedDriverId', 'personalInfo.firstName personalInfo.lastName personalInfo.phone')
      .select('bookingNumber status tripDetails tracking passengers assignedDriverId carId');

    if (!booking) {
      throw new AppError('Invalid or expired share link', 404);
    }

    const car = booking.carId as any;
    const driver = booking.assignedDriverId as any;

    res.status(200).json({
      success: true,
      data: {
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        car: {
          name: `${car?.details?.make || ''} ${car?.details?.model || ''}`.trim(),
          registrationNumber: car?.details?.registrationNumber,
          color: car?.details?.color,
          image: car?.images?.[0]?.url,
        },
        driver: driver ? {
          name: `${driver.personalInfo?.firstName || ''} ${driver.personalInfo?.lastName || ''}`.trim(),
          phone: driver.personalInfo?.phone,
        } : null,
        trip: {
          pickup: booking.tripDetails.pickupLocation,
          drop: booking.tripDetails.dropLocation,
          pickupTime: booking.tripDetails.pickupDateTime,
        },
        tracking: booking.tracking ? {
          currentLocation: booking.tracking.liveLocation,
          driverStatus: booking.tracking.driverStatus,
          etaToDestination: booking.tracking.etaToDestination,
          lastUpdated: booking.tracking.lastUpdated,
        } : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/bookings/:id/pay-remaining
 * @desc    Pay remaining amount for a booking
 * @access  Private (Passenger)
 */
export const payRemainingAmount = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    verifyObjectId(req.params.id, 'booking ID');

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    if (booking.passengerId.toString() !== req.user.id) {
      throw new AppError('Only the passenger can pay for this booking', 403);
    }

    if (!['confirmed', 'in-progress', 'completed'].includes(booking.status)) {
      throw new AppError('Payment is only allowed for confirmed, in-progress, or completed bookings', 400);
    }

    // Calculate remaining amount
    const paidAmount = booking.payment.transactions
      .filter(t => t.status === 'success' && t.type !== 'refund')
      .reduce((sum, t) => sum + t.amount, 0);

    const remainingAmount = booking.pricing.totalAmount - paidAmount;

    if (remainingAmount <= 0) {
      throw new AppError('No remaining amount to pay. Booking is fully paid', 400);
    }

    // Return payment details for frontend to initiate payment
    res.status(200).json({
      success: true,
      message: 'Remaining amount calculated',
      data: {
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        totalAmount: booking.pricing.totalAmount,
        paidAmount,
        remainingAmount,
        paymentType: 'remaining',
      },
    });
  } catch (error) {
    next(error);
  }
};

