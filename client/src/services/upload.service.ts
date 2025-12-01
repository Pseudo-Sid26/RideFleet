import api from './api';

export interface UploadedImage {
  url: string;
  filename: string;
}

export interface UploadResponse {
  success: boolean;
  message: string;
  data: UploadedImage | UploadedImage[];
}

// Upload single image
export const uploadSingleImage = async (file: File): Promise<UploadedImage> => {
  const formData = new FormData();
  formData.append('image', file);

  const response = await api.post<UploadResponse>('/upload/single', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data.data as UploadedImage;
};

// Upload multiple images
export const uploadMultipleImages = async (files: File[]): Promise<UploadedImage[]> => {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append('images', file);
  });

  const response = await api.post<UploadResponse>('/upload/multiple', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data.data as UploadedImage[];
};

// Delete image
export const deleteImage = async (url: string): Promise<void> => {
  await api.delete('/upload', {
    data: { url },
  });
};

const uploadService = {
  uploadSingleImage,
  uploadMultipleImages,
  deleteImage,
};

export default uploadService;
