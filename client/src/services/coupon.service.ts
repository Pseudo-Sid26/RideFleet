import api from './api';

export interface Coupon {
  _id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minBookingAmount: number;
  maxDiscount?: number;
  usageLimit: number;
  usedCount: number;
  usagePerUser: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  applicableTo?: {
    carTypes?: string[];
    tripTypes?: string[];
    cities?: string[];
  };
  createdBy?: {
    _id: string;
    email: string;
    profile?: {
      firstName?: string;
      lastName?: string;
    };
  };
  createdAt: string;
  updatedAt: string;
}

export interface CouponValidation {
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxDiscount?: number;
  minBookingAmount: number;
  calculatedDiscount: number;
  finalAmount: number | null;
}

export interface AppliedCoupon {
  coupon: {
    code: string;
    discountAmount: number;
  };
  booking: {
    originalAmount: number;
    discountAmount: number;
    finalAmount: number;
    advanceAmount: number;
    remainingAmount: number;
  };
}

export interface CreateCouponData {
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minBookingAmount?: number;
  maxDiscount?: number;
  usageLimit?: number;
  usagePerUser?: number;
  validFrom: string;
  validUntil: string;
  applicableTo?: {
    carTypes?: string[];
    tripTypes?: string[];
    cities?: string[];
  };
}

const couponService = {
  // Get available coupons for the user
  getAvailableCoupons: async (): Promise<Coupon[]> => {
    const response = await api.get('/coupons/available');
    return response.data.data;
  },

  // Validate a coupon code
  validateCoupon: async (
    code: string,
    bookingAmount?: number,
    carType?: string,
    tripType?: string,
    city?: string
  ): Promise<CouponValidation> => {
    const response = await api.post('/coupons/validate', {
      code,
      bookingAmount,
      carType,
      tripType,
      city,
    });
    return response.data.data;
  },

  // Apply coupon to a booking
  applyCoupon: async (code: string, bookingId: string): Promise<AppliedCoupon> => {
    const response = await api.post('/coupons/apply', { code, bookingId });
    return response.data.data;
  },

  // Remove coupon from a booking
  removeCoupon: async (bookingId: string): Promise<void> => {
    await api.delete(`/coupons/remove/${bookingId}`);
  },

  // Admin: Get all coupons
  getAllCoupons: async (
    status?: 'active' | 'expired' | 'inactive',
    page: number = 1,
    limit: number = 20
  ): Promise<{ coupons: Coupon[]; pagination: { total: number; page: number; pages: number } }> => {
    const response = await api.get('/coupons', {
      params: { status, page, limit },
    });
    return {
      coupons: response.data.data,
      pagination: response.data.pagination,
    };
  },

  // Admin: Create a new coupon
  createCoupon: async (data: CreateCouponData): Promise<Coupon> => {
    const response = await api.post('/coupons', data);
    return response.data.data;
  },

  // Admin: Update a coupon
  updateCoupon: async (id: string, data: Partial<CreateCouponData>): Promise<Coupon> => {
    const response = await api.put(`/coupons/${id}`, data);
    return response.data.data;
  },

  // Admin: Delete a coupon
  deleteCoupon: async (id: string): Promise<void> => {
    await api.delete(`/coupons/${id}`);
  },

  // Admin: Toggle coupon status
  toggleCouponStatus: async (id: string): Promise<Coupon> => {
    const response = await api.patch(`/coupons/${id}/toggle`);
    return response.data.data;
  },
};

export default couponService;
