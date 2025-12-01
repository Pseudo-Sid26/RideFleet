import { Response, NextFunction } from 'express';
import Coupon, { ICoupon } from '../models/Coupon.model';
import Booking from '../models/Booking.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';
import mongoose from 'mongoose';

/**
 * @route   POST /api/coupons
 * @desc    Create a new coupon (Admin only)
 * @access  Private (Admin)
 */
export const createCoupon = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const {
      code,
      description,
      discountType,
      discountValue,
      minBookingAmount,
      maxDiscount,
      usageLimit,
      usagePerUser,
      validFrom,
      validUntil,
      applicableTo,
    } = req.body;

    // Check if coupon code already exists
    const existingCoupon = await Coupon.findOne({ code: code.toUpperCase() });
    if (existingCoupon) {
      throw new AppError('Coupon code already exists', 400);
    }

    const coupon = await Coupon.create({
      code: code.toUpperCase(),
      description,
      discountType,
      discountValue,
      minBookingAmount: minBookingAmount || 0,
      maxDiscount,
      usageLimit: usageLimit || 100,
      usagePerUser: usagePerUser || 1,
      validFrom: new Date(validFrom),
      validUntil: new Date(validUntil),
      applicableTo: applicableTo || {},
      createdBy: req.user.id,
    });

    res.status(201).json({
      success: true,
      message: 'Coupon created successfully',
      data: coupon,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/coupons
 * @desc    Get all coupons (Admin only)
 * @access  Private (Admin)
 */
export const getAllCoupons = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const { status, page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    let query: any = {};
    
    if (status === 'active') {
      const now = new Date();
      query = {
        isActive: true,
        validFrom: { $lte: now },
        validUntil: { $gte: now },
        $expr: { $lt: ['$usedCount', '$usageLimit'] },
      };
    } else if (status === 'expired') {
      query = {
        $or: [
          { validUntil: { $lt: new Date() } },
          { $expr: { $gte: ['$usedCount', '$usageLimit'] } },
        ],
      };
    } else if (status === 'inactive') {
      query = { isActive: false };
    }

    const [coupons, total] = await Promise.all([
      Coupon.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate('createdBy', 'email profile.firstName profile.lastName'),
      Coupon.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: coupons,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/coupons/available
 * @desc    Get available coupons for users
 * @access  Private
 */
export const getAvailableCoupons = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      validFrom: { $lte: now },
      validUntil: { $gte: now },
      $expr: { $lt: ['$usedCount', '$usageLimit'] },
    }).select('code description discountType discountValue minBookingAmount maxDiscount validUntil');

    // Filter coupons the user can still use
    const availableCoupons = coupons.filter((coupon: any) => {
      const userUsage = coupon.usedBy?.filter(
        (u: any) => u.userId?.toString() === req.user?.id
      ).length || 0;
      return userUsage < coupon.usagePerUser;
    });

    res.status(200).json({
      success: true,
      data: availableCoupons,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/coupons/validate
 * @desc    Validate a coupon code
 * @access  Private
 */
export const validateCoupon = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { code, bookingAmount, carType, tripType, city } = req.body;

    if (!code) {
      throw new AppError('Coupon code is required', 400);
    }

    const coupon = await Coupon.findOne({ code: code.toUpperCase() });

    if (!coupon) {
      throw new AppError('Invalid coupon code', 404);
    }

    // Check if coupon is active
    if (!coupon.isActive) {
      throw new AppError('This coupon is no longer active', 400);
    }

    // Check validity dates
    const now = new Date();
    if (coupon.validFrom > now) {
      throw new AppError('This coupon is not yet valid', 400);
    }
    if (coupon.validUntil < now) {
      throw new AppError('This coupon has expired', 400);
    }

    // Check usage limit
    if (coupon.usedCount >= coupon.usageLimit) {
      throw new AppError('This coupon has reached its usage limit', 400);
    }

    // Check user usage limit - safely handle undefined usedBy array
    const usedByArray = coupon.usedBy || [];
    const userUsage = usedByArray.filter(
      (u) => u.userId?.toString() === req.user?.id
    ).length;
    if (userUsage >= coupon.usagePerUser) {
      throw new AppError('You have already used this coupon', 400);
    }

    // Check minimum booking amount
    if (bookingAmount && bookingAmount < coupon.minBookingAmount) {
      throw new AppError(
        `Minimum booking amount is ₹${coupon.minBookingAmount}`,
        400
      );
    }

    // Check applicability
    if (coupon.applicableTo) {
      if (
        carType &&
        coupon.applicableTo.carTypes?.length &&
        !coupon.applicableTo.carTypes.includes(carType)
      ) {
        throw new AppError('This coupon is not valid for this car type', 400);
      }
      if (
        tripType &&
        coupon.applicableTo.tripTypes?.length &&
        !coupon.applicableTo.tripTypes.includes(tripType)
      ) {
        throw new AppError('This coupon is not valid for this trip type', 400);
      }
      if (
        city &&
        coupon.applicableTo.cities?.length &&
        !coupon.applicableTo.cities.includes(city)
      ) {
        throw new AppError('This coupon is not valid for this city', 400);
      }
    }

    // Calculate discount
    let discount = 0;
    if (bookingAmount) {
      if (coupon.discountType === 'percentage') {
        discount = (bookingAmount * coupon.discountValue) / 100;
        if (coupon.maxDiscount && discount > coupon.maxDiscount) {
          discount = coupon.maxDiscount;
        }
      } else {
        discount = coupon.discountValue;
      }
      discount = Math.min(discount, bookingAmount);
    }

    res.status(200).json({
      success: true,
      message: 'Coupon is valid',
      data: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        maxDiscount: coupon.maxDiscount,
        minBookingAmount: coupon.minBookingAmount,
        calculatedDiscount: Math.round(discount),
        finalAmount: bookingAmount ? Math.round(bookingAmount - discount) : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/coupons/apply
 * @desc    Apply coupon to a booking
 * @access  Private
 */
export const applyCoupon = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { code, bookingId } = req.body;

    if (!code || !bookingId) {
      throw new AppError('Coupon code and booking ID are required', 400);
    }

    // Find booking
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    // Check if booking belongs to user
    if (booking.passengerId.toString() !== req.user.id) {
      throw new AppError('Not authorized to modify this booking', 403);
    }

    // Check if coupon already applied
    if (booking.coupon?.code) {
      throw new AppError('A coupon is already applied to this booking', 400);
    }

    // Find and validate coupon
    const coupon = await Coupon.findOne({ code: code.toUpperCase() });
    if (!coupon) {
      throw new AppError('Invalid coupon code', 404);
    }

    // Validate coupon (reuse validation logic)
    const now = new Date();
    if (!coupon.isActive || coupon.validFrom > now || coupon.validUntil < now) {
      throw new AppError('This coupon is not valid', 400);
    }
    if (coupon.usedCount >= coupon.usageLimit) {
      throw new AppError('This coupon has reached its usage limit', 400);
    }
    // Safe array access for usedBy
    const usedByArray = coupon.usedBy || [];
    const userUsage = usedByArray.filter(
      (u) => u.userId?.toString() === req.user?.id
    ).length;
    if (userUsage >= coupon.usagePerUser) {
      throw new AppError('You have already used this coupon', 400);
    }

    // SECURITY: Cannot apply coupon to already paid bookings
    if (booking.payment.status !== 'pending') {
      throw new AppError('Cannot apply coupon to a booking that has already been paid', 400);
    }

    // SECURITY: Cannot apply coupon to cancelled bookings
    if (booking.status === 'cancelled') {
      throw new AppError('Cannot apply coupon to a cancelled booking', 400);
    }

    const bookingAmount = booking.pricing.totalAmount;
    if (bookingAmount < coupon.minBookingAmount) {
      throw new AppError(
        `Minimum booking amount is ₹${coupon.minBookingAmount}`,
        400
      );
    }

    // Calculate discount
    let discount = 0;
    if (coupon.discountType === 'percentage') {
      discount = (bookingAmount * coupon.discountValue) / 100;
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }
    } else {
      discount = coupon.discountValue;
    }
    discount = Math.round(Math.min(discount, bookingAmount));

    // Update booking with coupon
    booking.coupon = {
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountAmount: discount,
    };
    booking.pricing.discountAmount = discount;
    booking.pricing.totalAmount = bookingAmount - discount;
    booking.pricing.advanceAmount = Math.round((bookingAmount - discount) * 0.3);
    booking.pricing.remainingAmount = Math.round((bookingAmount - discount) * 0.7);

    await booking.save();

    // Update coupon usage
    coupon.usedCount += 1;
    coupon.usedBy.push({
      userId: new mongoose.Types.ObjectId(req.user.id),
      usedAt: new Date(),
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    await coupon.save();

    res.status(200).json({
      success: true,
      message: 'Coupon applied successfully',
      data: {
        coupon: {
          code: coupon.code,
          discountAmount: discount,
        },
        booking: {
          originalAmount: bookingAmount + discount,
          discountAmount: discount,
          finalAmount: booking.pricing.totalAmount,
          advanceAmount: booking.pricing.advanceAmount,
          remainingAmount: booking.pricing.remainingAmount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   DELETE /api/coupons/remove/:bookingId
 * @desc    Remove coupon from a booking
 * @access  Private
 */
export const removeCoupon = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { bookingId } = req.params;

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (booking.passengerId.toString() !== req.user.id) {
      throw new AppError('Not authorized', 403);
    }

    if (!booking.coupon?.code) {
      throw new AppError('No coupon applied to this booking', 400);
    }

    // Restore original pricing
    const discountAmount = booking.coupon.discountAmount || 0;
    const originalAmount = booking.pricing.totalAmount + discountAmount;

    // Update coupon usage (decrement)
    await Coupon.findOneAndUpdate(
      { code: booking.coupon.code },
      {
        $inc: { usedCount: -1 },
        $pull: { usedBy: { bookingId: booking._id } },
      }
    );

    // Remove coupon from booking
    booking.coupon = undefined;
    booking.pricing.discountAmount = 0;
    booking.pricing.totalAmount = originalAmount;
    booking.pricing.advanceAmount = Math.round(originalAmount * 0.3);
    booking.pricing.remainingAmount = Math.round(originalAmount * 0.7);

    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Coupon removed successfully',
      data: {
        originalAmount,
        advanceAmount: booking.pricing.advanceAmount,
        remainingAmount: booking.pricing.remainingAmount,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   PUT /api/coupons/:id
 * @desc    Update a coupon (Admin only)
 * @access  Private (Admin)
 */
export const updateCoupon = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const { id } = req.params;
    const updateData = req.body;

    // Don't allow updating the code
    delete updateData.code;
    delete updateData.usedCount;
    delete updateData.usedBy;
    delete updateData.createdBy;

    const coupon = await Coupon.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!coupon) {
      throw new AppError('Coupon not found', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Coupon updated successfully',
      data: coupon,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   DELETE /api/coupons/:id
 * @desc    Delete a coupon (Admin only)
 * @access  Private (Admin)
 */
export const deleteCoupon = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const { id } = req.params;

    const coupon = await Coupon.findByIdAndDelete(id);

    if (!coupon) {
      throw new AppError('Coupon not found', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Coupon deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   PATCH /api/coupons/:id/toggle
 * @desc    Toggle coupon active status (Admin only)
 * @access  Private (Admin)
 */
export const toggleCouponStatus = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const { id } = req.params;

    const coupon = await Coupon.findById(id);
    if (!coupon) {
      throw new AppError('Coupon not found', 404);
    }

    coupon.isActive = !coupon.isActive;
    await coupon.save();

    res.status(200).json({
      success: true,
      message: `Coupon ${coupon.isActive ? 'activated' : 'deactivated'} successfully`,
      data: coupon,
    });
  } catch (error) {
    next(error);
  }
};
