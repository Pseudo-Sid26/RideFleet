import { Router } from 'express';
import {
  getReferralCode,
  getReferralStats,
  applyReferralCode,
  validateReferralCode,
  getWallet,
  useWalletBalance,
} from '../controllers/referral.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// Public route - validate referral code
router.get('/validate/:code', validateReferralCode);

// Protected routes
router.use(protect);

// @route   GET /api/referrals/code
// @desc    Get or create user's referral code
// @access  Private
router.get('/code', getReferralCode);

// @route   GET /api/referrals/stats
// @desc    Get referral statistics
// @access  Private
router.get('/stats', getReferralStats);

// @route   POST /api/referrals/apply
// @desc    Apply a referral code
// @access  Private
router.post('/apply', applyReferralCode);

// @route   GET /api/referrals/wallet
// @desc    Get wallet balance and transactions
// @access  Private
router.get('/wallet', getWallet);

// @route   POST /api/referrals/wallet/use
// @desc    Use wallet balance for booking
// @access  Private
router.post('/wallet/use', useWalletBalance);

export default router;
