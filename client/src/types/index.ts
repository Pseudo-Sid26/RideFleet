// User Types
export interface User {
  id: string;
  email: string;
  phone: string;
  role: 'passenger' | 'owner' | 'admin';
  profile: {
    firstName: string;
    lastName: string;
    avatar?: string;
    dateOfBirth?: string;
    gender?: string;
    address?: {
      street: string;
      city: string;
      state: string;
      pincode: string;
    };
  };
  verification: {
    emailVerified: boolean;
    phoneVerified: boolean;
    kycStatus?: 'pending' | 'verified' | 'rejected';
  };
  wallet: {
    balance: number;
  };
  ratings: {
    average: number;
    count: number;
  };
  createdAt: string;
}

// Car Types
export interface Car {
  _id: string;
  ownerId: string;
  details: {
    make: string;
    model: string;
    year: number;
    registrationNumber: string;
    color: string;
    fuelType: 'petrol' | 'diesel' | 'cng' | 'electric';
    transmission: 'manual' | 'automatic';
  };
  category: {
    type: 'sedan' | 'suv' | 'muv' | 'tempo-traveller' | 'luxury';
    seatingCapacity: number;
    luggageCapacity: number;
  };
  permits: {
    hasAllIndiaPermit: boolean;
    statePermits: string[];
    validUpto: string;
    touristPermit: boolean;
  };
  insurance: {
    provider: string;
    policyNumber: string;
    validUpto: string;
    coverageAmount: number;
  };
  features: {
    ac: boolean;
    musicSystem: boolean;
    gps: boolean;
    wifi: boolean;
    childSeat: boolean;
    firstAid: boolean;
    other: string[];
  };
  pricing: {
    baseRatePerKm: number;
    driverChargePerDay: number;
    driverChargePerNight: number;
    minimumKm: number;
    minimumDays: number;
  };
  images: string[];
  availability: {
    status: 'available' | 'booked' | 'maintenance' | 'inactive' | 'pending-approval';
    blockedDates: Array<{
      from: string;
      to: string;
      reason: string;
    }>;
  };
  location: {
    city: string;
    state: string;
    coordinates: {
      type: string;
      coordinates: [number, number];
    };
  };
  ratings: {
    average: number;
    count: number;
  };
  statistics: {
    totalTrips: number;
    totalKmCovered: number;
    totalEarnings: number;
  };
  createdAt: string;
  updatedAt: string;
}

// Booking Types
export interface Booking {
  _id: string;
  bookingNumber: string;
  passengerId: string | User;
  carId: string | Car;
  ownerId: string | User;
  tripDetails: {
    type: 'one-way' | 'round-trip' | 'multi-day' | 'hourly';
    pickupLocation: {
      address: string;
      city: string;
      state: string;
      coordinates: [number, number];
      landmark?: string;
    };
    dropLocation: {
      address: string;
      city: string;
      state: string;
      coordinates: [number, number];
      landmark?: string;
    };
    pickupDateTime: string;
    returnDateTime?: string;
    estimatedDistance: number;
    estimatedDuration: number;
  };
  passengers: {
    count: number;
    contactPerson: {
      name: string;
      phone: string;
    };
  };
  pricing: {
    baseAmount: number;
    driverCharges: number;
    fuelCharges: number;
    tollCharges: number;
    gst: number;
    platformFee: number;
    discount: number;
    totalAmount: number;
    advanceAmount: number;
    remainingAmount: number;
  };
  payment: {
    status: 'pending' | 'partial' | 'completed' | 'refunded';
    method: string;
  };
  driver: {
    name: string;
    phone: string;
    licenseNumber: string;
  };
  status: 'requested' | 'confirmed' | 'in-progress' | 'completed' | 'cancelled';
  ratings?: {
    byPassenger?: {
      carRating?: number;
      driverRating?: number;
      overallRating?: number;
      comment?: string;
      date?: string;
    };
    byOwner?: {
      passengerRating?: number;
      comment?: string;
      date?: string;
    };
  };
  createdAt: string;
  updatedAt: string;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Form Data Types
export interface RegisterFormData {
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  role: 'passenger' | 'owner';
  agreeToTerms: boolean;
}

export interface LoginFormData {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface SearchFormData {
  pickupLocation: string;
  dropLocation: string;
  pickupDate: string;
  pickupTime: string;
  returnDate?: string;
  passengers: number;
}

export interface CarFormData {
  make: string;
  model: string;
  year: number;
  registrationNumber: string;
  color: string;
  fuelType: string;
  transmission: string;
  seatingCapacity: number;
  baseRatePerKm: number;
  driverChargePerDay: number;
  city: string;
  state: string;
}

// Notification Types
export interface Notification {
  id: string;
  type: 'booking_request' | 'booking_confirmed' | 'booking_cancelled' | 'trip_started' | 'trip_ended' | 'payment_received' | 'info' | 'warning' | 'error';
  title: string;
  message: string;
  data?: {
    bookingId?: string;
    carId?: string;
    userId?: string;
    [key: string]: any;
  };
  read: boolean;
  createdAt: string;
}
