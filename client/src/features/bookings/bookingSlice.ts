import { createSlice, createAsyncThunk, isRejectedWithValue } from '@reduxjs/toolkit';
import bookingService, {
  BookingEstimatePayload,
  CreateBookingPayload,
  PassengerBookingsResponse,
  RateBookingPayload,
  TrackingPayload,
} from '../../services/booking.service';
import { ApiResponse, Booking, PaginatedResponse } from '../../types';

interface BookingEstimate {
  estimatedAmount: number;
  breakdown: {
    baseAmount: number;
    driverCharges: number;
    gst: number;
    platformFee: number;
    advanceAmount: number;
    remainingAmount: number;
    [key: string]: number;
  };
}

interface BookingState {
  current: Booking | null;
  estimate: BookingEstimate | null;
  list: Booking[];
  ownerList: Booking[];
  listStats: {
    total: number;
    upcoming: number;
    completed: number;
    cancelled: number;
  };
  ownerStats: {
    total: number;
    pending: number;
    confirmed: number;
    completed: number;
  };
  pagination: PaginatedResponse<Booking>['pagination'];
  isLoading: boolean;
  isSaving: boolean;
  listLoading: boolean;
  ownerListLoading: boolean;
  error: string | null;
  successMessage: string | null;
}

const initialState: BookingState = {
  current: null,
  estimate: null,
  list: [],
  ownerList: [],
  listStats: {
    total: 0,
    upcoming: 0,
    completed: 0,
    cancelled: 0,
  },
  ownerStats: {
    total: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
  },
  pagination: {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  },
  isLoading: false,
  isSaving: false,
  listLoading: false,
  ownerListLoading: false,
  error: null,
  successMessage: null,
};

const withErrorHandling = <T>(fn: () => Promise<T>, rejectWithValue: any) =>
  fn().catch((error) => {
    const message = (error.response?.data?.message || error.message || 'Something went wrong') as string;
    return rejectWithValue(message);
  });

export const getEstimate = createAsyncThunk(
  'bookings/getEstimate',
  async (payload: BookingEstimatePayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.getEstimate(payload);
      return response;
    }, rejectWithValue)
);

export const createBooking = createAsyncThunk(
  'bookings/create',
  async (payload: CreateBookingPayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.createBooking(payload);
      return response;
    }, rejectWithValue)
);

export const fetchBookingById = createAsyncThunk(
  'bookings/fetchById',
  async (bookingId: string, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.getBookingById(bookingId);
      return response;
    }, rejectWithValue)
);

export const confirmBooking = createAsyncThunk(
  'bookings/confirm',
  async (bookingId: string, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.confirmBooking(bookingId);
      return response;
    }, rejectWithValue)
);

export const cancelBooking = createAsyncThunk(
  'bookings/cancel',
  async ({ bookingId, reason }: { bookingId: string; reason?: string }, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.cancelBooking(bookingId, reason);
      return response;
    }, rejectWithValue)
);

export const startTrip = createAsyncThunk(
  'bookings/startTrip',
  async ({ bookingId, odometer }: { bookingId: string; odometer?: number }, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.startTrip(bookingId, odometer);
      return response;
    }, rejectWithValue)
);

export const completeTrip = createAsyncThunk(
  'bookings/completeTrip',
  async (
    { bookingId, payload }: { bookingId: string; payload?: { endOdometer?: number; notes?: string } },
    { rejectWithValue }
  ) =>
    withErrorHandling(async () => {
      const response = await bookingService.completeTrip(bookingId, payload);
      return response;
    }, rejectWithValue)
);

export const rateBooking = createAsyncThunk(
  'bookings/rate',
  async ({ bookingId, payload }: { bookingId: string; payload: RateBookingPayload }, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.rateBooking(bookingId, payload);
      return response;
    }, rejectWithValue)
);

export const updateTracking = createAsyncThunk(
  'bookings/updateTracking',
  async ({ bookingId, payload }: { bookingId: string; payload: TrackingPayload }, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.updateTracking(bookingId, payload);
      return response;
    }, rejectWithValue)
);

export const fetchPassengerBookings = createAsyncThunk(
  'bookings/fetchPassengerBookings',
  async (params: { page?: number; limit?: number; status?: string } = {}, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response: PassengerBookingsResponse = await bookingService.getPassengerBookings(params);
      return response;
    }, rejectWithValue)
);

export const fetchOwnerBookings = createAsyncThunk(
  'bookings/fetchOwnerBookings',
  async (params: { page?: number; limit?: number; status?: string } = {}, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response: PassengerBookingsResponse = await bookingService.getOwnerBookings(params);
      return response;
    }, rejectWithValue)
);

export const acceptBooking = createAsyncThunk(
  'bookings/accept',
  async (bookingId: string, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.acceptBooking(bookingId);
      return response;
    }, rejectWithValue)
);

export const rejectBooking = createAsyncThunk(
  'bookings/reject',
  async ({ bookingId, reason }: { bookingId: string; reason?: string }, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await bookingService.rejectBooking(bookingId, reason);
      return response;
    }, rejectWithValue)
);

const bookingSlice = createSlice({
  name: 'bookings',
  initialState,
  reducers: {
    clearCurrentBooking: (state) => {
      state.current = null;
    },
    clearEstimate: (state) => {
      state.estimate = null;
    },
    clearSuccessMessage: (state) => {
      state.successMessage = null;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getEstimate.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(getEstimate.fulfilled, (state, action) => {
        state.isLoading = false;
        const payload = action.payload as ApiResponse<BookingEstimate> | undefined;
        state.estimate = payload?.data || null;
      })
      .addCase(getEstimate.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(createBooking.pending, (state) => {
        state.isSaving = true;
        state.error = null;
      })
      .addCase(createBooking.fulfilled, (state, action) => {
        state.isSaving = false;
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.current = payload?.data || null;
        state.successMessage = payload?.message || 'Booking created successfully';
      })
      .addCase(createBooking.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.payload as string;
      })
      .addCase(fetchBookingById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchBookingById.fulfilled, (state, action) => {
        state.isLoading = false;
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.current = payload?.data || null;
      })
      .addCase(fetchBookingById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(confirmBooking.fulfilled, (state, action) => {
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.current = payload?.data || null;
        state.successMessage = payload?.message || 'Booking confirmed';
        if (payload?.data) {
          state.list = state.list.map((booking) => (booking._id === payload.data!._id ? payload.data! : booking));
        }
      })
      .addCase(cancelBooking.fulfilled, (state, action) => {
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.current = payload?.data || null;
        state.successMessage = payload?.message || 'Booking cancelled';
        if (payload?.data) {
          state.list = state.list.map((booking) => (booking._id === payload.data!._id ? payload.data! : booking));
        }
      })
      .addCase(startTrip.fulfilled, (state, action) => {
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.current = payload?.data || null;
        if (payload?.data) {
          state.list = state.list.map((booking) => (booking._id === payload.data!._id ? payload.data! : booking));
        }
      })
      .addCase(completeTrip.fulfilled, (state, action) => {
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.current = payload?.data || null;
        state.successMessage = payload?.message || 'Trip completed';
        if (payload?.data) {
          state.list = state.list.map((booking) => (booking._id === payload.data!._id ? payload.data! : booking));
        }
      })
      .addCase(rateBooking.fulfilled, (state, action) => {
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.current = payload?.data || null;
        state.successMessage = payload?.message || 'Thanks for rating your ride';
        if (payload?.data) {
          state.list = state.list.map((booking) => (booking._id === payload.data!._id ? payload.data! : booking));
        }
      })
      .addCase(updateTracking.fulfilled, (state, action) => {
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.current = payload?.data || null;
        if (payload?.data) {
          state.list = state.list.map((booking) => (booking._id === payload.data!._id ? payload.data! : booking));
        }
      })
      .addCase(fetchPassengerBookings.pending, (state) => {
        state.listLoading = true;
        state.error = null;
      })
      .addCase(fetchPassengerBookings.fulfilled, (state, action) => {
        state.listLoading = false;
        const payload = action.payload as PassengerBookingsResponse | undefined;
        state.list = payload?.data || [];
        state.pagination = payload?.pagination || state.pagination;
        state.listStats = payload?.stats || state.listStats;
      })
      .addCase(fetchPassengerBookings.rejected, (state, action) => {
        state.listLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchOwnerBookings.pending, (state) => {
        state.ownerListLoading = true;
        state.error = null;
      })
      .addCase(fetchOwnerBookings.fulfilled, (state, action) => {
        state.ownerListLoading = false;
        const payload = action.payload as PassengerBookingsResponse | undefined;
        state.ownerList = payload?.data || [];
        state.ownerStats = {
          total: payload?.stats?.total || 0,
          pending: payload?.stats?.upcoming || 0,
          confirmed: payload?.stats?.completed || 0,
          completed: payload?.stats?.cancelled || 0,
        };
      })
      .addCase(fetchOwnerBookings.rejected, (state, action) => {
        state.ownerListLoading = false;
        state.error = action.payload as string;
      })
      .addCase(acceptBooking.pending, (state) => {
        state.isSaving = true;
        state.error = null;
      })
      .addCase(acceptBooking.fulfilled, (state, action) => {
        state.isSaving = false;
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.successMessage = payload?.message || 'Booking accepted';
        if (payload?.data) {
          state.ownerList = state.ownerList.map((booking) =>
            booking._id === payload.data!._id ? payload.data! : booking
          );
          state.current = payload.data;
        }
      })
      .addCase(acceptBooking.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.payload as string;
      })
      .addCase(rejectBooking.pending, (state) => {
        state.isSaving = true;
        state.error = null;
      })
      .addCase(rejectBooking.fulfilled, (state, action) => {
        state.isSaving = false;
        const payload = action.payload as ApiResponse<Booking> | undefined;
        state.successMessage = payload?.message || 'Booking rejected';
        if (payload?.data) {
          state.ownerList = state.ownerList.map((booking) =>
            booking._id === payload.data!._id ? payload.data! : booking
          );
          state.current = payload.data;
        }
      })
      .addCase(rejectBooking.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.payload as string;
      })
      .addMatcher(isRejectedWithValue, (state, action) => {
        if (action.type.startsWith('bookings/')) {
          state.error = action.payload as string;
        }
      });
  },
});

export const { clearCurrentBooking, clearEstimate, clearSuccessMessage, clearError } = bookingSlice.actions;
export default bookingSlice.reducer;
