import { Router } from 'express';
import {
  getDashboardStats,
  getAllUsers,
  getUserById,
  updateUserStatus,
  getAllCars,
  updateCarApproval,
  deleteCar,
  getAllBookings,
  getBookingById,
  updateBookingStatus,
  getPendingKYC,
  getAllKYC,
  getKYCDetails,
  approveKYC,
  rejectKYC,
  requestKYCResubmission,
  getKYCStats,
} from '../controllers/admin.controller';
import { protect, authorize } from '../middleware/auth.middleware';

const router = Router();

// All admin routes are protected and require admin role
router.use(protect);
router.use(authorize('admin'));

// Dashboard
router.get('/dashboard', getDashboardStats);

// User management
router.get('/users', getAllUsers);
router.get('/users/:id', getUserById);
router.put('/users/:id/status', updateUserStatus);

// Car management
router.get('/cars', getAllCars);
router.put('/cars/:id/approval', updateCarApproval);
router.delete('/cars/:id', deleteCar);

// Booking management
router.get('/bookings', getAllBookings);
router.get('/bookings/:id', getBookingById);
router.put('/bookings/:id/status', updateBookingStatus);

// KYC Management
router.get('/kyc/stats', getKYCStats);
router.get('/kyc/pending', getPendingKYC);
router.get('/kyc', getAllKYC);
router.get('/kyc/:userId', getKYCDetails);
router.post('/kyc/:userId/approve', approveKYC);
router.post('/kyc/:userId/reject', rejectKYC);
router.post('/kyc/:userId/request-resubmission', requestKYCResubmission);

export default router;
