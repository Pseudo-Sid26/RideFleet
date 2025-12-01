import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Driver, { IDriver } from '../models/Driver.model';
import Booking from '../models/Booking.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';

// Get all drivers for an owner
export const getOwnerDrivers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { status, search } = req.query;
    const query: any = { ownerId: req.user.id, isActive: true };

    if (status && status !== 'all') {
      query['availability.status'] = status;
    }

    if (search) {
      query.$or = [
        { 'personalInfo.firstName': { $regex: search, $options: 'i' } },
        { 'personalInfo.lastName': { $regex: search, $options: 'i' } },
        { 'personalInfo.phone': { $regex: search, $options: 'i' } },
        { 'license.number': { $regex: search, $options: 'i' } },
      ];
    }

    const drivers = await Driver.find(query)
      .populate('assignedCars', 'details.make details.model details.registrationNumber')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: drivers.length,
      data: drivers,
    });
  } catch (error) {
    next(error);
  }
};

// Get single driver details
export const getDriverById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    // Validate ID
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid driver ID format', 400);
    }

    const driver = await Driver.findOne({
      _id: req.params.id,
      ownerId: req.user.id,
    })
      .populate('assignedCars', 'details.make details.model details.registrationNumber category.type')
      .populate('ratings.reviews.passengerId', 'profile.firstName profile.lastName')
      .populate('ratings.reviews.bookingId', 'bookingNumber');

    if (!driver) {
      throw new AppError('Driver not found', 404);
    }

    res.status(200).json({
      success: true,
      data: driver,
    });
  } catch (error) {
    next(error);
  }
};

// Create new driver
export const createDriver = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    // Check if phone or license already exists for this owner
    const existingDriver = await Driver.findOne({
      ownerId: req.user.id,
      $or: [
        { 'personalInfo.phone': req.body.personalInfo?.phone },
        { 'license.number': req.body.license?.number },
      ],
    });

    if (existingDriver) {
      throw new AppError('Driver with this phone or license already exists', 400);
    }

    const driver = new Driver({
      ...req.body,
      ownerId: req.user.id,
    });

    await driver.save();

    res.status(201).json({
      success: true,
      message: 'Driver added successfully',
      data: driver,
    });
  } catch (error) {
    next(error);
  }
};

// Update driver details
export const updateDriver = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    // Validate ID
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid driver ID format', 400);
    }

    const driver = await Driver.findOne({
      _id: req.params.id,
      ownerId: req.user.id,
    });

    if (!driver) {
      throw new AppError('Driver not found', 404);
    }

    // Fields that can be updated
    const allowedUpdates = [
      'personalInfo',
      'license',
      'documents',
      'experience',
      'assignedCars',
    ];

    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] === 'object' && !Array.isArray(req.body[field])) {
          (driver as any)[field] = {
            ...(driver as any)[field],
            ...req.body[field],
          };
        } else {
          (driver as any)[field] = req.body[field];
        }
      }
    });

    await driver.save();

    res.status(200).json({
      success: true,
      message: 'Driver updated successfully',
      data: driver,
    });
  } catch (error) {
    next(error);
  }
};

// Delete (deactivate) driver
export const deleteDriver = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    // Validate ID
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid driver ID format', 400);
    }

    const driver = await Driver.findOne({
      _id: req.params.id,
      ownerId: req.user.id,
    });

    if (!driver) {
      throw new AppError('Driver not found', 404);
    }

    // Check if driver is on a trip
    if (driver.availability.status === 'on-trip') {
      throw new AppError('Cannot delete driver who is currently on a trip', 400);
    }

    // Soft delete
    driver.isActive = false;
    driver.availability.status = 'inactive';
    await driver.save();

    res.status(200).json({
      success: true,
      message: 'Driver removed successfully',
    });
  } catch (error) {
    next(error);
  }
};

// Update driver availability status
export const updateDriverStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { status } = req.body;
    const validStatuses = ['available', 'off-duty'];

    if (!status || !validStatuses.includes(status)) {
      throw new AppError('Invalid status. Must be "available" or "off-duty"', 400);
    }

    // Validate ID
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid driver ID format', 400);
    }

    const driver = await Driver.findOne({
      _id: req.params.id,
      ownerId: req.user.id,
    });

    if (!driver) {
      throw new AppError('Driver not found', 404);
    }

    // Cannot change status if driver is on a trip
    if (driver.availability.status === 'on-trip') {
      throw new AppError('Cannot change status while driver is on a trip', 400);
    }

    driver.availability.status = status;
    await driver.save();

    res.status(200).json({
      success: true,
      message: `Driver status updated to ${status}`,
      data: driver,
    });
  } catch (error) {
    next(error);
  }
};

// Assign driver to a booking
export const assignDriverToBooking = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { driverId, bookingId } = req.body;

    // Validate IDs
    if (!mongoose.Types.ObjectId.isValid(driverId) || !mongoose.Types.ObjectId.isValid(bookingId)) {
      throw new AppError('Invalid driver or booking ID', 400);
    }

    // Get driver and verify ownership
    const driver = await Driver.findOne({
      _id: driverId,
      ownerId: req.user.id,
      isActive: true,
    });

    if (!driver) {
      throw new AppError('Driver not found', 404);
    }

    // Check driver availability
    if (driver.availability.status !== 'available') {
      throw new AppError('Driver is not available', 400);
    }

    // Check if license is valid
    if (new Date() >= new Date(driver.license.validUpto)) {
      throw new AppError('Driver license has expired', 400);
    }

    // Get booking and verify ownership
    const booking = await Booking.findOne({
      _id: bookingId,
      ownerId: req.user.id,
    });

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    // Check booking status
    if (!['confirmed', 'requested'].includes(booking.status)) {
      throw new AppError('Can only assign driver to confirmed or requested bookings', 400);
    }

    // Assign driver to booking
    booking.driver = {
      name: `${driver.personalInfo.firstName} ${driver.personalInfo.lastName}`,
      phone: driver.personalInfo.phone,
      licenseNumber: driver.license.number,
      photo: driver.personalInfo.photo,
    };
    (booking as any).assignedDriverId = driver._id;
    
    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Driver assigned successfully',
      data: {
        booking: {
          _id: booking._id,
          bookingNumber: booking.bookingNumber,
          driver: booking.driver,
        },
        driver: {
          _id: driver._id,
          name: `${driver.personalInfo.firstName} ${driver.personalInfo.lastName}`,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// Remove driver from booking
export const removeDriverFromBooking = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const booking = await Booking.findOne({
      _id: req.params.bookingId,
      ownerId: req.user.id,
    });

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    // Cannot remove driver if trip is in progress
    if (booking.status === 'in-progress') {
      throw new AppError('Cannot remove driver while trip is in progress', 400);
    }

    // If there's an assigned driver, update their status
    if ((booking as any).assignedDriverId) {
      await Driver.findByIdAndUpdate((booking as any).assignedDriverId, {
        'availability.status': 'available',
        'availability.currentTripId': null,
      });
    }

    booking.driver = {
      name: '',
      phone: '',
      licenseNumber: '',
    };
    (booking as any).assignedDriverId = null;
    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Driver removed from booking',
    });
  } catch (error) {
    next(error);
  }
};

// Get available drivers for a booking (based on car type, dates)
export const getAvailableDrivers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { carType, pickupDate } = req.query;

    const query: any = {
      ownerId: req.user.id,
      isActive: true,
      'availability.status': 'available',
      'license.validUpto': { $gt: new Date() },
    };

    // Filter by car type experience if provided
    if (carType) {
      query['experience.vehicleTypes'] = carType;
    }

    const drivers = await Driver.find(query)
      .select('personalInfo.firstName personalInfo.lastName personalInfo.phone personalInfo.photo license.type ratings.average stats.totalTrips experience.vehicleTypes')
      .sort({ 'ratings.average': -1, 'stats.totalTrips': -1 });

    res.status(200).json({
      success: true,
      count: drivers.length,
      data: drivers,
    });
  } catch (error) {
    next(error);
  }
};

// Get driver statistics
export const getDriverStats = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const driver = await Driver.findOne({
      _id: req.params.id,
      ownerId: req.user.id,
    });

    if (!driver) {
      throw new AppError('Driver not found', 404);
    }

    // Get recent trip history
    const recentTrips = await Booking.find({
      assignedDriverId: driver._id,
      status: { $in: ['completed', 'in-progress'] },
    })
      .select('bookingNumber tripDetails.pickupLocation.city tripDetails.dropLocation.city tripDetails.pickupDateTime status pricing.totalAmount')
      .sort({ createdAt: -1 })
      .limit(10);

    // Calculate monthly stats
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const monthlyTrips = await Booking.countDocuments({
      assignedDriverId: driver._id,
      status: 'completed',
      createdAt: { $gte: startOfMonth },
    });

    const monthlyEarnings = await Booking.aggregate([
      {
        $match: {
          assignedDriverId: driver._id,
          status: 'completed',
          createdAt: { $gte: startOfMonth },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$pricing.totalAmount' },
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        overall: driver.stats,
        monthly: {
          trips: monthlyTrips,
          earnings: monthlyEarnings[0]?.total || 0,
        },
        ratings: {
          average: driver.ratings.average,
          count: driver.ratings.count,
        },
        recentTrips,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Assign cars to driver
export const assignCarsToDriver = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { carIds } = req.body;

    if (!Array.isArray(carIds)) {
      throw new AppError('carIds must be an array', 400);
    }

    const driver = await Driver.findOne({
      _id: req.params.id,
      ownerId: req.user.id,
    });

    if (!driver) {
      throw new AppError('Driver not found', 404);
    }

    driver.assignedCars = carIds.map((id: string) => new mongoose.Types.ObjectId(id));
    await driver.save();

    const updatedDriver = await Driver.findById(driver._id).populate(
      'assignedCars',
      'details.make details.model details.registrationNumber'
    );

    res.status(200).json({
      success: true,
      message: 'Cars assigned to driver successfully',
      data: updatedDriver,
    });
  } catch (error) {
    next(error);
  }
};
