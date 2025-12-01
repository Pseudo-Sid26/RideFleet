import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.middleware';
import {
  exportBookingsCSV,
  exportBookingsExcel,
  exportPaymentsCSV,
  exportEarningsReport,
  exportUsersReport,
  exportCarsReport,
} from '../controllers/export.controller';

const router = Router();

// All routes require authentication
router.use(protect);

// User/Owner routes - export their own bookings/payments
// GET /api/export/bookings/csv?startDate=&endDate=&status=
router.get('/bookings/csv', exportBookingsCSV);

// GET /api/export/bookings/excel?startDate=&endDate=&status=
router.get('/bookings/excel', exportBookingsExcel);

// GET /api/export/payments/csv?startDate=&endDate=&paymentStatus=
router.get('/payments/csv', exportPaymentsCSV);

// GET /api/export/earnings?startDate=&endDate=&format=csv|excel (for owners)
router.get('/earnings', exportEarningsReport);

// Admin only routes
// GET /api/export/users?role=&isActive=&format=csv|excel
router.get('/users', authorize('admin'), exportUsersReport);

// GET /api/export/cars?status=&format=csv|excel
router.get('/cars', authorize('admin'), exportCarsReport);

export default router;
