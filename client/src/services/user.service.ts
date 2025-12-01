import api from './api';
import { ApiResponse, User } from '../types';

export interface UpdateProfilePayload {
  profile?: {
    firstName?: string;
    lastName?: string;
    avatar?: string;
    dateOfBirth?: string;
    gender?: string;
    address?: {
      street?: string;
      city?: string;
      state?: string;
      pincode?: string;
    };
  };
  phone?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface UploadDocumentPayload {
  documentType: 'aadhaar' | 'pan' | 'driving-license' | 'passport';
  documentUrl: string;
  documentNumber?: string;
  expiryDate?: string;
}

export interface DocumentUploadResponse {
  documents: Array<{
    type: string;
    url: string;
    number?: string;
    verified: boolean;
    uploadedAt: string;
    expiryDate?: string;
  }>;
  kycStatus: 'pending' | 'verified' | 'rejected';
}

export interface WalletResponse {
  balance: number;
  currency: string;
  transactions: Array<{
    id: string;
    bookingNumber?: string;
    amount: number;
    type: 'credit' | 'debit';
    description: string;
    status: string;
    date: string;
  }>;
}

export interface TopupWalletPayload {
  amount: number;
}

export interface TopupWalletResponse {
  newBalance: number;
  transaction: {
    type: string;
    amount: number;
    description: string;
    reference: string;
    date: string;
  };
}

export interface UserRatingsResponse {
  average: number;
  count: number;
  reviews: Array<{
    rating: number;
    comment?: string;
    date: string;
    bookingId: string;
    reviewerName: string;
  }>;
}

export interface SavedAddress {
  _id: string;
  label: 'home' | 'work' | 'other';
  address: string;
  city: string;
  state: string;
  pincode?: string;
  coordinates: [number, number];
  isDefault?: boolean;
}

export interface AddAddressPayload {
  label: 'home' | 'work' | 'other';
  address: string;
  city: string;
  state: string;
  pincode?: string;
  coordinates?: [number, number];
  isDefault?: boolean;
}

const userService = {
  /**
   * Get current user profile
   */
  async getProfile(): Promise<ApiResponse<User>> {
    const response = await api.get<ApiResponse<User>>('/users/profile');
    return response.data;
  },

  /**
   * Update user profile
   */
  async updateProfile(payload: UpdateProfilePayload): Promise<ApiResponse<User>> {
    const response = await api.put<ApiResponse<User>>('/users/profile', payload);
    return response.data;
  },

  /**
   * Upload KYC document
   */
  async uploadDocument(payload: UploadDocumentPayload): Promise<ApiResponse<DocumentUploadResponse>> {
    const response = await api.post<ApiResponse<DocumentUploadResponse>>('/users/documents', payload);
    return response.data;
  },

  /**
   * Get wallet details and transaction history
   */
  async getWallet(): Promise<ApiResponse<WalletResponse>> {
    const response = await api.get<ApiResponse<WalletResponse>>('/users/wallet');
    return response.data;
  },

  /**
   * Add money to wallet
   */
  async topupWallet(payload: TopupWalletPayload): Promise<ApiResponse<TopupWalletResponse>> {
    const response = await api.post<ApiResponse<TopupWalletResponse>>('/users/wallet/topup', payload);
    return response.data;
  },

  /**
   * Get user ratings and reviews
   */
  async getUserRatings(): Promise<ApiResponse<UserRatingsResponse>> {
    const response = await api.get<ApiResponse<UserRatingsResponse>>('/users/ratings');
    return response.data;
  },

  /**
   * Upload file to Cloudinary (for avatar/documents)
   * This would typically go through your backend
   */
  async uploadFile(file: File, folder: string = 'users'): Promise<ApiResponse<{ url: string }>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);

    const response = await api.post<ApiResponse<{ url: string }>>('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    return response.data;
  },

  /**
   * Change user password
   */
  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<ApiResponse<{ message: string }>> {
    const response = await api.put<ApiResponse<{ message: string }>>('/users/password', payload);
    return response.data;
  },

  /**
   * Get user's saved addresses
   */
  async getSavedAddresses(): Promise<ApiResponse<SavedAddress[]>> {
    const response = await api.get<ApiResponse<SavedAddress[]>>('/users/addresses');
    return response.data;
  },

  /**
   * Add a saved address
   */
  async addSavedAddress(payload: AddAddressPayload): Promise<ApiResponse<SavedAddress>> {
    const response = await api.post<ApiResponse<SavedAddress>>('/users/addresses', payload);
    return response.data;
  },

  /**
   * Update a saved address
   */
  async updateSavedAddress(addressId: string, payload: Partial<AddAddressPayload>): Promise<ApiResponse<SavedAddress>> {
    const response = await api.put<ApiResponse<SavedAddress>>(`/users/addresses/${addressId}`, payload);
    return response.data;
  },

  /**
   * Delete a saved address
   */
  async deleteSavedAddress(addressId: string): Promise<ApiResponse<{ message: string }>> {
    const response = await api.delete<ApiResponse<{ message: string }>>(`/users/addresses/${addressId}`);
    return response.data;
  },
};

export default userService;
