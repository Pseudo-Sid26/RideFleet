import api from './api';

export interface ExportFilters {
  startDate?: string;
  endDate?: string;
  status?: string;
  paymentStatus?: string;
  role?: string;
  isActive?: boolean;
  format?: 'csv' | 'excel';
}

// Helper to download a file from blob
const downloadFile = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};

// Export bookings as CSV
export const exportBookingsCSV = async (filters: ExportFilters = {}): Promise<void> => {
  const params = new URLSearchParams();
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  if (filters.status) params.append('status', filters.status);

  const response = await api.get(`/export/bookings/csv?${params.toString()}`, {
    responseType: 'blob',
  });

  downloadFile(response.data, `bookings_${Date.now()}.csv`);
};

// Export bookings as Excel
export const exportBookingsExcel = async (filters: ExportFilters = {}): Promise<void> => {
  const params = new URLSearchParams();
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  if (filters.status) params.append('status', filters.status);

  const response = await api.get(`/export/bookings/excel?${params.toString()}`, {
    responseType: 'blob',
  });

  downloadFile(response.data, `bookings_${Date.now()}.xlsx`);
};

// Export payments as CSV
export const exportPaymentsCSV = async (filters: ExportFilters = {}): Promise<void> => {
  const params = new URLSearchParams();
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  if (filters.paymentStatus) params.append('paymentStatus', filters.paymentStatus);

  const response = await api.get(`/export/payments/csv?${params.toString()}`, {
    responseType: 'blob',
  });

  downloadFile(response.data, `payments_${Date.now()}.csv`);
};

// Export earnings report (for owners)
export const exportEarningsReport = async (
  filters: ExportFilters = {},
  format: 'csv' | 'excel' = 'csv'
): Promise<void> => {
  const params = new URLSearchParams();
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  params.append('format', format);

  const response = await api.get(`/export/earnings?${params.toString()}`, {
    responseType: 'blob',
  });

  const extension = format === 'excel' ? 'xlsx' : 'csv';
  downloadFile(response.data, `earnings_${Date.now()}.${extension}`);
};

// Admin: Export users report
export const exportUsersReport = async (
  filters: ExportFilters = {},
  format: 'csv' | 'excel' = 'csv'
): Promise<void> => {
  const params = new URLSearchParams();
  if (filters.role) params.append('role', filters.role);
  if (filters.isActive !== undefined) params.append('isActive', String(filters.isActive));
  params.append('format', format);

  const response = await api.get(`/export/users?${params.toString()}`, {
    responseType: 'blob',
  });

  const extension = format === 'excel' ? 'xlsx' : 'csv';
  downloadFile(response.data, `users_${Date.now()}.${extension}`);
};

// Admin: Export cars report
export const exportCarsReport = async (
  filters: ExportFilters = {},
  format: 'csv' | 'excel' = 'csv'
): Promise<void> => {
  const params = new URLSearchParams();
  if (filters.status) params.append('status', filters.status);
  params.append('format', format);

  const response = await api.get(`/export/cars?${params.toString()}`, {
    responseType: 'blob',
  });

  const extension = format === 'excel' ? 'xlsx' : 'csv';
  downloadFile(response.data, `cars_${Date.now()}.${extension}`);
};
