import express from 'express';
import { protect, authorize } from '../middleware/auth.middleware';
import {
  updateLocation,
  updateDriverStatus,
  getTrackingData,
  getRouteHistory,
  subscribeToTracking,
} from '../controllers/tracking.controller';

const router = express.Router();

// All routes are protected
router.use(protect);

// Get tracking data for a booking (passenger or owner)
router.get('/:bookingId', getTrackingData);

// Get route history for a booking
router.get('/:bookingId/history', getRouteHistory);

// Update driver location (owner only)
router.put('/:bookingId/location', authorize('owner'), updateLocation);

// Update driver status (owner only)
router.put('/:bookingId/status', authorize('owner'), updateDriverStatus);

// Subscribe to real-time tracking updates
router.post('/:bookingId/subscribe', subscribeToTracking);

export default router;
