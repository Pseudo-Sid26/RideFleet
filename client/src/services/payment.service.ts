import api from './api';
import { ApiResponse } from '../types';

export interface InitiatePaymentPayload {
  bookingId: string;
  paymentType: 'advance' | 'remaining';
}

export interface InitiatePaymentResponse {
  orderId: string;
  amount: number;
  currency: string;
  bookingId: string;
  bookingNumber: string;
  paymentType: string;
  keyId: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
}

export interface VerifyPaymentPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  bookingId: string;
}

export interface VerifyPaymentResponse {
  bookingId: string;
  bookingNumber: string;
  paymentStatus: string;
  transactionId: string;
  amount: number;
}

export interface PaymentTransaction {
  transactionId: string;
  bookingId: string;
  bookingNumber: string;
  carName: string;
  amount: number;
  type: 'advance' | 'remaining' | 'refund';
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  method: string;
  createdAt: string;
  completedAt?: string;
}

export interface PaymentHistoryResponse {
  transactions: PaymentTransaction[];
  summary: {
    totalPaid: number;
    totalRefunded: number;
    pendingPayments: number;
  };
}

export interface RefundPayload {
  bookingId: string;
  amount?: number;
  reason?: string;
}

export interface RefundResponse {
  bookingId: string;
  refundId: string;
  refundAmount: number;
  status: string;
}

// Razorpay type declarations for checkout
declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpayResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  close: () => void;
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const paymentService = {
  /**
   * Initialize payment and get Razorpay order
   */
  async initiatePayment(payload: InitiatePaymentPayload): Promise<ApiResponse<InitiatePaymentResponse>> {
    const response = await api.post<ApiResponse<InitiatePaymentResponse>>('/payments/initiate', payload);
    return response.data;
  },

  /**
   * Verify payment after Razorpay checkout
   */
  async verifyPayment(payload: VerifyPaymentPayload): Promise<ApiResponse<VerifyPaymentResponse>> {
    const response = await api.post<ApiResponse<VerifyPaymentResponse>>('/payments/verify', payload);
    return response.data;
  },

  /**
   * Get payment history
   */
  async getPaymentHistory(params?: { page?: number; limit?: number }): Promise<ApiResponse<PaymentHistoryResponse>> {
    const response = await api.get<ApiResponse<PaymentHistoryResponse>>('/payments/history', { params });
    return response.data;
  },

  /**
   * Process refund (admin/owner only)
   */
  async processRefund(payload: RefundPayload): Promise<ApiResponse<RefundResponse>> {
    const response = await api.post<ApiResponse<RefundResponse>>('/payments/refund', payload);
    return response.data;
  },

  /**
   * Open Razorpay checkout modal
   * Returns a promise that resolves with payment response or rejects on failure/dismissal
   */
  async openCheckout(
    orderData: InitiatePaymentResponse,
    options?: { onSuccess?: () => void; onError?: (error: Error) => void }
  ): Promise<RazorpayResponse> {
    const scriptLoaded = await loadRazorpayScript();

    if (!scriptLoaded) {
      throw new Error('Failed to load Razorpay SDK. Please check your internet connection.');
    }

    return new Promise((resolve, reject) => {
      const razorpayOptions: RazorpayOptions = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'RideFleet',
        description: `Payment for Booking #${orderData.bookingNumber}`,
        order_id: orderData.orderId,
        prefill: {
          name: orderData.prefill?.name,
          email: orderData.prefill?.email,
          contact: orderData.prefill?.contact,
        },
        theme: {
          color: '#1976d2',
        },
        handler: (response) => {
          options?.onSuccess?.();
          resolve(response);
        },
        modal: {
          ondismiss: () => {
            const error = new Error('Payment cancelled by user');
            options?.onError?.(error);
            reject(error);
          },
        },
      };

      try {
        const razorpay = new window.Razorpay(razorpayOptions);
        razorpay.open();
      } catch (error) {
        const err = error instanceof Error ? error : new Error('Failed to open payment gateway');
        options?.onError?.(err);
        reject(err);
      }
    });
  },

  /**
   * Complete payment flow: initiate -> checkout -> verify
   */
  async processPayment(
    bookingId: string,
    paymentType: 'advance' | 'remaining' = 'advance',
    callbacks?: {
      onCheckoutOpen?: () => void;
      onCheckoutClose?: () => void;
      onVerifying?: () => void;
    }
  ): Promise<VerifyPaymentResponse> {
    // Step 1: Initiate payment
    const initResponse = await this.initiatePayment({ bookingId, paymentType });

    if (!initResponse.success || !initResponse.data) {
      throw new Error(initResponse.message || 'Failed to initiate payment');
    }

    callbacks?.onCheckoutOpen?.();

    // Step 2: Open Razorpay checkout
    const razorpayResponse = await this.openCheckout(initResponse.data, {
      onError: () => callbacks?.onCheckoutClose?.(),
    });

    callbacks?.onCheckoutClose?.();
    callbacks?.onVerifying?.();

    // Step 3: Verify payment
    const verifyResponse = await this.verifyPayment({
      razorpay_order_id: razorpayResponse.razorpay_order_id,
      razorpay_payment_id: razorpayResponse.razorpay_payment_id,
      razorpay_signature: razorpayResponse.razorpay_signature,
      bookingId,
    });

    if (!verifyResponse.success || !verifyResponse.data) {
      throw new Error(verifyResponse.message || 'Payment verification failed');
    }

    return verifyResponse.data;
  },
};

export default paymentService;
