import api from './api';

const invoiceService = {
  // Download invoice PDF - opens in new tab or downloads
  downloadInvoice: async (bookingId: string): Promise<void> => {
    try {
      const response = await api.get(`/invoices/${bookingId}`, {
        responseType: 'blob',
      });

      // Create blob URL and trigger download
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      
      // Create temporary link and trigger download
      const link = document.createElement('a');
      link.href = url;
      link.download = `invoice-${bookingId.slice(-8).toUpperCase()}.pdf`;
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Invoice download error:', error);
      throw error;
    }
  },

  // Get invoice details (JSON)
  getInvoiceDetails: async (bookingId: string) => {
    const response = await api.get(`/invoices/${bookingId}/details`);
    return response.data;
  },

  // Open invoice in new tab
  viewInvoice: (bookingId: string): void => {
    const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
    
    // Open PDF in new tab (will need auth header)
    window.open(`${baseUrl}/invoices/${bookingId}`, '_blank');
  },
};

export default invoiceService;
