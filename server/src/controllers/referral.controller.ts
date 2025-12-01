import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.model';
import Referral from '../models/Referral.model';
import Booking from '../models/Booking.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';
import crypto from 'crypto';

// Generate unique referral code
const generateReferralCode = (userId: string): string => {
  const hash = crypto.createHash('sha256').update(userId + Date.now().toString()).digest('hex');
  return `RF${hash.substring(0, 6).toUpperCase()}`;
};

// Get or create user's referral code
export const getReferralCode = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    let user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Generate referral code if not exists
    if (!user.referral?.code) {
      const referralCode = generateReferralCode(user._id.toString());
      user.referral = {
        ...user.referral,
        code: referralCode,
        totalReferrals: user.referral?.totalReferrals || 0,
        totalEarnings: user.referral?.totalEarnings || 0,
      };
      await user.save();
    }

    res.status(200).json({
      success: true,
      data: {
        referralCode: user.referral.code,
        totalReferrals: user.referral.totalReferrals || 0,
        totalEarnings: user.referral.totalEarnings || 0,
        referralLink: `${process.env.CLIENT_URL}/register?ref=${user.referral.code}`,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get referral stats
export const getReferralStats = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Get all referrals
    const referrals = await Referral.find({ referrerId: req.user.id })
      .populate('referredId', 'profile.firstName profile.lastName email createdAt')
      .sort({ createdAt: -1 });

    // Calculate stats
    const pending = referrals.filter((r) => r.status === 'pending').length;
    const completed = referrals.filter((r) => r.status === 'completed').length;
    const totalEarned = referrals
      .filter((r) => r.reward.referrerCredited)
      .reduce((sum, r) => sum + r.reward.referrerAmount, 0);

    res.status(200).json({
      success: true,
      data: {
        referralCode: user.referral?.code,
        stats: {
          totalReferrals: referrals.length,
          pending,
          completed,
          totalEarned,
          walletBalance: user.wallet?.balance || 0,
        },
        referrals: referrals.map((r) => ({
          _id: r._id,
          referredUser: r.referredId,
          status: r.status,
          reward: r.reward.referrerAmount,
          credited: r.reward.referrerCredited,
          date: r.createdAt,
          completedAt: r.completedAt,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

// Apply referral code (during registration)
export const applyReferralCode = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { referralCode } = req.body;
    if (!referralCode) {
      throw new AppError('Referral code is required', 400);
    }

    const currentUser = await User.findById(req.user.id);
    if (!currentUser) {
      throw new AppError('User not found', 404);
    }

    // Check if user already has a referrer
    if (currentUser.referral?.referredBy) {
      throw new AppError('You have already used a referral code', 400);
    }

    // Find referrer
    const referrer = await User.findOne({ 'referral.code': referralCode.toUpperCase() });
    if (!referrer) {
      throw new AppError('Invalid referral code', 400);
    }

    // Cannot refer yourself
    if (referrer._id.toString() === currentUser._id.toString()) {
      throw new AppError('You cannot use your own referral code', 400);
    }

    // SECURITY: Check if referrer account is active and verified
    if (!referrer.isActive) {
      throw new AppError('This referral code is no longer valid', 400);
    }

    // SECURITY: Cannot apply referral if user has already made bookings (not a new user)
    const userBookingsCount = await Booking.countDocuments({ passengerId: currentUser._id });
    if (userBookingsCount > 0) {
      throw new AppError('Referral codes can only be used by new users before their first booking', 400);
    }

    // SECURITY: Rate limit - user can only apply referral within 24 hours of registration
    const registrationTime = currentUser.createdAt?.getTime() || 0;
    const twentyFourHours = 24 * 60 * 60 * 1000;
    if (Date.now() - registrationTime > twentyFourHours) {
      throw new AppError('Referral code must be applied within 24 hours of registration', 400);
    }

    // Check if referral already exists
    const existingReferral = await Referral.findOne({
      referrerId: referrer._id,
      referredId: currentUser._id,
    });
    if (existingReferral) {
      throw new AppError('Referral already exists', 400);
    }

    // Create referral record
    const referral = new Referral({
      referrerId: referrer._id,
      referredId: currentUser._id,
      referralCode: referralCode.toUpperCase(),
      status: 'pending',
    });
    await referral.save();

    // Update current user with referrer info
    currentUser.referral = {
      ...currentUser.referral,
      code: currentUser.referral?.code || generateReferralCode(currentUser._id.toString()),
      referredBy: new mongoose.Types.ObjectId(referrer._id.toString()),
      totalReferrals: currentUser.referral?.totalReferrals || 0,
      totalEarnings: currentUser.referral?.totalEarnings || 0,
    };
    await currentUser.save();

    // Credit welcome bonus to new user immediately
    currentUser.wallet = currentUser.wallet || { balance: 0, transactions: [] };
    currentUser.wallet.balance += referral.reward.referredAmount;
    currentUser.wallet.transactions.push({
      amount: referral.reward.referredAmount,
      type: 'credit',
      description: `Welcome bonus - Referred by ${referrer.profile.firstName}`,
      date: new Date(),
    });
    await currentUser.save();

    // Update referral reward status
    referral.reward.referredCredited = true;
    await referral.save();

    res.status(200).json({
      success: true,
      message: `Referral code applied! ₹${referral.reward.referredAmount} credited to your wallet.`,
      data: {
        welcomeBonus: referral.reward.referredAmount,
        walletBalance: currentUser.wallet.balance,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Complete referral (called after first booking is completed)
export const completeReferral = async (
  userId: string
): Promise<void> => {
  try {
    // Find pending referral for this user
    const referral = await Referral.findOne({
      referredId: userId,
      status: 'pending',
    });

    if (!referral) return;

    // Get referrer
    const referrer = await User.findById(referral.referrerId);
    if (!referrer) return;

    // Credit reward to referrer
    referrer.wallet = referrer.wallet || { balance: 0, transactions: [] };
    referrer.wallet.balance += referral.reward.referrerAmount;
    referrer.wallet.transactions.push({
      amount: referral.reward.referrerAmount,
      type: 'credit',
      description: 'Referral reward - Your friend completed their first booking',
      date: new Date(),
    });
    referrer.referral = referrer.referral || { code: '', totalReferrals: 0, totalEarnings: 0 };
    referrer.referral.totalReferrals = (referrer.referral.totalReferrals || 0) + 1;
    referrer.referral.totalEarnings = (referrer.referral.totalEarnings || 0) + referral.reward.referrerAmount;
    await referrer.save();

    // Update referral status
    referral.status = 'completed';
    referral.completedAt = new Date();
    referral.reward.referrerCredited = true;
    referral.reward.creditedAt = new Date();
    await referral.save();

    // TODO: Send notification to referrer
  } catch (error) {
    console.error('Error completing referral:', error);
  }
};

// Validate referral code (public endpoint for registration page)
export const validateReferralCode = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { code } = req.params;
    
    if (!code) {
      throw new AppError('Referral code is required', 400);
    }

    const referrer = await User.findOne({ 'referral.code': code.toUpperCase() });
    
    if (!referrer) {
      res.status(200).json({
        success: true,
        valid: false,
        message: 'Invalid referral code',
      });
      return;
    }

    res.status(200).json({
      success: true,
      valid: true,
      data: {
        referrerName: referrer.profile.firstName,
        welcomeBonus: 50, // ₹50 for new user
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get wallet balance and transactions
export const getWallet = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const transactions = user.wallet?.transactions || [];
    
    // Sort by date descending
    transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    res.status(200).json({
      success: true,
      data: {
        balance: user.wallet?.balance || 0,
        transactions: transactions.slice(0, 20), // Last 20 transactions
      },
    });
  } catch (error) {
    next(error);
  }
};

// Use wallet balance for booking
export const useWalletBalance = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const { amount, bookingId } = req.body;
    
    if (!amount || amount <= 0) {
      throw new AppError('Valid amount is required', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    if ((user.wallet?.balance || 0) < amount) {
      throw new AppError('Insufficient wallet balance', 400);
    }

    // Deduct from wallet
    user.wallet = user.wallet || { balance: 0, transactions: [] };
    user.wallet.balance -= amount;
    user.wallet.transactions.push({
      amount,
      type: 'debit',
      description: bookingId ? `Used for booking ${bookingId}` : 'Wallet payment',
      date: new Date(),
    });
    await user.save();

    res.status(200).json({
      success: true,
      message: `₹${amount} deducted from wallet`,
      data: {
        amountUsed: amount,
        newBalance: user.wallet.balance,
      },
    });
  } catch (error) {
    next(error);
  }
};
