import { Router } from 'express';
import {
  initiatePayment,
  verifyPayment,
  processRefund,
  getPaymentHistory,
  webhookHandler
} from '../controllers/payment.controller';
import { protect } from '../middleware/auth.middleware';
import { paymentLimiter } from '../middleware/rateLimiter.middleware';

const router = Router();

// @route   POST /api/payments/initiate
// @desc    Initiate payment
// @access  Private
router.post('/initiate', protect, paymentLimiter, initiatePayment);

// @route   POST /api/payments/verify
// @desc    Verify payment
// @access  Private
router.post('/verify', protect, verifyPayment);

// @route   POST /api/payments/refund
// @desc    Process refund
// @access  Private (Admin)
router.post('/refund', protect, processRefund);

// @route   GET /api/payments/history
// @desc    Get payment history
// @access  Private
router.get('/history', protect, getPaymentHistory);

// @route   POST /api/payments/webhook
// @desc    Payment gateway webhook
// @access  Public
router.post('/webhook', webhookHandler);

export default router;
