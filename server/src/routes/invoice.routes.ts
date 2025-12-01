import { Router } from 'express';
import { downloadInvoice, getInvoiceDetails } from '../controllers/invoice.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(protect);

// Download invoice PDF
router.get('/:bookingId', downloadInvoice);

// Get invoice details (JSON)
router.get('/:bookingId/details', getInvoiceDetails);

export default router;
