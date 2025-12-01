import { Router } from 'express';
import {
  getLoyaltyStatus,
  getLoyaltyHistory,
  redeemPoints,
  applyPointsToBooking,
  getTierInfo,
} from '../controllers/loyalty.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// @route   GET /api/loyalty/tiers
// @desc    Get all tier information
// @access  Public
router.get('/tiers', getTierInfo);

// @route   GET /api/loyalty
// @desc    Get user's loyalty status
// @access  Private
router.get('/', protect, getLoyaltyStatus);

// @route   GET /api/loyalty/history
// @desc    Get full loyalty history
// @access  Private
router.get('/history', protect, getLoyaltyHistory);

// @route   POST /api/loyalty/redeem
// @desc    Redeem points for wallet balance
// @access  Private
router.post('/redeem', protect, redeemPoints);

// @route   POST /api/loyalty/apply-to-booking
// @desc    Apply points discount to booking
// @access  Private
router.post('/apply-to-booking', protect, applyPointsToBooking);

export default router;
