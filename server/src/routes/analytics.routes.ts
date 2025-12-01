import express from 'express';
import {
  getOverviewStats,
  getRevenueTrends,
  getBookingAnalytics,
  getUserAnalytics,
  getCarAnalytics,
  getOwnerAnalytics,
  getOwnerEarningsBreakdown,
  getOwnerTopPerformers,
} from '../controllers/analytics.controller';
import { protect } from '../middleware/auth.middleware';

const router = express.Router();

// Admin analytics routes
router.get('/overview', protect, getOverviewStats);
router.get('/revenue', protect, getRevenueTrends);
router.get('/bookings', protect, getBookingAnalytics);
router.get('/users', protect, getUserAnalytics);
router.get('/cars', protect, getCarAnalytics);

// Owner analytics routes
router.get('/owner/:ownerId', protect, getOwnerAnalytics);
router.get('/owner/:ownerId/earnings', protect, getOwnerEarningsBreakdown);
router.get('/owner/:ownerId/top-performers', protect, getOwnerTopPerformers);

export default router;
