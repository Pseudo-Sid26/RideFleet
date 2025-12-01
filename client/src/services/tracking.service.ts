import api from './api';

export interface TrackingData {
  bookingId: string;
  bookingNumber: string;
  status: string;
  tripDetails: {
    pickupLocation: {
      address: string;
      city: string;
      state: string;
      coordinates: [number, number];
    };
    dropLocation: {
      address: string;
      city: string;
      state: string;
      coordinates: [number, number];
    };
    estimatedDistance: number;
    estimatedDuration: number;
  };
  driver: {
    name: string;
    phone: string;
    photo?: string;
  };
  car: {
    details: {
      make: string;
      model: string;
      registrationNumber: string;
    };
    images?: string[];
  };
  tracking: {
    liveLocation: {
      coordinates: [number, number];
    };
    driverStatus: 'not-started' | 'heading-to-pickup' | 'at-pickup' | 'on-trip' | 'at-destination';
    speed: number;
    heading: number;
    distanceCovered: number;
    lastUpdated?: string;
    etaToDestination?: number;
  };
  timeline: Array<{
    status: string;
    timestamp: string;
    note?: string;
  }>;
}

export interface LocationUpdate {
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
}

export interface RouteHistory {
  routeHistory: Array<{
    coordinates: [number, number];
    timestamp: string;
    speed?: number;
  }>;
  distanceCovered: number;
}

// Get tracking data for a booking
export const getTrackingData = async (bookingId: string): Promise<TrackingData> => {
  const response = await api.get(`/tracking/${bookingId}`);
  return response.data.data;
};

// Get route history for a booking
export const getRouteHistory = async (bookingId: string): Promise<RouteHistory> => {
  const response = await api.get(`/tracking/${bookingId}/history`);
  return response.data.data;
};

// Update driver location (owner/driver only)
export const updateLocation = async (bookingId: string, location: LocationUpdate): Promise<void> => {
  await api.put(`/tracking/${bookingId}/location`, location);
};

// Update driver status (owner/driver only)
export const updateDriverStatus = async (
  bookingId: string,
  driverStatus: string,
  location?: LocationUpdate
): Promise<void> => {
  await api.put(`/tracking/${bookingId}/status`, {
    driverStatus,
    latitude: location?.latitude,
    longitude: location?.longitude,
  });
};

// Subscribe to tracking updates (validation endpoint)
export const subscribeToTracking = async (bookingId: string): Promise<{ room: string }> => {
  const response = await api.post(`/tracking/${bookingId}/subscribe`);
  return response.data.data;
};

const trackingServiceExports = {
  getTrackingData,
  getRouteHistory,
  updateLocation,
  updateDriverStatus,
  subscribeToTracking,
};

export default trackingServiceExports;
