import api from './api';

export interface SOSLocation {
  lat: number;
  lng: number;
  address?: string;
}

export interface SOSAlert {
  _id: string;
  bookingId: string;
  passengerId: any;
  ownerId: any;
  driverId?: any;
  location: SOSLocation;
  status: 'active' | 'responding' | 'resolved' | 'false-alarm';
  priority: 'low' | 'medium' | 'high' | 'critical';
  type: 'accident' | 'breakdown' | 'medical' | 'harassment' | 'theft' | 'other';
  description?: string;
  notifiedContacts: Array<{
    name: string;
    phone: string;
    notifiedAt: Date;
    method: string;
  }>;
  adminNotified: boolean;
  resolvedAt?: Date;
  resolvedBy?: any;
  resolutionNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TriggerSOSData {
  bookingId: string;
  location: SOSLocation;
  type?: SOSAlert['type'];
  description?: string;
}

// Trigger SOS alert
export const triggerSOS = async (data: TriggerSOSData) => {
  const response = await api.post('/sos', data);
  return response.data;
};

// Get SOS status for a booking
export const getSOSStatus = async (bookingId: string) => {
  const response = await api.get(`/sos/${bookingId}/status`);
  return response.data;
};

// Resolve SOS alert (Admin/Owner)
export const resolveSOS = async (sosId: string, data: { status: 'resolved' | 'false-alarm'; resolutionNotes?: string }) => {
  const response = await api.put(`/sos/${sosId}/resolve`, data);
  return response.data;
};

// Get active SOS alerts (Admin)
export const getActiveSOSAlerts = async () => {
  const response = await api.get('/sos/active');
  return response.data;
};

// Get SOS history (Admin)
export const getSOSHistory = async (params?: { page?: number; limit?: number; status?: string }) => {
  const response = await api.get('/sos/history', { params });
  return response.data;
};

// Update SOS status (Admin)
export const updateSOSStatus = async (sosId: string, data: { status: SOSAlert['status']; notes?: string }) => {
  const response = await api.put(`/sos/${sosId}/status`, data);
  return response.data;
};
