import { Request, Response, NextFunction } from 'express';
import User from '../models/User.model';
import Referral from '../models/Referral.model';
import jwt, { Secret, SignOptions } from 'jsonwebtoken';
import { AppError } from '../middleware/error.middleware';
import { logger } from '../utils/logger';
import crypto from 'crypto';

// Generate unique referral code
const generateReferralCode = (userId: string): string => {
  const hash = crypto.createHash('sha256').update(userId + Date.now().toString()).digest('hex');
  return `RF${hash.substring(0, 6).toUpperCase()}`;
};

// Generate JWT Token
const generateToken = (id: string, email: string, role: string): string => {
  const secret: Secret = process.env.JWT_SECRET || 'default-secret';
  const options: SignOptions = {
    expiresIn: (process.env.JWT_EXPIRE || '15m') as SignOptions['expiresIn'],
  };
  // @ts-ignore - jsonwebtoken type definitions have compatibility issues
  return jwt.sign({ id, email, role }, secret, options);
};

// Generate Refresh Token
const generateRefreshToken = (id: string): string => {
  const secret: Secret = process.env.JWT_REFRESH_SECRET || 'default-refresh-secret';
  const options: SignOptions = {
    expiresIn: (process.env.JWT_REFRESH_EXPIRE || '7d') as SignOptions['expiresIn'],
  };
  // @ts-ignore - jsonwebtoken type definitions have compatibility issues
  return jwt.sign({ id }, secret, options);
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, phone, password, role, firstName, lastName, referralCode } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({ $or: [{ email }, { phone }] });
    if (existingUser) {
      return next(new AppError('User already exists with this email or phone', 400));
    }

    // Handle referral code
    let referrer = null;
    if (referralCode) {
      referrer = await User.findOne({ 'referral.code': referralCode.toUpperCase() });
    }

    // Create user
    const user = await User.create({
      email,
      phone,
      password,
      role: role || 'passenger',
      profile: {
        firstName,
        lastName
      },
      referral: {
        code: '', // Will be generated after save
        referredBy: referrer?._id,
        totalReferrals: 0,
        totalEarnings: 0,
      },
      wallet: {
        balance: 0,
        transactions: [],
      },
    });

    // Generate referral code for new user
    user.referral.code = generateReferralCode(user._id.toString());
    
    // If referred by someone, credit welcome bonus
    if (referrer) {
      user.wallet.balance = 50; // ₹50 welcome bonus
      user.wallet.transactions.push({
        amount: 50,
        type: 'credit',
        description: `Welcome bonus - Referred by ${referrer.profile.firstName}`,
        date: new Date(),
      });

      // Create referral record
      await Referral.create({
        referrerId: referrer._id,
        referredId: user._id,
        referralCode: referralCode.toUpperCase(),
        status: 'pending',
        reward: {
          referrerAmount: 100,
          referredAmount: 50,
          referrerCredited: false,
          referredCredited: true,
        },
      });
    }

    // Generate tokens
    const token = generateToken(String(user._id), user.email, user.role);
    const refreshToken = generateRefreshToken(String(user._id));

    // Save refresh token and updated user
    user.refreshToken = refreshToken;
    await user.save();

    logger.info(`New user registered: ${user.email}${referrer ? ` (referred by ${referrer.email})` : ''}`);

    res.status(201).json({
      success: true,
      message: referrer 
        ? 'User registered successfully! ₹50 welcome bonus credited to your wallet.'
        : 'User registered successfully',
      data: {
        user: {
          id: user._id,
          email: user.email,
          phone: user.phone,
          role: user.role,
          profile: user.profile,
          wallet: {
            balance: user.wallet.balance,
          },
        },
        token,
        refreshToken
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password } = req.body;

    // Check if email and password provided
    if (!email || !password) {
      return next(new AppError('Please provide email and password', 400));
    }

    // Find user and include password
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return next(new AppError('Invalid credentials', 401));
    }

    // Check if password matches
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new AppError('Invalid credentials', 401));
    }

    // Check if user is active
    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated', 403));
    }

    // Generate tokens
    const token = generateToken(String(user._id), user.email, user.role);
    const refreshToken = generateRefreshToken(String(user._id));

    // Save refresh token
    user.refreshToken = refreshToken;
    await user.save();

    logger.info(`User logged in: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id,
          email: user.email,
          phone: user.phone,
          role: user.role,
          profile: user.profile
        },
        token,
        refreshToken
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
export const logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // Get token from header to identify user
    let token: string | undefined;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret') as { id: string };
        // Clear refresh token from database
        await User.findByIdAndUpdate(decoded.id, { refreshToken: undefined });
        logger.info(`User logged out: ${decoded.id}`);
      } catch (err) {
        // Token invalid or expired, still return success
        logger.warn('Logout with invalid/expired token');
      }
    }

    // Clear cookie if used
    res.clearCookie('token');

    res.status(200).json({
      success: true,
      message: 'Logout successful'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Refresh access token
// @route   POST /api/auth/refresh-token
// @access  Public
export const refreshToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return next(new AppError('Refresh token required', 400));
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET as string) as { id: string };

    // Find user
    const user = await User.findById(decoded.id);
    if (!user || user.refreshToken !== refreshToken) {
      return next(new AppError('Invalid refresh token', 401));
    }

    // Generate new access token
    const newToken = generateToken(String(user._id), user.email, user.role);

    res.status(200).json({
      success: true,
      data: {
        token: newToken
      }
    });
  } catch (error) {
    next(new AppError('Invalid refresh token', 401));
  }
};

// @desc    Send password reset email
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return next(new AppError('Please provide an email address', 400));
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      // Don't reveal if user exists or not for security
      res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a password reset link has been sent.'
      });
      return;
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Set reset token and expiry (1 hour)
    user.passwordResetToken = hashedToken;
    user.passwordResetExpire = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    // Create reset URL
    const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;

    logger.info(`Password reset requested for: ${email}`);

    // Note: In production, send email with resetUrl
    // For now, log it for development
    console.log('Password reset URL:', resetUrl);

    res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password
// @route   POST /api/auth/reset-password
// @access  Public
export const resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return next(new AppError('Token and new password are required', 400));
    }

    // Validate password strength
    if (password.length < 8) {
      return next(new AppError('Password must be at least 8 characters', 400));
    }

    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(password)) {
      return next(new AppError('Password must contain at least one uppercase letter, one lowercase letter, and one number', 400));
    }

    // Hash the token and find user
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpire: { $gt: new Date() }
    });

    if (!user) {
      return next(new AppError('Invalid or expired reset token', 400));
    }

    // Update password and clear reset fields
    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpire = undefined;
    user.refreshToken = undefined; // Invalidate all sessions
    await user.save();

    logger.info(`Password reset successful for: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Password reset successful. Please login with your new password.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify email address
// @route   POST /api/auth/verify-email
// @access  Public
export const verifyEmail = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // TODO: Implement email verification logic
    res.status(200).json({
      success: true,
      message: 'Email verified (To be implemented)'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Send OTP to phone
// @route   POST /api/auth/verify-phone
// @access  Private
export const verifyPhone = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // TODO: Implement phone verification logic (send OTP)
    res.status(200).json({
      success: true,
      message: 'OTP sent (To be implemented)'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify OTP
// @route   POST /api/auth/verify-otp
// @access  Private
export const verifyOTP = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // TODO: Implement OTP verification logic
    res.status(200).json({
      success: true,
      message: 'OTP verified (To be implemented)'
    });
  } catch (error) {
    next(error);
  }
};
