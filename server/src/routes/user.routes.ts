import { Router } from 'express';
import {
  getProfile,
  updateProfile,
  uploadDocument,
  getWallet,
  topupWallet,
  getUserBookings,
  getUserRatings,
  changePassword,
  getFavorites,
  addToFavorites,
  removeFromFavorites,
  checkFavorite,
  getSavedAddresses,
  addSavedAddress,
  updateSavedAddress,
  deleteSavedAddress,
  getProfileCompletion,
} from '../controllers/user.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// All routes are protected
router.use(protect);

// @route   GET /api/users/profile
// @desc    Get user profile
// @access  Private
router.get('/profile', getProfile);

// @route   GET /api/users/profile-completion
// @desc    Get profile completion status
// @access  Private
router.get('/profile-completion', getProfileCompletion);

// @route   PUT /api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', updateProfile);

// @route   POST /api/users/upload-document
// @desc    Upload KYC document
// @access  Private
router.post('/upload-document', uploadDocument);

// @route   GET /api/users/wallet
// @desc    Get wallet details
// @access  Private
router.get('/wallet', getWallet);

// @route   POST /api/users/wallet/topup
// @desc    Add money to wallet
// @access  Private
router.post('/wallet/topup', topupWallet);

// @route   GET /api/users/bookings
// @desc    Get user's bookings
// @access  Private
router.get('/bookings', getUserBookings);

// @route   GET /api/users/ratings
// @desc    Get user ratings
// @access  Private
router.get('/ratings', getUserRatings);

// @route   PUT /api/users/password
// @desc    Change password
// @access  Private
router.put('/password', changePassword);

// @route   GET /api/users/favorites
// @desc    Get user's favorite cars
// @access  Private
router.get('/favorites', getFavorites);

// @route   POST /api/users/favorites/:carId
// @desc    Add car to favorites
// @access  Private
router.post('/favorites/:carId', addToFavorites);

// @route   DELETE /api/users/favorites/:carId
// @desc    Remove car from favorites
// @access  Private
router.delete('/favorites/:carId', removeFromFavorites);

// @route   GET /api/users/favorites/:carId/check
// @desc    Check if car is in favorites
// @access  Private
router.get('/favorites/:carId/check', checkFavorite);

// @route   GET /api/users/addresses
// @desc    Get user's saved addresses
// @access  Private
router.get('/addresses', getSavedAddresses);

// @route   POST /api/users/addresses
// @desc    Add a saved address
// @access  Private
router.post('/addresses', addSavedAddress);

// @route   PUT /api/users/addresses/:addressId
// @desc    Update a saved address
// @access  Private
router.put('/addresses/:addressId', updateSavedAddress);

// @route   DELETE /api/users/addresses/:addressId
// @desc    Delete a saved address
// @access  Private
router.delete('/addresses/:addressId', deleteSavedAddress);

export default router;
