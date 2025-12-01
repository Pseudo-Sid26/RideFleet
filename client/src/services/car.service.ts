import api from './api';
import { ApiResponse, Car, PaginatedResponse } from '../types';

export interface CarFilters {
  city?: string;
  state?: string;
  type?: Car['category']['type'];
  minRate?: number;
  maxRate?: number;
  seatingCapacity?: number;
  ownerId?: string;
  page?: number;
  limit?: number;
  sort?: 'price-asc' | 'price-desc' | 'rating' | 'recent' | 'popular';
}

export interface CarPricingPayload {
  baseRatePerKm: number;
  driverChargePerDay: number;
  driverChargePerNight?: number;
  minimumKm: number;
  minimumDays?: number;
  extraKmCharge?: number;
  extraHourCharge?: number;
}

export interface CarFeaturePayload {
  ac?: boolean;
  musicSystem?: boolean;
  gps?: boolean;
  wifi?: boolean;
  childSeat?: boolean;
  firstAid?: boolean;
  other?: string[];
}

export interface CarPayload {
  details: Car['details'];
  category: Car['category'];
  permits?: Car['permits'];
  insurance: Car['insurance'];
  features?: CarFeaturePayload;
  pricing: CarPricingPayload;
  images: string[];
  location: Pick<Car['location'], 'city' | 'state' | 'coordinates'>;
}

export interface UpdateAvailabilityPayload {
  status: Car['availability']['status'];
  blockedDates?: Car['availability']['blockedDates'];
}

const carService = {
  async getCars(filters: CarFilters = {}): Promise<PaginatedResponse<Car>> {
    const response = await api.get<PaginatedResponse<Car>>('/cars', {
      params: filters,
    });
    return response.data;
  },

  async getCarById(id: string): Promise<ApiResponse<Car>> {
    const response = await api.get<ApiResponse<Car>>(`/cars/${id}`);
    return response.data;
  },

  async getOwnerCars(ownerId?: string): Promise<PaginatedResponse<Car>> {
    const url = ownerId ? `/cars/owner/${ownerId}` : '/cars/owner/me';
    const response = await api.get<PaginatedResponse<Car>>(url);
    return response.data;
  },

  async createCar(payload: CarPayload): Promise<ApiResponse<Car>> {
    const response = await api.post<ApiResponse<Car>>('/cars', payload);
    return response.data;
  },

  async updateCar(id: string, payload: Partial<CarPayload>): Promise<ApiResponse<Car>> {
    const response = await api.put<ApiResponse<Car>>(`/cars/${id}`, payload);
    return response.data;
  },

  async deleteCar(id: string): Promise<ApiResponse<null>> {
    const response = await api.delete<ApiResponse<null>>(`/cars/${id}`);
    return response.data;
  },

  async uploadImages(id: string, files: File[]): Promise<ApiResponse<Car>> {
    const formData = new FormData();
    files.forEach((file) => formData.append('images', file));

    const response = await api.post<ApiResponse<Car>>(`/cars/${id}/upload-images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    return response.data;
  },

  async updateAvailability(id: string, payload: UpdateAvailabilityPayload): Promise<ApiResponse<Car>> {
    const response = await api.put<ApiResponse<Car>>(`/cars/${id}/availability`, payload);
    return response.data;
  },

  async getCarBookings(id: string) {
    const response = await api.get<ApiResponse<any[]>>(`/cars/${id}/bookings`);
    return response.data;
  },
};

export default carService;
