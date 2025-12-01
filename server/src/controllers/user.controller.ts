import { Response, NextFunction } from 'express';
import mongoose, { FilterQuery } from 'mongoose';
import bcrypt from 'bcryptjs';
import { AuthRequest } from '../middleware/auth.middleware';
import Booking, { IBooking } from '../models/Booking.model';
import User from '../models/User.model';
import Car from '../models/Car.model';
import { AppError } from '../middleware/error.middleware';

const BOOKING_STATUSES: IBooking['status'][] = ['requested', 'confirmed', 'in-progress', 'completed', 'cancelled'];

/**
 * Calculate profile completion percentage
 */
const calculateProfileCompletion = (user: any): { percentage: number; missing: string[]; completed: string[] } => {
  const checks = [
    { field: 'profile.firstName', label: 'First Name', weight: 10 },
    { field: 'profile.lastName', label: 'Last Name', weight: 10 },
    { field: 'profile.avatar', label: 'Profile Photo', weight: 10 },
    { field: 'profile.dateOfBirth', label: 'Date of Birth', weight: 5 },
    { field: 'profile.gender', label: 'Gender', weight: 5 },
    { field: 'profile.address.street', label: 'Address', weight: 5 },
    { field: 'profile.address.city', label: 'City', weight: 5 },
    { field: 'profile.address.state', label: 'State', weight: 5 },
    { field: 'profile.address.pincode', label: 'Pincode', weight: 5 },
    { field: 'verification.emailVerified', label: 'Email Verification', weight: 10 },
    { field: 'verification.phoneVerified', label: 'Phone Verification', weight: 10 },
    { field: 'verification.documents.aadhar', label: 'Aadhaar Document', weight: 5 },
    { field: 'verification.documents.pan', label: 'PAN Document', weight: 5 },
    { field: 'emergencyContacts.0', label: 'Emergency Contact', weight: 10 },
  ];

  const missing: string[] = [];
  const completed: string[] = [];
  let totalWeight = 0;
  let earnedWeight = 0;

  for (const check of checks) {
    totalWeight += check.weight;
    const value = check.field.split('.').reduce((obj, key) => obj?.[key], user);
    
    if (value && value !== '' && value !== false) {
      earnedWeight += check.weight;
      completed.push(check.label);
    } else {
      missing.push(check.label);
    }
  }

  const percentage = Math.round((earnedWeight / totalWeight) * 100);

  return { percentage, missing, completed };
};

/**
 * @route   GET /api/users/profile
 * @desc    Get current user profile
 * @access  Private
 */
export const getProfile = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const user = await User.findById(req.user.id).select('-password -refreshTokens');

    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Calculate profile completion
    const profileCompletion = calculateProfileCompletion(user.toObject());

    res.status(200).json({
      success: true,
      message: 'Profile fetched successfully',
      data: user,
      profileCompletion,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/users/profile-completion
 * @desc    Get profile completion status
 * @access  Private
 */
export const getProfileCompletion = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const completion = calculateProfileCompletion(user.toObject());

    res.status(200).json({
      success: true,
      data: {
        percentage: completion.percentage,
        completedFields: completion.completed,
        missingFields: completion.missing,
        suggestions: completion.missing.slice(0, 3).map(field => `Add your ${field}`),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   PUT /api/users/profile
 * @desc    Update user profile
 * @access  Private
 */
export const updateProfile = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const allowedFields = [
      'profile.firstName',
      'profile.lastName',
      'profile.avatar',
      'profile.dateOfBirth',
      'profile.gender',
      'profile.address.street',
      'profile.address.city',
      'profile.address.state',
      'profile.address.pincode',
      'phone',
    ];

    const updates: Record<string, any> = {};

    // Flatten nested updates
    const flattenObject = (obj: any, prefix = ''): void => {
      for (const key of Object.keys(obj)) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
          flattenObject(obj[key], fullKey);
        } else if (allowedFields.includes(fullKey)) {
          updates[fullKey] = obj[key];
        }
      }
    };

    flattenObject(req.body);

    if (Object.keys(updates).length === 0) {
      throw new AppError('No valid fields provided for update', 400);
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password -refreshTokens');

    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/users/documents
 * @desc    Upload KYC document
 * @access  Private
 */
export const uploadDocument = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { documentType, documentUrl, documentNumber } = req.body;

    if (!documentType || !documentUrl) {
      throw new AppError('Document type and URL are required', 400);
    }

    const validTypes = ['aadhaar', 'pan', 'driving-license'];
    if (!validTypes.includes(documentType)) {
      throw new AppError('Invalid document type', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Map document type to schema field
    const docFieldMap: Record<string, string> = {
      'aadhaar': 'aadhar',
      'pan': 'pan',
      'driving-license': 'drivingLicense',
    };

    const field = docFieldMap[documentType];
    
    // Initialize verification.documents if not present
    if (!user.verification.documents) {
      user.verification.documents = {};
    }
    
    // Update the document URL
    (user.verification.documents as any)[field] = documentUrl;

    // Update KYC status to pending if not already verified
    if (user.verification.kycStatus !== 'verified') {
      user.verification.kycStatus = 'pending';
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Document uploaded successfully',
      data: {
        documents: user.verification.documents,
        kycStatus: user.verification.kycStatus,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/users/wallet
 * @desc    Get wallet balance and transactions
 * @access  Private
 */
export const getWallet = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const user = await User.findById(req.user.id).select('wallet');

    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Get recent wallet transactions from bookings
    const recentBookings = await Booking.find({
      passengerId: new mongoose.Types.ObjectId(req.user.id),
      'payment.transactions.0': { $exists: true },
    })
      .select('bookingNumber payment.transactions pricing')
      .sort({ createdAt: -1 })
      .limit(10);

    const transactions = recentBookings.flatMap((booking) =>
      (booking.payment.transactions || []).map((t: any) => ({
        id: t.transactionId,
        bookingNumber: booking.bookingNumber,
        amount: t.amount,
        type: t.type === 'refund' ? 'credit' : 'debit',
        description: t.type === 'refund' ? 'Refund received' : `Payment for booking ${booking.bookingNumber}`,
        status: t.status,
        date: t.createdAt,
      }))
    );

    res.status(200).json({
      success: true,
      message: 'Wallet details fetched successfully',
      data: {
        balance: user.wallet?.balance || 0,
        currency: 'INR',
        transactions,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/users/wallet/topup
 * @desc    Add money to wallet
 * @access  Private
 */
export const topupWallet = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { amount } = req.body;

    if (!amount || amount <= 0) {
      throw new AppError('Invalid amount', 400);
    }

    if (amount > 50000) {
      throw new AppError('Maximum topup amount is ₹50,000', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Initialize wallet if not present
    if (!user.wallet) {
      user.wallet = { balance: 0, transactions: [] };
    }

    // Add transaction record
    const transaction = {
      type: 'credit' as const,
      amount,
      description: 'Wallet top-up',
      reference: `TOPUP_${Date.now()}`,
      date: new Date(),
    };

    user.wallet.balance = (user.wallet.balance || 0) + amount;
    user.wallet.transactions = user.wallet.transactions || [];
    user.wallet.transactions.push(transaction);

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Wallet topped up successfully',
      data: {
        newBalance: user.wallet.balance,
        transaction,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getUserBookings = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized to view bookings', 401);
    }

    const page = Math.max(parseInt((req.query.page as string) || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt((req.query.limit as string) || '10', 10), 1), 50);
    const skip = (page - 1) * limit;
    const statusFilter = (req.query.status as string) || undefined;

    const filters: FilterQuery<IBooking> = {
      passengerId: new mongoose.Types.ObjectId(req.user.id),
    };

    if (statusFilter && statusFilter !== 'all' && BOOKING_STATUSES.includes(statusFilter as IBooking['status'])) {
      filters.status = statusFilter as IBooking['status'];
    }

    const [bookings, totalForFilter, groupedTotals] = await Promise.all([
      Booking.find(filters)
        .populate('carId', 'details category pricing availability ownerId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Booking.countDocuments(filters),
      Booking.aggregate([
        { $match: { passengerId: new mongoose.Types.ObjectId(req.user.id) } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const totalsByStatus = groupedTotals.reduce<Record<string, number>>((acc, item) => {
      if (item?._id) {
        acc[item._id as string] = item.count;
      }
      return acc;
    }, {});

    const totalBookings = groupedTotals.reduce((sum, item) => sum + (item.count || 0), 0);
    const upcomingStatuses: IBooking['status'][] = ['requested', 'confirmed', 'in-progress'];

    const stats = {
      total: totalBookings,
      upcoming: upcomingStatuses.reduce((sum, status) => sum + (totalsByStatus[status] || 0), 0),
      completed: totalsByStatus.completed || 0,
      cancelled: totalsByStatus.cancelled || 0,
    };

    res.status(200).json({
      success: true,
      message: 'User bookings fetched successfully',
      data: bookings,
      pagination: {
        page,
        limit,
        total: totalForFilter,
        totalPages: Math.ceil(totalForFilter / limit) || 1,
      },
      stats,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/users/ratings
 * @desc    Get user ratings and reviews
 * @access  Private
 */
export const getUserRatings = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const user = await User.findById(req.user.id).select('ratings');

    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Get completed bookings with ratings for this user
    const isPassenger = req.user.role === 'passenger';
    const bookingsWithRatings = await Booking.find({
      [isPassenger ? 'passengerId' : 'ownerId']: new mongoose.Types.ObjectId(req.user.id),
      status: 'completed',
      [isPassenger ? 'ratings.byOwner' : 'ratings.byPassenger']: { $exists: true },
    })
      .select('bookingNumber ratings')
      .populate(isPassenger ? 'ownerId' : 'passengerId', 'profile.firstName profile.lastName')
      .sort({ 'ratings.byOwner.date': -1, 'ratings.byPassenger.date': -1 })
      .limit(20);

    const reviews = bookingsWithRatings.map((booking) => {
      const ratingData = isPassenger ? booking.ratings?.byOwner : booking.ratings?.byPassenger;
      const reviewer = isPassenger ? booking.ownerId : booking.passengerId;
      const reviewerProfile = reviewer && typeof reviewer === 'object' && 'profile' in reviewer
        ? (reviewer as any).profile
        : null;

      return {
        rating: (ratingData as any)?.passengerRating || (ratingData as any)?.overallRating || 0,
        comment: ratingData?.comment || '',
        date: ratingData?.date || booking.createdAt,
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        reviewerName: reviewerProfile
          ? `${reviewerProfile.firstName || ''} ${reviewerProfile.lastName || ''}`.trim() || 'Anonymous'
          : 'Anonymous',
      };
    });

    res.status(200).json({
      success: true,
      message: 'User ratings fetched successfully',
      data: {
        average: user.ratings?.average || 0,
        count: user.ratings?.count || 0,
        reviews,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   PUT /api/users/password
 * @desc    Change user password
 * @access  Private
 */
export const changePassword = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      throw new AppError('Current password and new password are required', 400);
    }

    if (newPassword.length < 6) {
      throw new AppError('New password must be at least 6 characters', 400);
    }

    const user = await User.findById(req.user.id).select('+password');
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      throw new AppError('Current password is incorrect', 400);
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);

    // Clear refresh token to force re-login
    user.refreshToken = undefined;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully',
      data: { message: 'Password changed successfully' },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/users/favorites
 * @desc    Get user's favorite cars
 * @access  Private
 */
export const getFavorites = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const user = await User.findById(req.user.id).populate({
      path: 'favorites',
      populate: {
        path: 'ownerId',
        select: 'profile.firstName profile.lastName ratings',
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Favorites fetched successfully',
      data: user.favorites || [],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/users/favorites/:carId
 * @desc    Add car to favorites
 * @access  Private
 */
export const addToFavorites = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { carId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(carId)) {
      throw new AppError('Invalid car ID', 400);
    }

    // Check if car exists
    const car = await Car.findById(carId);
    if (!car) {
      throw new AppError('Car not found', 404);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Check if already in favorites
    const carObjectId = new mongoose.Types.ObjectId(carId);
    if (user.favorites?.some(fav => fav.equals(carObjectId))) {
      throw new AppError('Car already in favorites', 400);
    }

    // Add to favorites
    user.favorites = user.favorites || [];
    user.favorites.push(carObjectId);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Car added to favorites',
      data: { carId },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   DELETE /api/users/favorites/:carId
 * @desc    Remove car from favorites
 * @access  Private
 */
export const removeFromFavorites = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { carId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(carId)) {
      throw new AppError('Invalid car ID', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const carObjectId = new mongoose.Types.ObjectId(carId);
    const initialLength = user.favorites?.length || 0;
    user.favorites = (user.favorites || []).filter(fav => !fav.equals(carObjectId));

    if (user.favorites.length === initialLength) {
      throw new AppError('Car not in favorites', 400);
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Car removed from favorites',
      data: { carId },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/users/favorites/check/:carId
 * @desc    Check if car is in favorites
 * @access  Private
 */
export const checkFavorite = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { carId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(carId)) {
      throw new AppError('Invalid car ID', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const carObjectId = new mongoose.Types.ObjectId(carId);
    const isFavorite = user.favorites?.some(fav => fav.equals(carObjectId)) || false;

    res.status(200).json({
      success: true,
      data: { isFavorite },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/users/addresses
 * @desc    Get user's saved addresses
 * @access  Private
 */
export const getSavedAddresses = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.status(200).json({
      success: true,
      data: user.savedAddresses || [],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/users/addresses
 * @desc    Add a saved address
 * @access  Private
 */
export const addSavedAddress = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { label, address, city, state, pincode, coordinates, isDefault } = req.body;

    if (!label || !address || !city || !state) {
      throw new AppError('Label, address, city, and state are required', 400);
    }

    if (!['home', 'work', 'other'].includes(label)) {
      throw new AppError('Label must be home, work, or other', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Check if label already exists (for home/work)
    if (label !== 'other') {
      const existingIndex = user.savedAddresses?.findIndex(addr => addr.label === label);
      if (existingIndex !== undefined && existingIndex >= 0) {
        throw new AppError(`${label} address already exists. Please update instead.`, 400);
      }
    }

    // Limit to 5 addresses
    if ((user.savedAddresses?.length || 0) >= 5) {
      throw new AppError('Maximum 5 addresses allowed', 400);
    }

    // If setting as default, remove default from others
    if (isDefault && user.savedAddresses) {
      user.savedAddresses.forEach(addr => {
        addr.isDefault = false;
      });
    }

    const newAddress = {
      _id: new mongoose.Types.ObjectId(),
      label,
      address,
      city,
      state,
      pincode: pincode || '',
      coordinates: coordinates || [0, 0],
      isDefault: isDefault || false,
    };

    user.savedAddresses = user.savedAddresses || [];
    user.savedAddresses.push(newAddress);
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Address added successfully',
      data: newAddress,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   PUT /api/users/addresses/:addressId
 * @desc    Update a saved address
 * @access  Private
 */
export const updateSavedAddress = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { addressId } = req.params;
    const { label, address, city, state, pincode, coordinates, isDefault } = req.body;

    // Validate addressId format
    if (!mongoose.Types.ObjectId.isValid(addressId)) {
      throw new AppError('Invalid address ID', 400);
    }

    // Validate label if provided
    if (label && !['home', 'work', 'other'].includes(label)) {
      throw new AppError('Label must be home, work, or other', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const addressIndex = user.savedAddresses?.findIndex(
      addr => addr._id?.toString() === addressId
    );

    if (addressIndex === undefined || addressIndex === -1) {
      throw new AppError('Address not found', 404);
    }

    // If setting as default, remove default from others
    if (isDefault && user.savedAddresses) {
      user.savedAddresses.forEach((addr, idx) => {
        if (idx !== addressIndex) {
          addr.isDefault = false;
        }
      });
    }

    // Update fields
    if (label) user.savedAddresses![addressIndex].label = label;
    if (address) user.savedAddresses![addressIndex].address = address;
    if (city) user.savedAddresses![addressIndex].city = city;
    if (state) user.savedAddresses![addressIndex].state = state;
    if (pincode !== undefined) user.savedAddresses![addressIndex].pincode = pincode;
    if (coordinates) user.savedAddresses![addressIndex].coordinates = coordinates;
    if (isDefault !== undefined) user.savedAddresses![addressIndex].isDefault = isDefault;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Address updated successfully',
      data: user.savedAddresses![addressIndex],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   DELETE /api/users/addresses/:addressId
 * @desc    Delete a saved address
 * @access  Private
 */
export const deleteSavedAddress = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { addressId } = req.params;

    // Validate addressId format
    if (!mongoose.Types.ObjectId.isValid(addressId)) {
      throw new AppError('Invalid address ID', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const initialLength = user.savedAddresses?.length || 0;
    user.savedAddresses = (user.savedAddresses || []).filter(
      addr => addr._id?.toString() !== addressId
    );

    if (user.savedAddresses.length === initialLength) {
      throw new AppError('Address not found', 404);
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Address deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
