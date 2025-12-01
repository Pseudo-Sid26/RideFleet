import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import paymentService, {
  InitiatePaymentPayload,
  InitiatePaymentResponse,
  VerifyPaymentPayload,
  VerifyPaymentResponse,
  PaymentTransaction,
  RefundPayload,
} from '../../services/payment.service';

interface PaymentState {
  currentOrder: InitiatePaymentResponse | null;
  lastVerification: VerifyPaymentResponse | null;
  transactions: PaymentTransaction[];
  summary: {
    totalPaid: number;
    totalRefunded: number;
    pendingPayments: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  isLoading: boolean;
  isProcessing: boolean;
  error: string | null;
  successMessage: string | null;
}

const initialState: PaymentState = {
  currentOrder: null,
  lastVerification: null,
  transactions: [],
  summary: {
    totalPaid: 0,
    totalRefunded: 0,
    pendingPayments: 0,
  },
  pagination: {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  },
  isLoading: false,
  isProcessing: false,
  error: null,
  successMessage: null,
};

const withErrorHandling = <T>(fn: () => Promise<T>, rejectWithValue: any) =>
  fn().catch((error) => {
    const message = error.response?.data?.message || error.message || 'Something went wrong';
    return rejectWithValue(message);
  });

export const initiatePayment = createAsyncThunk(
  'payment/initiate',
  async (payload: InitiatePaymentPayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await paymentService.initiatePayment(payload);
      return response.data;
    }, rejectWithValue)
);

export const verifyPayment = createAsyncThunk(
  'payment/verify',
  async (payload: VerifyPaymentPayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await paymentService.verifyPayment(payload);
      return response.data;
    }, rejectWithValue)
);

export const fetchPaymentHistory = createAsyncThunk(
  'payment/fetchHistory',
  async (params: { page?: number; limit?: number } = {}, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await paymentService.getPaymentHistory(params);
      return { ...response.data, page: params.page || 1, limit: params.limit || 10 };
    }, rejectWithValue)
);

export const processRefund = createAsyncThunk(
  'payment/refund',
  async (payload: RefundPayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await paymentService.processRefund(payload);
      return response.data;
    }, rejectWithValue)
);

const paymentSlice = createSlice({
  name: 'payment',
  initialState,
  reducers: {
    clearPaymentError: (state) => {
      state.error = null;
    },
    clearPaymentSuccess: (state) => {
      state.successMessage = null;
    },
    clearCurrentOrder: (state) => {
      state.currentOrder = null;
    },
    resetPaymentState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      // Initiate Payment
      .addCase(initiatePayment.pending, (state) => {
        state.isProcessing = true;
        state.error = null;
      })
      .addCase(initiatePayment.fulfilled, (state, action) => {
        state.isProcessing = false;
        state.currentOrder = action.payload!;
      })
      .addCase(initiatePayment.rejected, (state, action) => {
        state.isProcessing = false;
        state.error = action.payload as string;
      })

      // Verify Payment
      .addCase(verifyPayment.pending, (state) => {
        state.isProcessing = true;
        state.error = null;
      })
      .addCase(verifyPayment.fulfilled, (state, action) => {
        state.isProcessing = false;
        state.lastVerification = action.payload!;
        state.currentOrder = null;
        state.successMessage = 'Payment completed successfully!';
      })
      .addCase(verifyPayment.rejected, (state, action) => {
        state.isProcessing = false;
        state.error = action.payload as string;
      })

      // Fetch Payment History
      .addCase(fetchPaymentHistory.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchPaymentHistory.fulfilled, (state, action) => {
        state.isLoading = false;
        state.transactions = action.payload.transactions;
        state.summary = action.payload.summary;
        state.pagination = {
          page: action.payload.page,
          limit: action.payload.limit,
          total: action.payload.transactions.length,
          totalPages: Math.ceil(action.payload.transactions.length / action.payload.limit) || 1,
        };
      })
      .addCase(fetchPaymentHistory.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })

      // Process Refund
      .addCase(processRefund.pending, (state) => {
        state.isProcessing = true;
        state.error = null;
      })
      .addCase(processRefund.fulfilled, (state, action) => {
        state.isProcessing = false;
        state.successMessage = `Refund of ₹${action.payload!.refundAmount} processed successfully!`;
      })
      .addCase(processRefund.rejected, (state, action) => {
        state.isProcessing = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearPaymentError, clearPaymentSuccess, clearCurrentOrder, resetPaymentState } = paymentSlice.actions;
export default paymentSlice.reducer;
