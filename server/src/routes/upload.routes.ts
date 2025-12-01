import { Router } from 'express';
import { upload } from '../config/cloudinary';
import {
  uploadSingleImage,
  uploadMultipleImages,
  deleteImageController,
} from '../controllers/upload.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(protect);

// Upload single image
router.post('/single', upload.single('image'), uploadSingleImage);

// Upload multiple images (max 10)
router.post('/multiple', upload.array('images', 10), uploadMultipleImages);

// Delete image
router.delete('/', deleteImageController);

export default router;
