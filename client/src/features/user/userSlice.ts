import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import userService, {
  UpdateProfilePayload,
  UploadDocumentPayload,
  WalletResponse,
  TopupWalletPayload,
  UserRatingsResponse,
} from '../../services/user.service';
import { User } from '../../types';

interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

interface UserState {
  profile: User | null;
  wallet: WalletResponse | null;
  ratings: UserRatingsResponse | null;
  isLoading: boolean;
  isUpdating: boolean;
  error: string | null;
  successMessage: string | null;
}

const initialState: UserState = {
  profile: null,
  wallet: null,
  ratings: null,
  isLoading: false,
  isUpdating: false,
  error: null,
  successMessage: null,
};

const withErrorHandling = <T>(fn: () => Promise<T>, rejectWithValue: any) =>
  fn().catch((error) => {
    const message = error.response?.data?.message || error.message || 'Something went wrong';
    return rejectWithValue(message);
  });

export const fetchProfile = createAsyncThunk(
  'user/fetchProfile',
  async (_, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await userService.getProfile();
      return response.data;
    }, rejectWithValue)
);

export const updateProfile = createAsyncThunk(
  'user/updateProfile',
  async (payload: UpdateProfilePayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await userService.updateProfile(payload);
      return response.data;
    }, rejectWithValue)
);

export const uploadDocument = createAsyncThunk(
  'user/uploadDocument',
  async (payload: UploadDocumentPayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await userService.uploadDocument(payload);
      return response.data;
    }, rejectWithValue)
);

export const fetchWallet = createAsyncThunk(
  'user/fetchWallet',
  async (_, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await userService.getWallet();
      return response.data;
    }, rejectWithValue)
);

export const topupWallet = createAsyncThunk(
  'user/topupWallet',
  async (payload: TopupWalletPayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await userService.topupWallet(payload);
      return response.data;
    }, rejectWithValue)
);

export const fetchUserRatings = createAsyncThunk(
  'user/fetchRatings',
  async (_, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await userService.getUserRatings();
      return response.data;
    }, rejectWithValue)
);

export const changePassword = createAsyncThunk(
  'user/changePassword',
  async (payload: ChangePasswordPayload, { rejectWithValue }) =>
    withErrorHandling(async () => {
      const response = await userService.changePassword(payload);
      return response.data;
    }, rejectWithValue)
);

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    clearUserError: (state) => {
      state.error = null;
    },
    clearUserSuccess: (state) => {
      state.successMessage = null;
    },
    resetUserState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      // Fetch Profile
      .addCase(fetchProfile.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchProfile.fulfilled, (state, action) => {
        state.isLoading = false;
        state.profile = action.payload!;
      })
      .addCase(fetchProfile.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })

      // Update Profile
      .addCase(updateProfile.pending, (state) => {
        state.isUpdating = true;
        state.error = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.isUpdating = false;
        state.profile = action.payload!;
        state.successMessage = 'Profile updated successfully!';
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.isUpdating = false;
        state.error = action.payload as string;
      })

      // Upload Document
      .addCase(uploadDocument.pending, (state) => {
        state.isUpdating = true;
        state.error = null;
      })
      .addCase(uploadDocument.fulfilled, (state, action) => {
        state.isUpdating = false;
        if (state.profile) {
          state.profile.verification.kycStatus = action.payload!.kycStatus;
        }
        state.successMessage = 'Document uploaded successfully!';
      })
      .addCase(uploadDocument.rejected, (state, action) => {
        state.isUpdating = false;
        state.error = action.payload as string;
      })

      // Fetch Wallet
      .addCase(fetchWallet.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchWallet.fulfilled, (state, action) => {
        state.isLoading = false;
        state.wallet = action.payload!;
      })
      .addCase(fetchWallet.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })

      // Topup Wallet
      .addCase(topupWallet.pending, (state) => {
        state.isUpdating = true;
        state.error = null;
      })
      .addCase(topupWallet.fulfilled, (state, action) => {
        state.isUpdating = false;
        if (state.wallet) {
          state.wallet.balance = action.payload!.newBalance;
          state.wallet.transactions.unshift({
            ...action.payload!.transaction,
            id: action.payload!.transaction.reference,
            status: 'completed',
          });
        }
        if (state.profile?.wallet) {
          state.profile.wallet.balance = action.payload!.newBalance;
        }
        state.successMessage = `₹${action.payload!.transaction.amount} added to wallet!`;
      })
      .addCase(topupWallet.rejected, (state, action) => {
        state.isUpdating = false;
        state.error = action.payload as string;
      })

      // Fetch Ratings
      .addCase(fetchUserRatings.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchUserRatings.fulfilled, (state, action) => {
        state.isLoading = false;
        state.ratings = action.payload!;
      })
      .addCase(fetchUserRatings.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })

      // Change Password
      .addCase(changePassword.pending, (state) => {
        state.isUpdating = true;
        state.error = null;
      })
      .addCase(changePassword.fulfilled, (state) => {
        state.isUpdating = false;
        state.successMessage = 'Password changed successfully!';
      })
      .addCase(changePassword.rejected, (state, action) => {
        state.isUpdating = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearUserError, clearUserSuccess, resetUserState } = userSlice.actions;
// Export aliases for Profile page compatibility
export const clearError = clearUserError;
export const clearSuccessMessage = clearUserSuccess;
export default userSlice.reducer;
