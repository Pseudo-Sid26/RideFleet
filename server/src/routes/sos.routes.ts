import { Router } from 'express';
import { protect } from '../middleware/auth.middleware';
import {
  triggerSOS,
  getSOSStatus,
  resolveSOS,
  getActiveSOSAlerts,
  getSOSHistory,
  updateSOSStatus,
} from '../controllers/sos.controller';

const router = Router();

// All routes require authentication
router.use(protect);

// Passenger routes
router.post('/', triggerSOS);
router.get('/:bookingId/status', getSOSStatus);

// Admin/Owner routes
router.put('/:id/resolve', resolveSOS);

// Admin only routes
router.get('/active', getActiveSOSAlerts);
router.get('/history', getSOSHistory);
router.put('/:id/status', updateSOSStatus);

export default router;
