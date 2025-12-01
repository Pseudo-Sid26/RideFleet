import { Router } from 'express';
import {
  getCars,
  getCarById,
  createCar,
  updateCar,
  deleteCar,
  uploadCarImages,
  updateAvailability,
  getCarBookings,
  getOwnerCars
} from '../controllers/car.controller';
import { protect, authorize } from '../middleware/auth.middleware';

const router = Router();

// @route   GET /api/cars
// @desc    Get all cars with filters
// @access  Public
router.get('/', getCars);

// @route   POST /api/cars
// @desc    Create new car
// @access  Private (Owner only)
router.post('/', protect, authorize('owner', 'admin'), createCar);

// @route   PUT /api/cars/:id
// @desc    Update car
// @access  Private (Owner only)
router.put('/:id', protect, authorize('owner', 'admin'), updateCar);

// @route   DELETE /api/cars/:id
// @desc    Delete car
// @access  Private (Owner only)
router.delete('/:id', protect, authorize('owner', 'admin'), deleteCar);

// @route   POST /api/cars/:id/upload-images
// @desc    Upload car images
// @access  Private (Owner only)
router.post('/:id/upload-images', protect, authorize('owner', 'admin'), uploadCarImages);

// @route   PUT /api/cars/:id/availability
// @desc    Update car availability
// @access  Private (Owner only)
router.put('/:id/availability', protect, authorize('owner', 'admin'), updateAvailability);

// @route   GET /api/cars/owner/:ownerId
// @desc    Get all cars by owner
// @access  Private (Owner only)
router.get('/owner/me', protect, authorize('owner', 'admin'), getOwnerCars);
router.get('/owner/:ownerId', protect, authorize('owner', 'admin'), getOwnerCars);

// @route   GET /api/cars/:id/bookings
// @desc    Get car booking history
// @access  Private (Owner only)
router.get('/:id/bookings', protect, authorize('owner', 'admin'), getCarBookings);

// @route   GET /api/cars/:id
// @desc    Get car by ID
// @access  Public
router.get('/:id', getCarById);

export default router;
