import api from './api';

export interface IDriver {
  _id: string;
  ownerId: string;
  personalInfo: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    dateOfBirth?: string;
    address?: string;
    photo?: string;
  };
  license: {
    number: string;
    type: string;
    issuedBy: string;
    validUpto: string;
    documents: string[];
    verified: boolean;
  };
  documents: {
    aadharCard?: string;
    panCard?: string;
    policeClearance?: string;
  };
  experience: {
    years: number;
    vehicleTypes: string[];
  };
  assignedCars: Array<{
    _id: string;
    details: {
      make: string;
      model: string;
      registrationNumber: string;
    };
  }>;
  availability: {
    status: 'available' | 'on-trip' | 'off-duty' | 'inactive';
    currentTripId?: string;
    schedule?: Array<{
      day: string;
      startTime: string;
      endTime: string;
    }>;
  };
  stats: {
    totalTrips: number;
    completedTrips: number;
    cancelledTrips: number;
    totalEarnings: number;
  };
  ratings: {
    average: number;
    count: number;
    reviews: Array<{
      passengerId: {
        _id: string;
        profile: {
          firstName: string;
          lastName: string;
        };
      };
      bookingId: {
        _id: string;
        bookingNumber: string;
      };
      rating: number;
      comment: string;
      date: string;
    }>;
  };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDriverData {
  personalInfo: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    dateOfBirth?: string;
    address?: string;
    photo?: string;
  };
  license: {
    number: string;
    type: string;
    issuedBy: string;
    validUpto: string;
    documents?: string[];
  };
  documents?: {
    aadharCard?: string;
    panCard?: string;
    policeClearance?: string;
  };
  experience?: {
    years: number;
    vehicleTypes: string[];
  };
  assignedCars?: string[];
}

export interface DriverStats {
  overall: {
    totalTrips: number;
    completedTrips: number;
    cancelledTrips: number;
    totalEarnings: number;
  };
  monthly: {
    trips: number;
    earnings: number;
  };
  ratings: {
    average: number;
    count: number;
  };
  recentTrips: Array<{
    _id: string;
    bookingNumber: string;
    tripDetails: {
      pickupLocation: { city: string };
      dropLocation: { city: string };
      pickupDateTime: string;
    };
    status: string;
    pricing: { totalAmount: number };
  }>;
}

class DriverService {
  // Get all drivers for owner
  async getDrivers(params?: { status?: string; search?: string }): Promise<{
    success: boolean;
    count: number;
    data: IDriver[];
  }> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.search) queryParams.append('search', params.search);
    
    const response = await api.get(`/drivers?${queryParams.toString()}`);
    return response.data;
  }

  // Get available drivers
  async getAvailableDrivers(params?: { carType?: string }): Promise<{
    success: boolean;
    count: number;
    data: Array<{
      _id: string;
      personalInfo: {
        firstName: string;
        lastName: string;
        phone: string;
        photo?: string;
      };
      license: {
        type: string;
      };
      ratings: {
        average: number;
      };
      stats: {
        totalTrips: number;
      };
      experience: {
        vehicleTypes: string[];
      };
    }>;
  }> {
    const queryParams = new URLSearchParams();
    if (params?.carType) queryParams.append('carType', params.carType);
    
    const response = await api.get(`/drivers/available?${queryParams.toString()}`);
    return response.data;
  }

  // Get single driver
  async getDriver(id: string): Promise<{ success: boolean; data: IDriver }> {
    const response = await api.get(`/drivers/${id}`);
    return response.data;
  }

  // Create new driver
  async createDriver(data: CreateDriverData): Promise<{
    success: boolean;
    message: string;
    data: IDriver;
  }> {
    const response = await api.post('/drivers', data);
    return response.data;
  }

  // Update driver
  async updateDriver(id: string, data: Partial<CreateDriverData>): Promise<{
    success: boolean;
    message: string;
    data: IDriver;
  }> {
    const response = await api.put(`/drivers/${id}`, data);
    return response.data;
  }

  // Delete driver
  async deleteDriver(id: string): Promise<{
    success: boolean;
    message: string;
  }> {
    const response = await api.delete(`/drivers/${id}`);
    return response.data;
  }

  // Update driver status
  async updateStatus(id: string, status: 'available' | 'off-duty'): Promise<{
    success: boolean;
    message: string;
    data: IDriver;
  }> {
    const response = await api.put(`/drivers/${id}/status`, { status });
    return response.data;
  }

  // Get driver stats
  async getDriverStats(id: string): Promise<{
    success: boolean;
    data: DriverStats;
  }> {
    const response = await api.get(`/drivers/${id}/stats`);
    return response.data;
  }

  // Assign cars to driver
  async assignCars(id: string, carIds: string[]): Promise<{
    success: boolean;
    message: string;
    data: IDriver;
  }> {
    const response = await api.put(`/drivers/${id}/cars`, { carIds });
    return response.data;
  }

  // Assign driver to booking
  async assignToBooking(driverId: string, bookingId: string): Promise<{
    success: boolean;
    message: string;
    data: {
      booking: {
        _id: string;
        bookingNumber: string;
        driver: {
          name: string;
          phone: string;
          licenseNumber: string;
          photo?: string;
        };
      };
      driver: {
        _id: string;
        name: string;
      };
    };
  }> {
    const response = await api.post('/drivers/assign', { driverId, bookingId });
    return response.data;
  }

  // Remove driver from booking
  async removeFromBooking(bookingId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    const response = await api.delete(`/drivers/booking/${bookingId}`);
    return response.data;
  }
}

export const driverService = new DriverService();
