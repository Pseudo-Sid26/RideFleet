import api from './api';

export interface OverviewStats {
  totals: {
    users: number;
    cars: number;
    bookings: number;
  };
  period: {
    newUsers: number;
    newBookings: number;
    revenue: number;
    platformFees: number;
    ownerPayouts: number;
    completedBookings: number;
  };
  breakdowns: {
    bookingStatus: Array<{ _id: string; count: number }>;
    userRoles: Array<{ _id: string; count: number }>;
  };
}

export interface RevenueTrend {
  date: string;
  revenue: number;
  bookings: number;
  platformFees: number;
}

export interface BookingAnalytics {
  trends: Array<{
    _id: string;
    total: number;
    completed: number;
    cancelled: number;
  }>;
  tripTypes: Array<{
    _id: string;
    count: number;
    revenue: number;
  }>;
  topCities: Array<{
    _id: string;
    count: number;
    revenue: number;
  }>;
  averages: {
    avgValue: number;
    avgDistance: number;
  };
}

export interface UserAnalytics {
  registrationTrends: Array<{
    _id: string;
    count: number;
    passengers: number;
    owners: number;
  }>;
  topPassengers: Array<{
    _id: string;
    bookings: number;
    totalSpent: number;
    name: string;
    email: string;
  }>;
  topOwners: Array<{
    _id: string;
    bookings: number;
    totalEarnings: number;
    name: string;
    email: string;
  }>;
}

export interface CarAnalytics {
  carTypes: Array<{ _id: string; count: number }>;
  topCars: Array<{
    _id: string;
    bookings: number;
    revenue: number;
    name: string;
    type: string;
    city: string;
  }>;
  availability: Array<{ _id: string; count: number }>;
  byCity: Array<{ _id: string; count: number }>;
}

export interface OwnerAnalytics {
  carsCount: number;
  bookingStats: Array<{
    _id: string;
    count: number;
    revenue: number;
  }>;
  earningsTrend: Array<{
    _id: string;
    earnings: number;
    bookings: number;
  }>;
  carPerformance: Array<{
    _id: string;
    bookings: number;
    revenue: number;
    completed: number;
    name: string;
  }>;
}

export type PeriodType = 'week' | 'month' | 'quarter' | 'year';

const analyticsService = {
  // Get platform overview stats
  getOverviewStats: async (period: PeriodType = 'month'): Promise<OverviewStats> => {
    const response = await api.get(`/analytics/overview?period=${period}`);
    return response.data.data;
  },

  // Get revenue trends
  getRevenueTrends: async (period: PeriodType = 'month'): Promise<RevenueTrend[]> => {
    const response = await api.get(`/analytics/revenue?period=${period}`);
    return response.data.data;
  },

  // Get booking analytics
  getBookingAnalytics: async (period: PeriodType = 'month'): Promise<BookingAnalytics> => {
    const response = await api.get(`/analytics/bookings?period=${period}`);
    return response.data.data;
  },

  // Get user analytics
  getUserAnalytics: async (period: PeriodType = 'month'): Promise<UserAnalytics> => {
    const response = await api.get(`/analytics/users?period=${period}`);
    return response.data.data;
  },

  // Get car analytics
  getCarAnalytics: async (period: PeriodType = 'month'): Promise<CarAnalytics> => {
    const response = await api.get(`/analytics/cars?period=${period}`);
    return response.data.data;
  },

  // Get owner-specific analytics
  getOwnerAnalytics: async (ownerId: string, period: PeriodType = 'month'): Promise<OwnerAnalytics> => {
    const response = await api.get(`/analytics/owner/${ownerId}?period=${period}`);
    return response.data.data;
  },
};

export default analyticsService;
