import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.model';
import Booking from '../models/Booking.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';

// Loyalty tier thresholds
const TIER_THRESHOLDS = {
  bronze: 0,
  silver: 500,
  gold: 2000,
  platinum: 5000,
};

// Points to currency conversion (1 point = ₹1)
const POINTS_TO_CURRENCY = 1;

// Calculate tier based on total earned points
const calculateTier = (totalEarned: number): 'bronze' | 'silver' | 'gold' | 'platinum' => {
  if (totalEarned >= TIER_THRESHOLDS.platinum) return 'platinum';
  if (totalEarned >= TIER_THRESHOLDS.gold) return 'gold';
  if (totalEarned >= TIER_THRESHOLDS.silver) return 'silver';
  return 'bronze';
};

/**
 * @route   GET /api/loyalty
 * @desc    Get user's loyalty points and status
 * @access  Private
 */
export const getLoyaltyStatus = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const user = await User.findById(req.user.id).select('loyalty');

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const loyalty = user.loyalty || {
      points: 0,
      totalEarned: 0,
      totalRedeemed: 0,
      tier: 'bronze',
      history: [],
    };

    // Calculate current tier
    const currentTier = calculateTier(loyalty.totalEarned);
    const nextTier = currentTier === 'platinum' ? null : 
      currentTier === 'gold' ? 'platinum' : 
      currentTier === 'silver' ? 'gold' : 'silver';
    
    const pointsToNextTier = nextTier ? 
      TIER_THRESHOLDS[nextTier] - loyalty.totalEarned : 0;

    // Get tier benefits
    const tierBenefits: Record<string, string[]> = {
      bronze: ['1 point per ₹100 spent', 'Birthday bonus points'],
      silver: ['1.5x points per ₹100 spent', 'Priority support', 'Free cancellation once per month'],
      gold: ['2x points per ₹100 spent', '24/7 priority support', 'Free cancellation twice per month', '5% discount on all bookings'],
      platinum: ['3x points per ₹100 spent', 'VIP support', 'Unlimited free cancellations', '10% discount on all bookings', 'Complimentary upgrades'],
    };

    res.status(200).json({
      success: true,
      data: {
        points: loyalty.points,
        totalEarned: loyalty.totalEarned,
        totalRedeemed: loyalty.totalRedeemed,
        tier: currentTier,
        nextTier,
        pointsToNextTier,
        tierBenefits: tierBenefits[currentTier],
        pointValue: `₹${POINTS_TO_CURRENCY} per point`,
        history: (loyalty.history || []).slice(0, 20), // Last 20 transactions
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/loyalty/history
 * @desc    Get full loyalty points history
 * @access  Private
 */
export const getLoyaltyHistory = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const page = Math.max(parseInt((req.query.page as string) || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt((req.query.limit as string) || '20', 10), 1), 50);

    const user = await User.findById(req.user.id).select('loyalty.history');

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const history = user.loyalty?.history || [];
    const sortedHistory = history.sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    const total = sortedHistory.length;
    const paginatedHistory = sortedHistory.slice((page - 1) * limit, page * limit);

    res.status(200).json({
      success: true,
      data: paginatedHistory,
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

/**
 * @route   POST /api/loyalty/redeem
 * @desc    Redeem loyalty points for wallet balance
 * @access  Private
 */
export const redeemPoints = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { points } = req.body;

    if (!points || points <= 0) {
      throw new AppError('Please specify points to redeem', 400);
    }

    if (points < 100) {
      throw new AppError('Minimum 100 points required for redemption', 400);
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const availablePoints = user.loyalty?.points || 0;

    if (points > availablePoints) {
      throw new AppError(`Insufficient points. You have ${availablePoints} points available`, 400);
    }

    const cashValue = points * POINTS_TO_CURRENCY;

    // Deduct points and add to wallet
    user.loyalty = user.loyalty || {
      points: 0,
      totalEarned: 0,
      totalRedeemed: 0,
      tier: 'bronze',
      history: [],
    };

    user.loyalty.points -= points;
    user.loyalty.totalRedeemed += points;
    user.loyalty.history.push({
      type: 'redeemed',
      points: -points,
      description: `Redeemed ${points} points for ₹${cashValue}`,
      date: new Date(),
    });

    // Update tier
    user.loyalty.tier = calculateTier(user.loyalty.totalEarned);

    // Add to wallet
    user.wallet = user.wallet || { balance: 0, transactions: [] };
    user.wallet.balance += cashValue;
    user.wallet.transactions.push({
      type: 'credit',
      amount: cashValue,
      description: `Loyalty points redemption (${points} points)`,
      date: new Date(),
    });

    await user.save();

    res.status(200).json({
      success: true,
      message: `Successfully redeemed ${points} points for ₹${cashValue}`,
      data: {
        pointsRedeemed: points,
        cashValue,
        remainingPoints: user.loyalty.points,
        newWalletBalance: user.wallet.balance,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/loyalty/apply-to-booking
 * @desc    Apply loyalty points discount to a booking
 * @access  Private
 */
export const applyPointsToBooking = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { bookingId, points } = req.body;

    if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
      throw new AppError('Valid booking ID is required', 400);
    }

    if (!points || points <= 0) {
      throw new AppError('Please specify points to apply', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const availablePoints = user.loyalty?.points || 0;
    if (points > availablePoints) {
      throw new AppError(`Insufficient points. You have ${availablePoints} points available`, 400);
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (booking.passengerId.toString() !== req.user.id) {
      throw new AppError('You can only apply points to your own bookings', 403);
    }

    if (!['requested', 'confirmed'].includes(booking.status)) {
      throw new AppError('Points can only be applied to pending or confirmed bookings', 400);
    }

    // Maximum discount is 20% of booking amount
    const maxDiscount = Math.floor(booking.pricing.totalAmount * 0.2);
    const maxPoints = Math.min(points, maxDiscount);
    const discountAmount = maxPoints * POINTS_TO_CURRENCY;

    // Deduct points
    user.loyalty!.points -= maxPoints;
    user.loyalty!.totalRedeemed += maxPoints;
    user.loyalty!.history.push({
      type: 'redeemed',
      points: -maxPoints,
      description: `Applied to booking #${booking.bookingNumber}`,
      bookingId: booking._id as mongoose.Types.ObjectId,
      date: new Date(),
    });
    await user.save();

    // Apply discount to booking
    (booking.pricing as any).loyaltyDiscount = discountAmount;
    booking.pricing.totalAmount -= discountAmount;
    (booking.pricing as any).balanceAmount = booking.pricing.totalAmount - (booking.pricing.advanceAmount || 0);
    await booking.save();

    res.status(200).json({
      success: true,
      message: `Applied ${maxPoints} points (₹${discountAmount} discount) to booking`,
      data: {
        pointsApplied: maxPoints,
        discountAmount,
        remainingPoints: user.loyalty!.points,
        newBookingAmount: booking.pricing.totalAmount,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/loyalty/tiers
 * @desc    Get all loyalty tier information
 * @access  Public
 */
export const getTierInfo = async (_req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tiers = [
      {
        name: 'Bronze',
        key: 'bronze',
        minPoints: TIER_THRESHOLDS.bronze,
        color: '#CD7F32',
        benefits: [
          'Earn 1 point per ₹100 spent',
          'Birthday bonus (50 points)',
          'Access to exclusive offers',
        ],
      },
      {
        name: 'Silver',
        key: 'silver',
        minPoints: TIER_THRESHOLDS.silver,
        color: '#C0C0C0',
        benefits: [
          'Earn 1.5 points per ₹100 spent',
          'Birthday bonus (100 points)',
          'Priority customer support',
          'Free cancellation once per month',
        ],
      },
      {
        name: 'Gold',
        key: 'gold',
        minPoints: TIER_THRESHOLDS.gold,
        color: '#FFD700',
        benefits: [
          'Earn 2 points per ₹100 spent',
          'Birthday bonus (200 points)',
          '24/7 priority support',
          'Free cancellation twice per month',
          '5% discount on all bookings',
        ],
      },
      {
        name: 'Platinum',
        key: 'platinum',
        minPoints: TIER_THRESHOLDS.platinum,
        color: '#E5E4E2',
        benefits: [
          'Earn 3 points per ₹100 spent',
          'Birthday bonus (500 points)',
          'VIP dedicated support',
          'Unlimited free cancellations',
          '10% discount on all bookings',
          'Complimentary car upgrades',
          'Early access to new features',
        ],
      },
    ];

    res.status(200).json({
      success: true,
      data: {
        tiers,
        pointValue: POINTS_TO_CURRENCY,
        minRedemption: 100,
        maxBookingDiscount: '20%',
      },
    });
  } catch (error) {
    next(error);
  }
};
