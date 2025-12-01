import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Card,
  CardContent,
  Grid,
  Button,
  IconButton,
  CircularProgress,
  Alert,
  Divider,
  Stack,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PersonPinCircleIcon from '@mui/icons-material/PersonPinCircle';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import trackingService, { TrackingData } from '../services/tracking.service';

const driverStatuses = [
  { value: 'not-started', label: 'Not Started', icon: <PlayArrowIcon /> },
  { value: 'heading-to-pickup', label: 'Heading to Pickup', icon: <DirectionsCarIcon /> },
  { value: 'at-pickup', label: 'At Pickup', icon: <PersonPinCircleIcon /> },
  { value: 'on-trip', label: 'On Trip', icon: <LocalShippingIcon /> },
  { value: 'at-destination', label: 'At Destination', icon: <CheckCircleIcon /> },
];

const OwnerTripManagement: React.FC = () => {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();

  const [trackingData, setTrackingData] = useState<TrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [currentPosition, setCurrentPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [watchId, setWatchId] = useState<number | null>(null);

  // Fetch tracking data
  const fetchTrackingData = useCallback(async () => {
    if (!bookingId) return;

    try {
      setLoading(true);
      const data = await trackingService.getTrackingData(bookingId);
      setTrackingData(data);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load tracking data');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    fetchTrackingData();
  }, [fetchTrackingData]);

  // Start watching location
  const startLocationTracking = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser');
      return;
    }

    const id = navigator.geolocation.watchPosition(
      (position) => {
        setCurrentPosition({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (err) => {
        console.error('Geolocation error:', err);
        setError('Unable to get your location. Please enable location services.');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );

    setWatchId(id);
  };

  // Stop watching location
  const stopLocationTracking = () => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      setWatchId(null);
    }
  };

  useEffect(() => {
    return () => {
      stopLocationTracking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update driver status
  const handleStatusChange = async (newStatus: string) => {
    if (!bookingId || !newStatus) return;

    try {
      setUpdating(true);
      await trackingService.updateDriverStatus(
        bookingId,
        newStatus,
        currentPosition || undefined
      );

      setTrackingData((prev) =>
        prev
          ? {
              ...prev,
              tracking: { ...prev.tracking, driverStatus: newStatus as any },
            }
          : null
      );

      setSuccess(`Status updated to: ${driverStatuses.find(s => s.value === newStatus)?.label}`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  // Send location update
  const sendLocationUpdate = async () => {
    if (!bookingId || !currentPosition) {
      setError('No location available. Start location tracking first.');
      return;
    }

    try {
      setUpdating(true);
      await trackingService.updateLocation(bookingId, {
        latitude: currentPosition.latitude,
        longitude: currentPosition.longitude,
        speed: 0, // Could get from geolocation if available
      });

      setSuccess('Location updated successfully');
      setTimeout(() => setSuccess(null), 3000);
      fetchTrackingData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update location');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error && !trackingData) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
        <Button variant="contained" onClick={() => navigate(-1)}>
          Go Back
        </Button>
      </Box>
    );
  }

  if (!trackingData) return null;

  const { tripDetails, tracking } = trackingData;

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <IconButton onClick={() => navigate(-1)} sx={{ mr: 2 }}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h5" fontWeight={600}>
          Trip Management
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      {/* Booking Info */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Booking: {trackingData.bookingNumber}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <LocationOnIcon color="success" />
            <Box sx={{ width: 2, height: 30, bgcolor: 'grey.300', my: 0.5 }} />
            <LocationOnIcon color="error" />
          </Box>
          <Box>
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary">
                PICKUP
              </Typography>
              <Typography variant="body2" fontWeight={500}>
                {tripDetails.pickupLocation.address}, {tripDetails.pickupLocation.city}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">
                DROP-OFF
              </Typography>
              <Typography variant="body2" fontWeight={500}>
                {tripDetails.dropLocation.address}, {tripDetails.dropLocation.city}
              </Typography>
            </Box>
          </Box>
        </Box>
      </Paper>

      <Grid container spacing={3}>
        {/* Status Control */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Driver Status
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Update your current status to keep the passenger informed
              </Typography>

              <Stack spacing={1}>
                {driverStatuses.map((status) => (
                  <Button
                    key={status.value}
                    variant={tracking.driverStatus === status.value ? 'contained' : 'outlined'}
                    color={tracking.driverStatus === status.value ? 'primary' : 'inherit'}
                    startIcon={status.icon}
                    onClick={() => handleStatusChange(status.value)}
                    disabled={updating}
                    fullWidth
                    sx={{ justifyContent: 'flex-start', py: 1.5 }}
                  >
                    {status.label}
                  </Button>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Location Tracking */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Location Tracking
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Share your live location with the passenger
              </Typography>

              <Box sx={{ mb: 3 }}>
                {watchId !== null ? (
                  <Alert severity="success" icon={<GpsFixedIcon />}>
                    Location tracking active
                    {currentPosition && (
                      <Typography variant="caption" display="block">
                        Lat: {currentPosition.latitude.toFixed(6)}, Lng:{' '}
                        {currentPosition.longitude.toFixed(6)}
                      </Typography>
                    )}
                  </Alert>
                ) : (
                  <Alert severity="info">
                    Location tracking is not active. Start tracking to share your location.
                  </Alert>
                )}
              </Box>

              <Stack spacing={2}>
                {watchId === null ? (
                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={<GpsFixedIcon />}
                    onClick={startLocationTracking}
                    fullWidth
                  >
                    Start Location Tracking
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="contained"
                      color="success"
                      startIcon={<LocationOnIcon />}
                      onClick={sendLocationUpdate}
                      disabled={updating || !currentPosition}
                      fullWidth
                    >
                      {updating ? 'Sending...' : 'Send Location Update'}
                    </Button>
                    <Button
                      variant="outlined"
                      color="error"
                      onClick={stopLocationTracking}
                      fullWidth
                    >
                      Stop Tracking
                    </Button>
                  </>
                )}
              </Stack>

              <Divider sx={{ my: 3 }} />

              <Box>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Distance Covered
                </Typography>
                <Typography variant="h4" fontWeight={600} color="primary">
                  {tracking.distanceCovered?.toFixed(1) || 0} km
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  of {tripDetails.estimatedDistance} km estimated
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Quick Actions */}
      <Paper sx={{ p: 3, mt: 3 }}>
        <Typography variant="h6" gutterBottom>
          Quick Actions
        </Typography>
        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            onClick={() => navigate(`/tracking/${bookingId}`)}
          >
            View Passenger's View
          </Button>
          <Button
            variant="outlined"
            onClick={() =>
              window.open(
                `tel:${trackingData.driver?.phone || ''}`,
                '_self'
              )
            }
          >
            Call Passenger
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
};

export default OwnerTripManagement;
