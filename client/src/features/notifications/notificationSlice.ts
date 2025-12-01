import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface Notification {
  id: string;
  type: 'booking_request' | 'booking_confirmed' | 'booking_rejected' | 'booking_cancelled' |
        'payment_received' | 'trip_started' | 'trip_completed' | 'message' | 'system' | 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  data?: any;
  timestamp: Date | string;
  read: boolean;
}

interface NotificationState {
  items: Notification[];
  unreadCount: number;
  isConnected: boolean;
  snackbar: {
    open: boolean;
    notification: Notification | null;
  };
}

const initialState: NotificationState = {
  items: [],
  unreadCount: 0,
  isConnected: false,
  snackbar: {
    open: false,
    notification: null,
  },
};

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addNotification: (state, action: PayloadAction<Omit<Notification, 'id' | 'read'>>) => {
      const notification: Notification = {
        ...action.payload,
        id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        read: false,
      };
      state.items.unshift(notification);
      state.unreadCount += 1;
      
      // Limit to last 50 notifications
      if (state.items.length > 50) {
        state.items = state.items.slice(0, 50);
      }

      // Show snackbar
      state.snackbar = {
        open: true,
        notification,
      };
    },
    markAsRead: (state, action: PayloadAction<string>) => {
      const notification = state.items.find((n) => n.id === action.payload);
      if (notification && !notification.read) {
        notification.read = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },
    markAllAsRead: (state) => {
      state.items.forEach((n) => {
        n.read = true;
      });
      state.unreadCount = 0;
    },
    removeNotification: (state, action: PayloadAction<string>) => {
      const index = state.items.findIndex((n) => n.id === action.payload);
      if (index !== -1) {
        if (!state.items[index].read) {
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
        state.items.splice(index, 1);
      }
    },
    clearAllNotifications: (state) => {
      state.items = [];
      state.unreadCount = 0;
    },
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.isConnected = action.payload;
    },
    closeSnackbar: (state) => {
      state.snackbar.open = false;
    },
  },
});

export const {
  addNotification,
  markAsRead,
  markAllAsRead,
  removeNotification,
  clearAllNotifications,
  setConnected,
  closeSnackbar,
} = notificationSlice.actions;

export default notificationSlice.reducer;
