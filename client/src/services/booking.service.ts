import api from './api';
import { ApiResponse, Booking, PaginatedResponse } from '../types';

export interface BookingEstimatePayload {
  carId: string;
  tripType: Booking['tripDetails']['type'];
  pickupLocation: Booking['tripDetails']['pickupLocation'];
  dropLocation: Booking['tripDetails']['dropLocation'];
  pickupDateTime: string;
  returnDateTime?: string;
  passengers: number;
  estimatedDistance?: number;
  estimatedDuration?: number;
}

export interface CreateBookingPayload extends BookingEstimatePayload {
  paymentMethod: string;
  contactPerson: Booking['passengers']['contactPerson'];
  notes?: string;
}

export interface RateBookingPayload {
  rating: number;
  comment?: string;
}

export interface TrackingPayload {
  coordinates: [number, number];
  speed?: number;
  heading?: number;
}

export interface PassengerBookingsResponse extends ApiResponse<Booking[]> {
  pagination: PaginatedResponse<Booking>['pagination'];
  stats: {
    total: number;
    upcoming: number;
    completed: number;
    cancelled: number;
  };
}

const bookingService = {
  async getEstimate(payload: BookingEstimatePayload) {
    const response = await api.post<ApiResponse<{ estimatedAmount: number; breakdown: any }>>(
      '/bookings/estimate',
      payload
    );
    return response.data;
  },

  async createBooking(payload: CreateBookingPayload) {
    const response = await api.post<ApiResponse<Booking>>('/bookings', payload);
    return response.data;
  },

  async getBookingById(id: string) {
    const response = await api.get<ApiResponse<Booking>>(`/bookings/${id}`);
    return response.data;
  },

  async confirmBooking(id: string) {
    const response = await api.put<ApiResponse<Booking>>(`/bookings/${id}/confirm`);
    return response.data;
  },

  async cancelBooking(id: string, reason?: string) {
    const response = await api.put<ApiResponse<Booking>>(`/bookings/${id}/cancel`, { reason });
    return response.data;
  },

  async startTrip(id: string, odometer?: number) {
    const response = await api.put<ApiResponse<Booking>>(`/bookings/${id}/start-trip`, {
      odometer,
    });
    return response.data;
  },

  async completeTrip(id: string, payload?: { endOdometer?: number; notes?: string }) {
    const response = await api.put<ApiResponse<Booking>>(`/bookings/${id}/complete`, payload);
    return response.data;
  },

  async rateBooking(id: string, payload: RateBookingPayload) {
    const response = await api.post<ApiResponse<Booking>>(`/bookings/${id}/rate`, payload);
    return response.data;
  },

  async getInvoice(id: string) {
    const response = await api.get(`/bookings/${id}/invoice`, { responseType: 'blob' });
    return response.data as Blob;
  },

  async updateTracking(id: string, payload: TrackingPayload) {
    const response = await api.put<ApiResponse<Booking>>(`/bookings/${id}/tracking`, payload);
    return response.data;
  },

  async getPassengerBookings(params?: { page?: number; limit?: number; status?: string }) {
    const response = await api.get<PassengerBookingsResponse>('/users/bookings', { params });
    return response.data;
  },

  async getOwnerBookings(params?: { page?: number; limit?: number; status?: string }) {
    const response = await api.get<PassengerBookingsResponse>('/bookings/owner', { params });
    return response.data;
  },

  async acceptBooking(id: string) {
    const response = await api.put<ApiResponse<Booking>>(`/bookings/${id}/confirm`);
    return response.data;
  },

  async rejectBooking(id: string, reason?: string) {
    const response = await api.put<ApiResponse<Booking>>(`/bookings/${id}/reject`, { reason });
    return response.data;
  },

  // Modify booking (date/time/location changes)
  async modifyBooking(
    id: string,
    payload: {
      pickupLocation?: Partial<Booking['tripDetails']['pickupLocation']>;
      dropLocation?: Partial<Booking['tripDetails']['dropLocation']>;
      pickupDateTime?: string;
      returnDateTime?: string;
      passengers?: number;
      notes?: string;
    }
  ) {
    const response = await api.put<
      ApiResponse<Booking> & { modifications: string[] }
    >(`/bookings/${id}/modify`, payload);
    return response.data;
  },

  // Get modification history
  async getModificationHistory(id: string) {
    const response = await api.get<
      ApiResponse<{
        bookingNumber: string;
        modificationHistory: Array<{
          modifiedAt: string;
          modifiedBy: {
            _id: string;
            email: string;
            profile?: { firstName?: string; lastName?: string };
          };
          changes: string[];
        }>;
        timeline: Array<{
          status: string;
          timestamp: string;
          note?: string;
        }>;
      }>
    >(`/bookings/${id}/modifications`);
    return response.data;
  },
};

export default bookingService;
