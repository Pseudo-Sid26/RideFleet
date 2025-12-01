import express from 'express';
import {
  createCoupon,
  getAllCoupons,
  getAvailableCoupons,
  validateCoupon,
  applyCoupon,
  removeCoupon,
  updateCoupon,
  deleteCoupon,
  toggleCouponStatus,
} from '../controllers/coupon.controller';
import { protect } from '../middleware/auth.middleware';

const router = express.Router();

// Public/User routes
router.get('/available', protect, getAvailableCoupons);
router.post('/validate', protect, validateCoupon);
router.post('/apply', protect, applyCoupon);
router.delete('/remove/:bookingId', protect, removeCoupon);

// Admin routes
router.post('/', protect, createCoupon);
router.get('/', protect, getAllCoupons);
router.put('/:id', protect, updateCoupon);
router.delete('/:id', protect, deleteCoupon);
router.patch('/:id/toggle', protect, toggleCouponStatus);

export default router;
