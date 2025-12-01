import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.model';
import Car from '../models/Car.model';
import Booking from '../models/Booking.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';

// Ensure admin access
const ensureAdmin = (req: AuthRequest): void => {
  if (!req.user || req.user.role !== 'admin') {
    throw new AppError('Admin access required', 403);
  }
};

// @desc    Get admin dashboard stats
// @route   GET /api/admin/dashboard
export const getDashboardStats = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const [
      totalUsers,
      totalOwners,
      totalPassengers,
      totalCars,
      availableCars,
      pendingApprovalCars,
      totalBookings,
      completedBookings,
      cancelledBookings,
      revenueData,
      recentBookings,
      recentUsers,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'owner' }),
      User.countDocuments({ role: 'passenger' }),
      Car.countDocuments(),
      Car.countDocuments({ 'availability.status': 'available' }),
      Car.countDocuments({ 'availability.status': 'pending-approval' }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'completed' }),
      Booking.countDocuments({ status: 'cancelled' }),
      Booking.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: null, totalRevenue: { $sum: '$pricing.totalAmount' }, platformFees: { $sum: '$pricing.platformFee' } } },
      ]),
      Booking.find().sort({ createdAt: -1 }).limit(5).populate('passengerId', 'profile email').populate('carId', 'details').lean(),
      User.find().sort({ createdAt: -1 }).limit(5).select('profile email role createdAt').lean(),
    ]);

    const revenue = revenueData[0] || { totalRevenue: 0, platformFees: 0 };

    // Get monthly booking trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyTrend = await Booking.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          bookings: { $sum: 1 },
          revenue: { $sum: '$pricing.totalAmount' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.status(200).json({
      success: true,
      data: {
        users: {
          total: totalUsers,
          owners: totalOwners,
          passengers: totalPassengers,
        },
        cars: {
          total: totalCars,
          available: availableCars,
          pendingApproval: pendingApprovalCars,
        },
        bookings: {
          total: totalBookings,
          completed: completedBookings,
          cancelled: cancelledBookings,
          active: totalBookings - completedBookings - cancelledBookings,
        },
        revenue: {
          total: revenue.totalRevenue,
          platformFees: revenue.platformFees,
        },
        monthlyTrend,
        recentBookings,
        recentUsers,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users with pagination and filters
// @route   GET /api/admin/users
export const getAllUsers = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const { page = 1, limit = 20, role, search, status } = req.query;
    const pageNum = Math.max(Number(page), 1);
    const limitNum = Math.min(Math.max(Number(limit), 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const query: Record<string, any> = {};

    if (role && ['passenger', 'owner', 'admin'].includes(role as string)) {
      query.role = role;
    }

    if (status === 'verified') {
      query['verification.email'] = true;
    } else if (status === 'unverified') {
      query['verification.email'] = false;
    }

    if (search) {
      const searchRegex = new RegExp(search as string, 'i');
      query.$or = [
        { email: searchRegex },
        { phone: searchRegex },
        { 'profile.firstName': searchRegex },
        { 'profile.lastName': searchRegex },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(query)
        .select('-password -refreshToken')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      User.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: users,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user by ID
// @route   GET /api/admin/users/:id
export const getUserById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid user ID', 400);
    }

    const user = await User.findById(req.params.id).select('-password -refreshToken');
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Get user's bookings count
    const bookingsCount = await Booking.countDocuments({
      $or: [{ passengerId: user._id }, { ownerId: user._id }],
    });

    // Get user's cars if owner
    let carsCount = 0;
    if (user.role === 'owner') {
      carsCount = await Car.countDocuments({ ownerId: user._id });
    }

    res.status(200).json({
      success: true,
      data: {
        ...user.toObject(),
        stats: {
          bookings: bookingsCount,
          cars: carsCount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user status (ban/unban)
// @route   PUT /api/admin/users/:id/status
export const updateUserStatus = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid user ID', 400);
    }

    const { isActive, reason } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        isActive: Boolean(isActive),
        $push: {
          'adminNotes': {
            action: isActive ? 'activated' : 'deactivated',
            reason: reason || 'Admin action',
            date: new Date(),
            by: req.user!.id,
          },
        },
      },
      { new: true }
    ).select('-password -refreshToken');

    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.status(200).json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all cars with pagination and filters
// @route   GET /api/admin/cars
export const getAllCars = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const { page = 1, limit = 20, status, type, search, city } = req.query;
    const pageNum = Math.max(Number(page), 1);
    const limitNum = Math.min(Math.max(Number(limit), 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const query: Record<string, any> = {};

    if (status) {
      query['availability.status'] = status;
    }

    if (type) {
      query['category.type'] = type;
    }

    if (city) {
      query['location.city'] = new RegExp(city as string, 'i');
    }

    if (search) {
      const searchRegex = new RegExp(search as string, 'i');
      query.$or = [
        { 'details.make': searchRegex },
        { 'details.model': searchRegex },
        { 'details.registrationNumber': searchRegex },
      ];
    }

    const [cars, total] = await Promise.all([
      Car.find(query)
        .populate('ownerId', 'profile email phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Car.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: cars,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve or reject car listing
// @route   PUT /api/admin/cars/:id/approval
export const updateCarApproval = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid car ID', 400);
    }

    const { approved, reason } = req.body;

    const car = await Car.findByIdAndUpdate(
      req.params.id,
      {
        'availability.status': approved ? 'available' : 'rejected',
        'approval.status': approved ? 'approved' : 'rejected',
        'approval.reviewedBy': req.user!.id,
        'approval.reviewedAt': new Date(),
        'approval.notes': reason || (approved ? 'Approved by admin' : 'Rejected by admin'),
      },
      { new: true }
    ).populate('ownerId', 'profile email');

    if (!car) {
      throw new AppError('Car not found', 404);
    }

    res.status(200).json({
      success: true,
      message: `Car ${approved ? 'approved' : 'rejected'} successfully`,
      data: car,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete car (admin)
// @route   DELETE /api/admin/cars/:id
export const deleteCar = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid car ID', 400);
    }

    // Check for active bookings
    const activeBookings = await Booking.countDocuments({
      carId: req.params.id,
      status: { $in: ['requested', 'confirmed', 'in-progress'] },
    });

    if (activeBookings > 0) {
      throw new AppError('Cannot delete car with active bookings', 400);
    }

    const car = await Car.findByIdAndDelete(req.params.id);
    if (!car) {
      throw new AppError('Car not found', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Car deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all bookings with pagination and filters
// @route   GET /api/admin/bookings
export const getAllBookings = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const { page = 1, limit = 20, status, search, dateFrom, dateTo } = req.query;
    const pageNum = Math.max(Number(page), 1);
    const limitNum = Math.min(Math.max(Number(limit), 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const query: Record<string, any> = {};

    if (status) {
      query.status = status;
    }

    if (dateFrom || dateTo) {
      query['tripDetails.pickupDateTime'] = {};
      if (dateFrom) query['tripDetails.pickupDateTime'].$gte = new Date(dateFrom as string);
      if (dateTo) query['tripDetails.pickupDateTime'].$lte = new Date(dateTo as string);
    }

    if (search) {
      query.bookingNumber = new RegExp(search as string, 'i');
    }

    const [bookings, total] = await Promise.all([
      Booking.find(query)
        .populate('passengerId', 'profile email phone')
        .populate('ownerId', 'profile email phone')
        .populate('carId', 'details category images')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Booking.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: bookings,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get booking by ID (admin view)
// @route   GET /api/admin/bookings/:id
export const getBookingById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid booking ID', 400);
    }

    const booking = await Booking.findById(req.params.id)
      .populate('passengerId', 'profile email phone')
      .populate('ownerId', 'profile email phone')
      .populate('carId', 'details category images pricing');

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    res.status(200).json({
      success: true,
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update booking status (admin override)
// @route   PUT /api/admin/bookings/:id/status
export const updateBookingStatus = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid booking ID', 400);
    }

    const { status, reason } = req.body;
    const validStatuses = ['requested', 'confirmed', 'in-progress', 'completed', 'cancelled'];

    if (!validStatuses.includes(status)) {
      throw new AppError('Invalid status', 400);
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    booking.status = status;
    booking.timeline.push({
      status,
      timestamp: new Date(),
      note: `Admin override: ${reason || 'Status updated by admin'}`,
    });

    if (status === 'cancelled') {
      booking.cancellation = {
        cancelledBy: 'admin',
        reason: reason || 'Cancelled by admin',
        refundAmount: booking.pricing.advanceAmount,
        penaltyAmount: 0,
        date: new Date(),
      };
    }

    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Booking status updated',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get users pending KYC verification
// @route   GET /api/admin/kyc/pending
export const getPendingKYC = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find({ 'verification.kycStatus': 'pending' })
        .select('email phone profile verification createdAt')
        .sort({ createdAt: 1 }) // Oldest first
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments({ 'verification.kycStatus': 'pending' }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        users,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all KYC submissions (with filtering)
// @route   GET /api/admin/kyc
export const getAllKYC = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;
    const status = req.query.status as string;

    const query: any = {
      'verification.documents': { $exists: true },
    };

    if (status && ['pending', 'verified', 'rejected'].includes(status)) {
      query['verification.kycStatus'] = status;
    }

    const [users, total] = await Promise.all([
      User.find(query)
        .select('email phone profile verification role createdAt updatedAt')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: {
        users,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single user's KYC details
// @route   GET /api/admin/kyc/:userId
export const getKYCDetails = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw new AppError('Invalid user ID', 400);
    }

    const user = await User.findById(userId)
      .select('email phone profile verification role businessDetails createdAt updatedAt')
      .lean();

    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Get user's booking history (for verification context)
    const bookingStats = await Booking.aggregate([
      { $match: { passengerId: new mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: null,
          totalBookings: { $sum: 1 },
          completedBookings: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          totalSpent: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$pricing.totalAmount', 0] } },
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        user,
        bookingStats: bookingStats[0] || { totalBookings: 0, completedBookings: 0, totalSpent: 0 },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve user's KYC
// @route   POST /api/admin/kyc/:userId/approve
export const approveKYC = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const { userId } = req.params;
    const { notes } = req.body;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw new AppError('Invalid user ID', 400);
    }

    const user = await User.findById(userId);

    if (!user) {
      throw new AppError('User not found', 404);
    }

    if (user.verification.kycStatus === 'verified') {
      throw new AppError('KYC already verified', 400);
    }

    // Update KYC status
    user.verification.kycStatus = 'verified';
    
    // Add verification log
    if (!user.verification.kycVerificationLog) {
      (user.verification as any).kycVerificationLog = [];
    }
    (user.verification as any).kycVerificationLog.push({
      action: 'approved',
      by: req.user!.id,
      date: new Date(),
      notes: notes || 'KYC approved',
    });

    await user.save();

    // Send notification to user
    // TODO: Send email/SMS notification

    res.status(200).json({
      success: true,
      message: 'KYC approved successfully',
      data: {
        userId: user._id,
        kycStatus: 'verified',
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reject user's KYC
// @route   POST /api/admin/kyc/:userId/reject
export const rejectKYC = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const { userId } = req.params;
    const { reason, notes } = req.body;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw new AppError('Invalid user ID', 400);
    }

    if (!reason) {
      throw new AppError('Rejection reason is required', 400);
    }

    const user = await User.findById(userId);

    if (!user) {
      throw new AppError('User not found', 404);
    }

    if (user.verification.kycStatus === 'rejected') {
      throw new AppError('KYC already rejected', 400);
    }

    // Update KYC status
    user.verification.kycStatus = 'rejected';
    
    // Add verification log
    if (!user.verification.kycVerificationLog) {
      (user.verification as any).kycVerificationLog = [];
    }
    (user.verification as any).kycVerificationLog.push({
      action: 'rejected',
      by: req.user!.id,
      date: new Date(),
      reason,
      notes: notes || '',
    });

    await user.save();

    // Send notification to user with rejection reason
    // TODO: Send email/SMS notification

    res.status(200).json({
      success: true,
      message: 'KYC rejected',
      data: {
        userId: user._id,
        kycStatus: 'rejected',
        reason,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Request re-submission of KYC documents
// @route   POST /api/admin/kyc/:userId/request-resubmission
export const requestKYCResubmission = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const { userId } = req.params;
    const { documents, reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw new AppError('Invalid user ID', 400);
    }

    if (!documents || !Array.isArray(documents) || documents.length === 0) {
      throw new AppError('Specify which documents need re-submission', 400);
    }

    if (!reason) {
      throw new AppError('Reason for re-submission is required', 400);
    }

    const user = await User.findById(userId);

    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Set status back to pending
    user.verification.kycStatus = 'pending';
    
    // Add verification log
    if (!user.verification.kycVerificationLog) {
      (user.verification as any).kycVerificationLog = [];
    }
    (user.verification as any).kycVerificationLog.push({
      action: 'resubmission_requested',
      by: req.user!.id,
      date: new Date(),
      documents,
      reason,
    });

    await user.save();

    // Send notification to user
    // TODO: Send email/SMS notification with required documents

    res.status(200).json({
      success: true,
      message: 'Re-submission requested',
      data: {
        userId: user._id,
        documentsRequested: documents,
        reason,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get KYC statistics
// @route   GET /api/admin/kyc/stats
export const getKYCStats = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    ensureAdmin(req);

    const stats = await User.aggregate([
      {
        $match: {
          'verification.documents': { $exists: true },
        },
      },
      {
        $group: {
          _id: '$verification.kycStatus',
          count: { $sum: 1 },
        },
      },
    ]);

    // Get recent verifications (last 7 days)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const recentVerifications = await User.find({
      'verification.kycStatus': 'verified',
      updatedAt: { $gte: weekAgo },
    })
      .select('profile.firstName profile.lastName email updatedAt')
      .sort({ updatedAt: -1 })
      .limit(10)
      .lean();

    const formattedStats = {
      pending: 0,
      verified: 0,
      rejected: 0,
    };

    stats.forEach((s) => {
      if (s._id && formattedStats.hasOwnProperty(s._id)) {
        formattedStats[s._id as keyof typeof formattedStats] = s.count;
      }
    });

    res.status(200).json({
      success: true,
      data: {
        stats: formattedStats,
        total: Object.values(formattedStats).reduce((a, b) => a + b, 0),
        recentVerifications,
      },
    });
  } catch (error) {
    next(error);
  }
};
