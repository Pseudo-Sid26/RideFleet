import React, { useState, useCallback } from 'react';
import {
  Box,
  Button,
  IconButton,
  Typography,
  CircularProgress,
  Alert,
  ImageList,
  ImageListItem,
  ImageListItemBar,
  Paper,
} from '@mui/material';
import {
  CloudUpload,
  Delete,
  AddPhotoAlternate,
} from '@mui/icons-material';
import { uploadMultipleImages, deleteImage } from '../../services/upload.service';

interface ImageUploadProps {
  images: string[];
  onChange: (images: string[]) => void;
  maxImages?: number;
  disabled?: boolean;
}

const ImageUpload: React.FC<ImageUploadProps> = ({
  images,
  onChange,
  maxImages = 10,
  disabled = false,
}) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFileSelect = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;

      const remainingSlots = maxImages - images.length;
      if (remainingSlots <= 0) {
        setError(`Maximum ${maxImages} images allowed`);
        return;
      }

      const selectedFiles = Array.from(files).slice(0, remainingSlots);
      
      // Validate files
      const invalidFiles = selectedFiles.filter(
        (file) => !file.type.startsWith('image/')
      );
      if (invalidFiles.length > 0) {
        setError('Only image files are allowed');
        return;
      }

      const oversizedFiles = selectedFiles.filter(
        (file) => file.size > 5 * 1024 * 1024
      );
      if (oversizedFiles.length > 0) {
        setError('Each image must be less than 5MB');
        return;
      }

      setError(null);
      setUploading(true);

      try {
        const uploadedImages = await uploadMultipleImages(selectedFiles);
        const newUrls = uploadedImages.map((img) => img.url);
        onChange([...images, ...newUrls]);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to upload images');
      } finally {
        setUploading(false);
      }
    },
    [images, maxImages, onChange]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (!disabled && !uploading) {
        handleFileSelect(e.dataTransfer.files);
      }
    },
    [disabled, uploading, handleFileSelect]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOver(false);
  }, []);

  const handleRemoveImage = useCallback(
    async (index: number) => {
      const imageToRemove = images[index];
      
      try {
        // Try to delete from Cloudinary (ignore errors if URL is not from Cloudinary)
        if (imageToRemove.includes('cloudinary.com')) {
          await deleteImage(imageToRemove);
        }
      } catch (err) {
        // Ignore deletion errors, just remove from list
        console.error('Failed to delete from cloud:', err);
      }

      const newImages = images.filter((_, i) => i !== index);
      onChange(newImages);
    },
    [images, onChange]
  );

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Upload Area */}
      <Paper
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        sx={{
          p: 3,
          mb: 2,
          border: '2px dashed',
          borderColor: dragOver ? 'primary.main' : 'divider',
          backgroundColor: dragOver ? 'action.hover' : 'background.paper',
          textAlign: 'center',
          cursor: disabled || uploading ? 'not-allowed' : 'pointer',
          transition: 'all 0.2s ease',
          '&:hover': {
            borderColor: disabled || uploading ? 'divider' : 'primary.main',
            backgroundColor: disabled || uploading ? 'background.paper' : 'action.hover',
          },
        }}
      >
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => handleFileSelect(e.target.files)}
          disabled={disabled || uploading}
          style={{ display: 'none' }}
          id="image-upload-input"
        />
        <label htmlFor="image-upload-input" style={{ cursor: disabled || uploading ? 'not-allowed' : 'pointer' }}>
          {uploading ? (
            <Box>
              <CircularProgress size={48} sx={{ mb: 2 }} />
              <Typography variant="body1" color="text.secondary">
                Uploading images...
              </Typography>
            </Box>
          ) : (
            <Box>
              <CloudUpload sx={{ fontSize: 48, color: 'primary.main', mb: 1 }} />
              <Typography variant="h6" gutterBottom>
                Drag & Drop Images Here
              </Typography>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                or click to browse
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block">
                Max {maxImages} images, 5MB each • JPG, PNG, WebP
              </Typography>
              <Button
                variant="outlined"
                startIcon={<AddPhotoAlternate />}
                component="span"
                disabled={disabled || uploading}
                sx={{ mt: 2 }}
              >
                Select Images
              </Button>
            </Box>
          )}
        </label>
      </Paper>

      {/* Image Preview Grid */}
      {images.length > 0 && (
        <Box>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
            {images.length} of {maxImages} images uploaded
          </Typography>
          <ImageList cols={4} rowHeight={120} gap={8}>
            {images.map((imageUrl, index) => (
              <ImageListItem key={index}>
                <img
                  src={imageUrl}
                  alt={`Vehicle ${index + 1}`}
                  loading="lazy"
                  style={{
                    height: '100%',
                    width: '100%',
                    objectFit: 'cover',
                    borderRadius: 4,
                  }}
                />
                <ImageListItemBar
                  sx={{ background: 'transparent' }}
                  position="top"
                  actionIcon={
                    <IconButton
                      sx={{
                        color: 'white',
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        '&:hover': { backgroundColor: 'error.main' },
                        m: 0.5,
                      }}
                      size="small"
                      onClick={() => handleRemoveImage(index)}
                      disabled={disabled || uploading}
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  }
                  actionPosition="right"
                />
                {index === 0 && (
                  <ImageListItemBar
                    title="Main Image"
                    sx={{
                      background: 'linear-gradient(to top, rgba(0,0,0,0.7), transparent)',
                    }}
                  />
                )}
              </ImageListItem>
            ))}
          </ImageList>
        </Box>
      )}
    </Box>
  );
};

export default ImageUpload;
