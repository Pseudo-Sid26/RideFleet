import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import adminService, { DashboardStats, UserFilters, CarFilters, BookingFilters } from '../../services/admin.service';
import { User, Car, Booking, PaginatedResponse } from '../../types';

interface AdminState {
  dashboard: DashboardStats | null;
  users: User[];
  cars: Car[];
  bookings: Booking[];
  selectedUser: (User & { stats: { bookings: number; cars: number } }) | null;
  selectedBooking: Booking | null;
  usersPagination: PaginatedResponse<User>['pagination'];
  carsPagination: PaginatedResponse<Car>['pagination'];
  bookingsPagination: PaginatedResponse<Booking>['pagination'];
  isLoading: boolean;
  isDashboardLoading: boolean;
  isSaving: boolean;
  error: string | null;
  successMessage: string | null;
}

const initialPagination = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
};

const initialState: AdminState = {
  dashboard: null,
  users: [],
  cars: [],
  bookings: [],
  selectedUser: null,
  selectedBooking: null,
  usersPagination: initialPagination,
  carsPagination: initialPagination,
  bookingsPagination: initialPagination,
  isLoading: false,
  isDashboardLoading: false,
  isSaving: false,
  error: null,
  successMessage: null,
};

export const fetchDashboardStats = createAsyncThunk(
  'admin/fetchDashboard',
  async (_, { rejectWithValue }) => {
    try {
      const response = await adminService.getDashboardStats();
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch dashboard stats');
    }
  }
);

export const fetchUsers = createAsyncThunk(
  'admin/fetchUsers',
  async (filters: UserFilters, { rejectWithValue }) => {
    try {
      const response = await adminService.getUsers(filters);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch users');
    }
  }
);

export const fetchUserById = createAsyncThunk(
  'admin/fetchUserById',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await adminService.getUserById(id);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch user');
    }
  }
);

export const updateUserStatus = createAsyncThunk(
  'admin/updateUserStatus',
  async ({ id, isActive, reason }: { id: string; isActive: boolean; reason?: string }, { rejectWithValue }) => {
    try {
      const response = await adminService.updateUserStatus(id, isActive, reason);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update user status');
    }
  }
);

export const fetchAdminCars = createAsyncThunk(
  'admin/fetchCars',
  async (filters: CarFilters, { rejectWithValue }) => {
    try {
      const response = await adminService.getCars(filters);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch cars');
    }
  }
);

export const updateCarApproval = createAsyncThunk(
  'admin/updateCarApproval',
  async ({ id, approved, reason }: { id: string; approved: boolean; reason?: string }, { rejectWithValue }) => {
    try {
      const response = await adminService.updateCarApproval(id, approved, reason);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update car approval');
    }
  }
);

export const deleteAdminCar = createAsyncThunk(
  'admin/deleteCar',
  async (id: string, { rejectWithValue }) => {
    try {
      await adminService.deleteCar(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to delete car');
    }
  }
);

export const fetchAdminBookings = createAsyncThunk(
  'admin/fetchBookings',
  async (filters: BookingFilters, { rejectWithValue }) => {
    try {
      const response = await adminService.getBookings(filters);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch bookings');
    }
  }
);

export const fetchAdminBookingById = createAsyncThunk(
  'admin/fetchBookingById',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await adminService.getBookingById(id);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch booking');
    }
  }
);

export const updateBookingStatus = createAsyncThunk(
  'admin/updateBookingStatus',
  async ({ id, status, reason }: { id: string; status: string; reason?: string }, { rejectWithValue }) => {
    try {
      const response = await adminService.updateBookingStatus(id, status, reason);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update booking status');
    }
  }
);

const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearSuccessMessage: (state) => {
      state.successMessage = null;
    },
    clearSelectedUser: (state) => {
      state.selectedUser = null;
    },
    clearSelectedBooking: (state) => {
      state.selectedBooking = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Dashboard
      .addCase(fetchDashboardStats.pending, (state) => {
        state.isDashboardLoading = true;
        state.error = null;
      })
      .addCase(fetchDashboardStats.fulfilled, (state, action) => {
        state.isDashboardLoading = false;
        state.dashboard = action.payload;
      })
      .addCase(fetchDashboardStats.rejected, (state, action) => {
        state.isDashboardLoading = false;
        state.error = action.payload as string;
      })
      // Users
      .addCase(fetchUsers.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.isLoading = false;
        state.users = action.payload.data;
        state.usersPagination = action.payload.pagination;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchUserById.fulfilled, (state, action) => {
        state.selectedUser = action.payload;
      })
      .addCase(updateUserStatus.pending, (state) => {
        state.isSaving = true;
      })
      .addCase(updateUserStatus.fulfilled, (state, action) => {
        state.isSaving = false;
        state.successMessage = action.payload.message;
        const updatedUser = action.payload.data;
        if (updatedUser) {
          state.users = state.users.map((u) => (u.id === updatedUser.id ? updatedUser : u));
        }
      })
      .addCase(updateUserStatus.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.payload as string;
      })
      // Cars
      .addCase(fetchAdminCars.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchAdminCars.fulfilled, (state, action) => {
        state.isLoading = false;
        state.cars = action.payload.data;
        state.carsPagination = action.payload.pagination;
      })
      .addCase(fetchAdminCars.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(updateCarApproval.pending, (state) => {
        state.isSaving = true;
      })
      .addCase(updateCarApproval.fulfilled, (state, action) => {
        state.isSaving = false;
        state.successMessage = action.payload.message;
        const updatedCar = action.payload.data;
        state.cars = state.cars.map((c) => (c._id === updatedCar?._id ? updatedCar : c));
      })
      .addCase(updateCarApproval.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.payload as string;
      })
      .addCase(deleteAdminCar.fulfilled, (state, action) => {
        state.cars = state.cars.filter((c) => c._id !== action.payload);
        state.successMessage = 'Car deleted successfully';
      })
      // Bookings
      .addCase(fetchAdminBookings.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchAdminBookings.fulfilled, (state, action) => {
        state.isLoading = false;
        state.bookings = action.payload.data;
        state.bookingsPagination = action.payload.pagination;
      })
      .addCase(fetchAdminBookings.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchAdminBookingById.fulfilled, (state, action) => {
        state.selectedBooking = action.payload;
      })
      .addCase(updateBookingStatus.pending, (state) => {
        state.isSaving = true;
      })
      .addCase(updateBookingStatus.fulfilled, (state, action) => {
        state.isSaving = false;
        state.successMessage = action.payload.message;
        const updatedBooking = action.payload.data;
        state.bookings = state.bookings.map((b) => (b._id === updatedBooking?._id ? updatedBooking : b));
      })
      .addCase(updateBookingStatus.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearError, clearSuccessMessage, clearSelectedUser, clearSelectedBooking } = adminSlice.actions;

// Export aliases for convenience
export const fetchCars = fetchAdminCars;
export const deleteCar = deleteAdminCar;
export const fetchBookings = fetchAdminBookings;

export default adminSlice.reducer;
