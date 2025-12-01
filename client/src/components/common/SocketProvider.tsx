import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import socketService, { Notification } from '../../services/socket.service';
import { addNotification } from '../../features/notifications/notificationSlice';
import NotificationSnackbar from './NotificationSnackbar';

interface SocketProviderProps {
  children: React.ReactNode;
}

const SocketProvider: React.FC<SocketProviderProps> = ({ children }) => {
  const dispatch = useDispatch();
  const { isAuthenticated, token } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let authErrorUnsubscribe: (() => void) | undefined;

    if (isAuthenticated && token) {
      // Connect to socket server
      socketService.connect(token).catch((error) => {
        // Handle connection errors silently - the socket service handles retries
        console.warn('Socket connection failed:', error.message);
      });

      // Listen for auth errors (token expired/invalid)
      authErrorUnsubscribe = socketService.on('auth_error', (data: { type: string }) => {
        console.warn('Socket auth error:', data.type);
        // The token might be expired - the API interceptor will handle logout if needed
      });

      // Listen for notifications using the 'on' method
      unsubscribe = socketService.on('notification', (notification: Notification) => {
        dispatch(addNotification({
          type: notification.type,
          title: notification.title,
          message: notification.message,
          data: notification.data,
          timestamp: new Date().toISOString(),
        }));
      });
    } else {
      // Disconnect when logged out
      socketService.disconnect();
    }

    // Cleanup on unmount
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      if (authErrorUnsubscribe) {
        authErrorUnsubscribe();
      }
      socketService.disconnect();
    };
  }, [isAuthenticated, token, dispatch]);

  return (
    <>
      {children}
      <NotificationSnackbar />
    </>
  );
};

export default SocketProvider;
