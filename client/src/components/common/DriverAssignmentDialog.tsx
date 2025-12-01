import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  Avatar,
  Chip,
  CircularProgress,
  Alert,
  Rating,
  Divider,
  IconButton,
  Skeleton,
} from '@mui/material';
import {
  Close as CloseIcon,
  Person as PersonIcon,
  DirectionsCar as CarIcon,
} from '@mui/icons-material';
import { driverService } from '../../services/driver.service';

interface AvailableDriver {
  _id: string;
  personalInfo: {
    firstName: string;
    lastName: string;
    phone: string;
    photo?: string;
  };
  license: {
    type: string;
  };
  ratings: {
    average: number;
  };
  stats: {
    totalTrips: number;
  };
  experience: {
    vehicleTypes: string[];
  };
}

interface DriverAssignmentDialogProps {
  open: boolean;
  onClose: () => void;
  booking: {
    _id: string;
    bookingNumber: string;
    tripDetails: {
      type: string;
      pickupLocation: { city: string };
      dropLocation: { city: string };
      pickupDateTime: string;
    };
    driver?: {
      name: string;
      phone: string;
    };
  } | null;
  onSuccess: () => void;
}

const DriverAssignmentDialog: React.FC<DriverAssignmentDialogProps> = ({
  open,
  onClose,
  booking,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [drivers, setDrivers] = useState<AvailableDriver[]>([]);

  useEffect(() => {
    if (open && booking) {
      fetchAvailableDrivers();
    }
  }, [open, booking]);

  const fetchAvailableDrivers = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await driverService.getAvailableDrivers();
      if (response.success) {
        setDrivers(response.data);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch available drivers');
    } finally {
      setLoading(false);
    }
  };

  const handleAssignDriver = async (driverId: string) => {
    if (!booking) return;
    
    setAssigning(driverId);
    setError('');
    try {
      await driverService.assignToBooking(driverId, booking._id);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to assign driver');
    } finally {
      setAssigning(null);
    }
  };

  const handleRemoveDriver = async () => {
    if (!booking) return;
    
    setAssigning('removing');
    setError('');
    try {
      await driverService.removeFromBooking(booking._id);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to remove driver');
    } finally {
      setAssigning(null);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h6">Assign Driver</Typography>
            {booking && (
              <Typography variant="body2" color="text.secondary">
                {booking.tripDetails.pickupLocation.city} → {booking.tripDetails.dropLocation.city}
              </Typography>
            )}
          </Box>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Current Driver Section */}
        {booking?.driver?.name && (
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Currently Assigned
            </Typography>
            <Box
              sx={{
                p: 2,
                bgcolor: 'success.light',
                borderRadius: 2,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Box display="flex" alignItems="center" gap={2}>
                <Avatar sx={{ bgcolor: 'success.main' }}>
                  <PersonIcon />
                </Avatar>
                <Box>
                  <Typography fontWeight="medium">{booking.driver.name}</Typography>
                  <Typography variant="body2">{booking.driver.phone}</Typography>
                </Box>
              </Box>
              <Button
                variant="outlined"
                color="error"
                size="small"
                onClick={handleRemoveDriver}
                disabled={assigning === 'removing'}
              >
                {assigning === 'removing' ? <CircularProgress size={20} /> : 'Remove'}
              </Button>
            </Box>
            <Divider sx={{ mt: 2 }} />
          </Box>
        )}

        {/* Available Drivers List */}
        <Typography variant="subtitle2" color="text.secondary" gutterBottom>
          Available Drivers ({drivers.length})
        </Typography>

        {loading ? (
          <Box>
            {[1, 2, 3].map((i) => (
              <Box key={i} sx={{ display: 'flex', gap: 2, mb: 2 }}>
                <Skeleton variant="circular" width={50} height={50} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="60%" />
                  <Skeleton variant="text" width="40%" />
                </Box>
              </Box>
            ))}
          </Box>
        ) : drivers.length === 0 ? (
          <Box textAlign="center" py={4}>
            <PersonIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
            <Typography color="text.secondary">
              No available drivers at the moment
            </Typography>
            <Typography variant="body2" color="text.secondary">
              All drivers are either busy or off-duty
            </Typography>
          </Box>
        ) : (
          <List>
            {drivers.map((driver) => (
              <ListItem
                key={driver._id}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2,
                  mb: 1,
                }}
              >
                <ListItemAvatar>
                  <Avatar
                    src={driver.personalInfo.photo}
                    sx={{ width: 50, height: 50 }}
                  >
                    {driver.personalInfo.firstName[0]}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={
                    <Box display="flex" alignItems="center" gap={1}>
                      <Typography fontWeight="medium">
                        {driver.personalInfo.firstName} {driver.personalInfo.lastName}
                      </Typography>
                      <Chip
                        label={driver.license.type}
                        size="small"
                        variant="outlined"
                      />
                    </Box>
                  }
                  secondary={
                    <Box>
                      <Box display="flex" alignItems="center" gap={1} mt={0.5}>
                        <Rating
                          value={driver.ratings.average}
                          precision={0.1}
                          size="small"
                          readOnly
                        />
                        <Typography variant="body2" color="text.secondary">
                          {driver.ratings.average.toFixed(1)}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          • {driver.stats.totalTrips} trips
                        </Typography>
                      </Box>
                      {driver.experience?.vehicleTypes?.length > 0 && (
                        <Box display="flex" gap={0.5} mt={0.5} flexWrap="wrap">
                          {driver.experience.vehicleTypes.slice(0, 3).map((type) => (
                            <Chip
                              key={type}
                              icon={<CarIcon fontSize="small" />}
                              label={type}
                              size="small"
                              sx={{ fontSize: '0.7rem' }}
                            />
                          ))}
                        </Box>
                      )}
                    </Box>
                  }
                />
                <ListItemSecondaryAction>
                  <Button
                    variant="contained"
                    size="small"
                    onClick={() => handleAssignDriver(driver._id)}
                    disabled={!!assigning}
                  >
                    {assigning === driver._id ? (
                      <CircularProgress size={20} />
                    ) : (
                      'Assign'
                    )}
                  </Button>
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default DriverAssignmentDialog;
