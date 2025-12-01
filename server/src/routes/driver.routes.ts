import { Router } from 'express';
import {
  getOwnerDrivers,
  getDriverById,
  createDriver,
  updateDriver,
  deleteDriver,
  updateDriverStatus,
  assignDriverToBooking,
  removeDriverFromBooking,
  getAvailableDrivers,
  getDriverStats,
  assignCarsToDriver,
} from '../controllers/driver.controller';
import { protect, authorize } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(protect);

// Owner-only routes
router.use(authorize('owner', 'admin'));

// @route   GET /api/drivers
// @desc    Get all drivers for owner
// @access  Private (Owner)
router.get('/', getOwnerDrivers);

// @route   GET /api/drivers/available
// @desc    Get available drivers (for booking assignment)
// @access  Private (Owner)
router.get('/available', getAvailableDrivers);

// @route   GET /api/drivers/:id
// @desc    Get driver details
// @access  Private (Owner)
router.get('/:id', getDriverById);

// @route   POST /api/drivers
// @desc    Create new driver
// @access  Private (Owner)
router.post('/', createDriver);

// @route   PUT /api/drivers/:id
// @desc    Update driver details
// @access  Private (Owner)
router.put('/:id', updateDriver);

// @route   DELETE /api/drivers/:id
// @desc    Delete (deactivate) driver
// @access  Private (Owner)
router.delete('/:id', deleteDriver);

// @route   PUT /api/drivers/:id/status
// @desc    Update driver availability status
// @access  Private (Owner)
router.put('/:id/status', updateDriverStatus);

// @route   GET /api/drivers/:id/stats
// @desc    Get driver statistics
// @access  Private (Owner)
router.get('/:id/stats', getDriverStats);

// @route   PUT /api/drivers/:id/cars
// @desc    Assign cars to driver
// @access  Private (Owner)
router.put('/:id/cars', assignCarsToDriver);

// @route   POST /api/drivers/assign
// @desc    Assign driver to booking
// @access  Private (Owner)
router.post('/assign', assignDriverToBooking);

// @route   DELETE /api/drivers/booking/:bookingId
// @desc    Remove driver from booking
// @access  Private (Owner)
router.delete('/booking/:bookingId', removeDriverFromBooking);

export default router;
