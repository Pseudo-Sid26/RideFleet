import { createSlice, createAsyncThunk, isRejectedWithValue } from '@reduxjs/toolkit';
import carService, {
  CarFilters,
  CarPayload,
  UpdateAvailabilityPayload,
} from '../../services/car.service';
import { Car, PaginatedResponse } from '../../types';

interface CarState {
  items: Car[];
  ownerItems: Car[];
  selectedCar: Car | null;
  filters: CarFilters;
  pagination: PaginatedResponse<Car>['pagination'];
  isLoading: boolean;
  isOwnerLoading: boolean;
  isSaving: boolean;
  error: string | null;
}

const initialState: CarState = {
  items: [],
  ownerItems: [],
  selectedCar: null,
  filters: {},
  pagination: {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  },
  isLoading: false,
  isOwnerLoading: false,
  isSaving: false,
  error: null,
};

const withErrorHandling = <T>(fn: () => Promise<T>, rejectWithValue: any) =>
  fn().catch((error) => {
    const message = (error.response?.data?.message || error.message || 'Something went wrong') as string;
    return rejectWithValue(message);
  });

export const fetchCars = createAsyncThunk(
  'cars/fetchAll',
  async (filters: CarFilters = {}, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await carService.getCars(filters);
      return { ...response, filters };
    }, rejectWithValue)
);

export const fetchOwnerCars = createAsyncThunk(
  'cars/fetchOwnerCars',
  async (ownerId: string | undefined, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await carService.getOwnerCars(ownerId);
      return response;
    }, rejectWithValue)
);

export const fetchCarById = createAsyncThunk(
  'cars/fetchById',
  async (carId: string, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await carService.getCarById(carId);
      return response.data;
    }, rejectWithValue)
);

export const createCar = createAsyncThunk(
  'cars/create',
  async (payload: CarPayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await carService.createCar(payload);
      return response.data;
    }, rejectWithValue)
);

export const updateCar = createAsyncThunk(
  'cars/update',
  async (
    { carId, payload }: { carId: string; payload: Partial<CarPayload> },
    { rejectWithValue }
  ) =>
    withErrorHandling(async () => {
      const response = await carService.updateCar(carId, payload);
      return response.data;
    }, rejectWithValue)
);

export const updateCarAvailability = createAsyncThunk(
  'cars/updateAvailability',
  async (
    { carId, payload }: { carId: string; payload: UpdateAvailabilityPayload },
    { rejectWithValue }
  ) =>
    withErrorHandling(async () => {
      const response = await carService.updateAvailability(carId, payload);
      return response.data;
    }, rejectWithValue)
);

export const deleteCar = createAsyncThunk(
  'cars/delete',
  async (carId: string, { rejectWithValue }) =>
    withErrorHandling(async () => {
      await carService.deleteCar(carId);
      return carId;
    }, rejectWithValue)
);

const carSlice = createSlice({
  name: 'cars',
  initialState,
  reducers: {
    clearSelectedCar: (state) => {
      state.selectedCar = null;
    },
    setFilters: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCars.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchCars.fulfilled, (state, action) => {
        state.isLoading = false;
        state.items = action.payload.data;
        state.pagination = action.payload.pagination;
        state.filters = action.payload.filters;
      })
      .addCase(fetchCars.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchOwnerCars.pending, (state) => {
        state.isOwnerLoading = true;
        state.error = null;
      })
      .addCase(fetchOwnerCars.fulfilled, (state, action) => {
        state.isOwnerLoading = false;
        state.ownerItems = Array.isArray(action.payload.data)
          ? action.payload.data
          : (action.payload as unknown as Car[]);
      })
      .addCase(fetchOwnerCars.rejected, (state, action) => {
        state.isOwnerLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchCarById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchCarById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.selectedCar = action.payload;
      })
      .addCase(fetchCarById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(createCar.pending, (state) => {
        state.isSaving = true;
        state.error = null;
      })
      .addCase(createCar.fulfilled, (state, action) => {
        state.isSaving = false;
        state.ownerItems.unshift(action.payload);
      })
      .addCase(createCar.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.payload as string;
      })
      .addCase(updateCar.pending, (state) => {
        state.isSaving = true;
        state.error = null;
      })
      .addCase(updateCar.fulfilled, (state, action) => {
        state.isSaving = false;
        state.ownerItems = state.ownerItems.map((car) =>
          car._id === action.payload._id ? action.payload : car
        );
        state.items = state.items.map((car) => (car._id === action.payload._id ? action.payload : car));
        if (state.selectedCar?._id === action.payload._id) {
          state.selectedCar = action.payload;
        }
      })
      .addCase(updateCar.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.payload as string;
      })
      .addCase(updateCarAvailability.fulfilled, (state, action) => {
        state.ownerItems = state.ownerItems.map((car) =>
          car._id === action.payload._id ? action.payload : car
        );
        if (state.selectedCar?._id === action.payload._id) {
          state.selectedCar = action.payload;
        }
      })
      .addCase(deleteCar.fulfilled, (state, action) => {
        state.ownerItems = state.ownerItems.filter((car) => car._id !== action.payload);
        state.items = state.items.filter((car) => car._id !== action.payload);
        if (state.selectedCar?._id === action.payload) {
          state.selectedCar = null;
        }
      })
      .addMatcher(isRejectedWithValue, (state, action) => {
        if (action.type.startsWith('cars/')) {
          state.error = action.payload as string;
        }
      });
  },
});

export const { clearSelectedCar, setFilters } = carSlice.actions;
export default carSlice.reducer;
