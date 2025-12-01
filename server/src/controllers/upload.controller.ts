import { Request, Response } from 'express';
import { deleteImage, extractPublicId } from '../config/cloudinary';
import { AuthRequest } from '../middleware/auth.middleware';

// Upload single image
export const uploadSingleImage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        message: 'No image file provided',
      });
      return;
    }

    const file = req.file as Express.Multer.File & { path?: string };
    
    res.status(200).json({
      success: true,
      message: 'Image uploaded successfully',
      data: {
        url: file.path,
        filename: file.filename,
      },
    });
  } catch (error: any) {
    console.error('Upload single image error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload image',
    });
  }
};

// Upload multiple images
export const uploadMultipleImages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
      res.status(400).json({
        success: false,
        message: 'No image files provided',
      });
      return;
    }

    const files = req.files as (Express.Multer.File & { path?: string })[];
    const uploadedImages = files.map(file => ({
      url: file.path,
      filename: file.filename,
    }));

    res.status(200).json({
      success: true,
      message: `${uploadedImages.length} image(s) uploaded successfully`,
      data: uploadedImages,
    });
  } catch (error: any) {
    console.error('Upload multiple images error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload images',
    });
  }
};

// Delete image
export const deleteImageController = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { url } = req.body;

    if (!url) {
      res.status(400).json({
        success: false,
        message: 'Image URL is required',
      });
      return;
    }

    const publicId = extractPublicId(url);
    if (!publicId) {
      res.status(400).json({
        success: false,
        message: 'Invalid image URL',
      });
      return;
    }

    const deleted = await deleteImage(publicId);
    if (!deleted) {
      res.status(500).json({
        success: false,
        message: 'Failed to delete image from cloud storage',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Image deleted successfully',
    });
  } catch (error: any) {
    console.error('Delete image error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete image',
    });
  }
};
