import { Router } from 'express';
import {
  estimatePrice,
  createBooking,
  getBookingById,
  confirmBooking,
  cancelBooking,
  startTrip,
  completeTrip,
  rateBooking,
  getInvoice,
  updateTracking,
  getOwnerBookings,
  rejectBooking,
  modifyBooking,
  getModificationHistory,
  shareTripWithContacts,
  getSharedTripDetails,
  payRemainingAmount,
} from '../controllers/booking.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// All routes are protected
router.use(protect);

// @route   POST /api/bookings/estimate
// @desc    Get price estimate
// @access  Private
router.post('/estimate', estimatePrice);

// @route   GET /api/bookings/owner
// @desc    Get bookings for owner's cars
// @access  Private (Owner)
router.get('/owner', getOwnerBookings);

// @route   POST /api/bookings
// @desc    Create new booking
// @access  Private (Passenger)
router.post('/', createBooking);

// @route   GET /api/bookings/:id
// @desc    Get booking details
// @access  Private
router.get('/:id', getBookingById);

// @route   PUT /api/bookings/:id/confirm
// @desc    Confirm booking (Owner)
// @access  Private (Owner)
router.put('/:id/confirm', confirmBooking);

// @route   PUT /api/bookings/:id/cancel
// @desc    Cancel booking
// @access  Private
router.put('/:id/cancel', cancelBooking);

// @route   PUT /api/bookings/:id/reject
// @desc    Reject booking (Owner)
// @access  Private (Owner)
router.put('/:id/reject', rejectBooking);

// @route   PUT /api/bookings/:id/start-trip
// @desc    Start trip
// @access  Private (Owner)
router.put('/:id/start-trip', startTrip);

// @route   PUT /api/bookings/:id/complete
// @desc    Complete trip
// @access  Private (Owner)
router.put('/:id/complete', completeTrip);

// @route   POST /api/bookings/:id/rate
// @desc    Rate booking
// @access  Private
router.post('/:id/rate', rateBooking);

// @route   GET /api/bookings/:id/invoice
// @desc    Get invoice
// @access  Private
router.get('/:id/invoice', getInvoice);

// @route   PUT /api/bookings/:id/tracking
// @desc    Update live location
// @access  Private (Owner/Driver)
router.put('/:id/tracking', updateTracking);

// @route   PUT /api/bookings/:id/modify
// @desc    Modify booking details (date/time/location)
// @access  Private (Passenger)
router.put('/:id/modify', modifyBooking);

// @route   GET /api/bookings/:id/modifications
// @desc    Get modification history for a booking
// @access  Private
router.get('/:id/modifications', getModificationHistory);

// @route   POST /api/bookings/:id/share
// @desc    Share trip with family/friends
// @access  Private (Passenger)
router.post('/:id/share', shareTripWithContacts);

// @route   POST /api/bookings/:id/pay-remaining
// @desc    Pay remaining amount for booking
// @access  Private (Passenger)
router.post('/:id/pay-remaining', payRemainingAmount);

// @route   GET /api/bookings/track/:shareToken (Public route - moved outside protect)
// This is handled separately in server.ts

export default router;
