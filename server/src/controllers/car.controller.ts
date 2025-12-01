import { Request, Response, NextFunction } from 'express';
import mongoose, { FilterQuery, SortOrder } from 'mongoose';
import Car, { ICar } from '../models/Car.model';
import Booking from '../models/Booking.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';

const buildCarFilters = (query: Request['query']): FilterQuery<ICar> => {
  const filters: FilterQuery<ICar> = { isActive: true };
  const {
    city,
    state,
    type,
    seatingCapacity,
    minRate,
    maxRate,
    ownerId,
  } = query;

  if (city) {
    filters['location.city'] = new RegExp(`^${city}$`, 'i');
  }
  if (state) {
    filters['location.state'] = new RegExp(`^${state}$`, 'i');
  }
  if (type) {
    filters['category.type'] = type;
  }
  if (seatingCapacity) {
    filters['category.seatingCapacity'] = { $gte: Number(seatingCapacity) };
  }
  if (minRate || maxRate) {
    const priceFilter: Record<string, number> = {};
    if (minRate) {
      priceFilter.$gte = Number(minRate);
    }
    if (maxRate) {
      priceFilter.$lte = Number(maxRate);
    }
    filters['pricing.baseRatePerKm'] = priceFilter as any;
  }
  if (ownerId && mongoose.Types.ObjectId.isValid(ownerId as string)) {
    filters.ownerId = new mongoose.Types.ObjectId(ownerId as string);
  }

  return filters;
};

const resolveSortOption = (sort?: string | string[]): Record<string, SortOrder> => {
  switch (sort) {
    case 'price-asc':
      return { 'pricing.baseRatePerKm': 1 };
    case 'price-desc':
      return { 'pricing.baseRatePerKm': -1 };
    case 'rating':
      return { 'ratings.average': -1 };
    case 'popular':
      return { 'statistics.totalTrips': -1 };
    default:
      return { createdAt: -1 };
  }
};

export const getCars = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Math.max(parseInt((req.query.page as string) || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt((req.query.limit as string) || '10', 10), 1), 50);
    const skip = (page - 1) * limit;

    const filters = buildCarFilters(req.query);
    const sortOption = resolveSortOption(req.query.sort as string);

    const [cars, total] = await Promise.all([
      Car.find(filters)
        .sort(sortOption)
        .skip(skip)
        .limit(limit),
      Car.countDocuments(filters),
    ]);

    res.status(200).json({
      success: true,
      message: 'Cars fetched successfully',
      data: cars,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getCarById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError('Invalid car ID', 400));
    }

    const car = await Car.findById(req.params.id);
    if (!car) {
      return next(new AppError('Car not found', 404));
    }

    res.status(200).json({ success: true, data: car });
  } catch (error) {
    next(error);
  }
};

export const createCar = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      return next(new AppError('Not authorized to create cars', 401));
    }

    const resolvedOwnerId =
      req.user.role === 'admin' && req.body.ownerId ? req.body.ownerId : req.user.id;

    if (!resolvedOwnerId || !mongoose.Types.ObjectId.isValid(resolvedOwnerId)) {
      return next(new AppError('Valid owner ID is required', 400));
    }

    const payload = {
      ...req.body,
      ownerId: resolvedOwnerId,
    };

    const car = await Car.create(payload);

    res.status(201).json({ success: true, message: 'Car created successfully', data: car });
  } catch (error) {
    next(error);
  }
};

export const updateCar = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError('Invalid car ID', 400));
    }

    const car = await Car.findById(req.params.id);
    if (!car) {
      return next(new AppError('Car not found', 404));
    }

    if (car.ownerId.toString() !== req.user?.id && req.user?.role !== 'admin') {
      return next(new AppError('You are not allowed to update this car', 403));
    }

    const updates = { ...req.body };
    if (updates.ownerId && req.user?.role !== 'admin') {
      delete updates.ownerId;
    }

    Object.assign(car, updates);
    await car.save();

    res.status(200).json({ success: true, message: 'Car updated successfully', data: car });
  } catch (error) {
    next(error);
  }
};

export const deleteCar = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError('Invalid car ID', 400));
    }

    const car = await Car.findById(req.params.id);
    if (!car) {
      return next(new AppError('Car not found', 404));
    }

    if (car.ownerId.toString() !== req.user?.id && req.user?.role !== 'admin') {
      return next(new AppError('You are not allowed to delete this car', 403));
    }

    // Check for active bookings before deactivating
    const activeBookings = await Booking.countDocuments({
      carId: car._id,
      status: { $in: ['requested', 'confirmed', 'in-progress'] },
    });

    if (activeBookings > 0) {
      return next(new AppError('Cannot deactivate car with active bookings. Please cancel or complete existing bookings first.', 400));
    }

    car.isActive = false;
    await car.save();

    res.status(200).json({ success: true, message: 'Car deactivated successfully', data: null });
  } catch (error) {
    next(error);
  }
};

export const uploadCarImages = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    res.status(200).json({ success: true, message: 'Upload car images (To be implemented)' });
  } catch (error) {
    next(error);
  }
};

export const updateAvailability = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError('Invalid car ID', 400));
    }

    const car = await Car.findById(req.params.id);
    if (!car) {
      return next(new AppError('Car not found', 404));
    }

    if (car.ownerId.toString() !== req.user?.id && req.user?.role !== 'admin') {
      return next(new AppError('You are not allowed to update availability', 403));
    }

    // Validate status if provided
    const validStatuses = ['available', 'unavailable', 'maintenance', 'pending-approval', 'rejected'];
    if (req.body.status && !validStatuses.includes(req.body.status)) {
      return next(new AppError('Invalid availability status', 400));
    }

    // If making unavailable, check for active bookings
    if (req.body.status === 'unavailable' || req.body.status === 'maintenance') {
      const activeBookings = await Booking.countDocuments({
        carId: car._id,
        status: { $in: ['confirmed', 'in-progress'] },
      });

      if (activeBookings > 0) {
        return next(new AppError('Cannot change availability while bookings are in progress. Please wait for ongoing trips to complete.', 400));
      }
    }

    car.availability.status = req.body.status || car.availability.status;
    if (req.body.blockedDates) {
      car.availability.blockedDates = req.body.blockedDates;
    }
    await car.save();

    res.status(200).json({ success: true, message: 'Availability updated', data: car });
  } catch (error) {
    next(error);
  }
};

export const getCarBookings = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const carId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(carId)) {
      return next(new AppError('Invalid car ID', 400));
    }

    const car = await Car.findById(carId).select('ownerId');
    if (!car) {
      return next(new AppError('Car not found', 404));
    }

    if (car.ownerId.toString() !== req.user?.id && req.user?.role !== 'admin') {
      return next(new AppError('You are not allowed to view these bookings', 403));
    }

    const bookings = await Booking.find({ carId })
      .sort({ createdAt: -1 })
      .limit(20);

    res.status(200).json({ success: true, data: bookings });
  } catch (error) {
    next(error);
  }
};

export const getOwnerCars = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const ownerId = req.params.ownerId || req.user?.id;
    if (!ownerId) {
      return next(new AppError('Owner ID is required', 400));
    }

    if (!mongoose.Types.ObjectId.isValid(ownerId)) {
      return next(new AppError('Invalid owner ID', 400));
    }

    if (ownerId !== req.user?.id && req.user?.role !== 'admin') {
      return next(new AppError('You are not allowed to view these cars', 403));
    }

    const filter: FilterQuery<ICar> = { ownerId: new mongoose.Types.ObjectId(ownerId) };
    const cars = await Car.find(filter).sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: cars });
  } catch (error) {
    next(error);
  }
};
