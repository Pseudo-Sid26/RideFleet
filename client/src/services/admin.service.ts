import api from './api';
import { ApiResponse, User, Car, Booking, PaginatedResponse } from '../types';

export interface DashboardStats {
  users: {
    total: number;
    owners: number;
    passengers: number;
  };
  cars: {
    total: number;
    available: number;
    pendingApproval: number;
  };
  bookings: {
    total: number;
    completed: number;
    cancelled: number;
    active: number;
  };
  revenue: {
    total: number;
    platformFees: number;
  };
  monthlyTrend: Array<{
    _id: string;
    bookings: number;
    revenue: number;
  }>;
  recentBookings: Booking[];
  recentUsers: User[];
}

export interface UserFilters {
  page?: number;
  limit?: number;
  role?: string;
  search?: string;
  status?: string;
}

export interface CarFilters {
  page?: number;
  limit?: number;
  status?: string;
  type?: string;
  search?: string;
  city?: string;
}

export interface BookingFilters {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

const adminService = {
  // Dashboard
  async getDashboardStats(): Promise<ApiResponse<DashboardStats>> {
    const response = await api.get<ApiResponse<DashboardStats>>('/admin/dashboard');
    return response.data;
  },

  // Users
  async getUsers(filters: UserFilters = {}): Promise<PaginatedResponse<User>> {
    const response = await api.get<PaginatedResponse<User>>('/admin/users', { params: filters });
    return response.data;
  },

  async getUserById(id: string): Promise<ApiResponse<User & { stats: { bookings: number; cars: number } }>> {
    const response = await api.get<ApiResponse<User & { stats: { bookings: number; cars: number } }>>(`/admin/users/${id}`);
    return response.data;
  },

  async updateUserStatus(id: string, isActive: boolean, reason?: string): Promise<ApiResponse<User>> {
    const response = await api.put<ApiResponse<User>>(`/admin/users/${id}/status`, { isActive, reason });
    return response.data;
  },

  // Cars
  async getCars(filters: CarFilters = {}): Promise<PaginatedResponse<Car>> {
    const response = await api.get<PaginatedResponse<Car>>('/admin/cars', { params: filters });
    return response.data;
  },

  async updateCarApproval(id: string, approved: boolean, reason?: string): Promise<ApiResponse<Car>> {
    const response = await api.put<ApiResponse<Car>>(`/admin/cars/${id}/approval`, { approved, reason });
    return response.data;
  },

  async deleteCar(id: string): Promise<ApiResponse<null>> {
    const response = await api.delete<ApiResponse<null>>(`/admin/cars/${id}`);
    return response.data;
  },

  // Bookings
  async getBookings(filters: BookingFilters = {}): Promise<PaginatedResponse<Booking>> {
    const response = await api.get<PaginatedResponse<Booking>>('/admin/bookings', { params: filters });
    return response.data;
  },

  async getBookingById(id: string): Promise<ApiResponse<Booking>> {
    const response = await api.get<ApiResponse<Booking>>(`/admin/bookings/${id}`);
    return response.data;
  },

  async updateBookingStatus(id: string, status: string, reason?: string): Promise<ApiResponse<Booking>> {
    const response = await api.put<ApiResponse<Booking>>(`/admin/bookings/${id}/status`, { status, reason });
    return response.data;
  },
};

export default adminService;
