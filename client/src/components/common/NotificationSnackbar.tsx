import React from 'react';
import { Snackbar, Alert, AlertTitle, IconButton } from '@mui/material';
import { Close } from '@mui/icons-material';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { RootState } from '../../store';
import { closeSnackbar, Notification } from '../../features/notifications/notificationSlice';

const getSeverity = (type: Notification['type']): 'success' | 'error' | 'warning' | 'info' => {
  switch (type) {
    case 'booking_confirmed':
    case 'payment_received':
    case 'trip_completed':
    case 'success':
      return 'success';
    case 'booking_rejected':
    case 'booking_cancelled':
    case 'error':
      return 'error';
    case 'warning':
      return 'warning';
    default:
      return 'info';
  }
};

const NotificationSnackbar: React.FC = () => {
  const dispatch = useAppDispatch();
  const { snackbar } = useAppSelector((state: RootState) => state.notifications);

  const handleClose = (_event?: React.SyntheticEvent | Event, reason?: string) => {
    if (reason === 'clickaway') {
      return;
    }
    dispatch(closeSnackbar());
  };

  if (!snackbar.notification) {
    return null;
  }

  return (
    <Snackbar
      open={snackbar.open}
      autoHideDuration={6000}
      onClose={handleClose}
      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      sx={{ mt: 8 }}
    >
      <Alert
        severity={getSeverity(snackbar.notification.type)}
        onClose={handleClose}
        sx={{ minWidth: 300, maxWidth: 400 }}
        action={
          <IconButton size="small" color="inherit" onClick={handleClose}>
            <Close fontSize="small" />
          </IconButton>
        }
      >
        <AlertTitle>{snackbar.notification.title}</AlertTitle>
        {snackbar.notification.message}
      </Alert>
    </Snackbar>
  );
};

export default NotificationSnackbar;
