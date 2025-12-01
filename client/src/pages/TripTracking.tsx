import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Card,
  CardContent,
  Grid,
  Chip,
  Avatar,
  Divider,
  IconButton,
  Button,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  CircularProgress,
  Alert,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Fab,
  Snackbar,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import PersonIcon from '@mui/icons-material/Person';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import SpeedIcon from '@mui/icons-material/Speed';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PhoneIcon from '@mui/icons-material/Phone';
import RouteIcon from '@mui/icons-material/Route';
import RefreshIcon from '@mui/icons-material/Refresh';
import SosIcon from '@mui/icons-material/Sos';
import WarningIcon from '@mui/icons-material/Warning';
import trackingService, { TrackingData } from '../services/tracking.service';
import socketService from '../services/socket.service';
import { LiveTrackingMap } from '../components/common/MapComponents';
import { triggerSOS, getSOSStatus, SOSAlert } from '../services/sos.service';

const driverStatusLabels: Record<string, string> = {
  'not-started': 'Not Started',
  'heading-to-pickup': 'Heading to Pickup',
  'at-pickup': 'At Pickup Location',
  'on-trip': 'On Trip',
  'at-destination': 'At Destination',
};

const driverStatusColors: Record<string, 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'info'> = {
  'not-started': 'default',
  'heading-to-pickup': 'info',
  'at-pickup': 'warning',
  'on-trip': 'primary',
  'at-destination': 'success',
};

const TripTracking: React.FC = () => {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();
  
  const [trackingData, setTrackingData] = useState<TrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveLocation, setLiveLocation] = useState<{ latitude: number; longitude: number; speed: number } | null>(null);
  
  // SOS State
  const [sosDialogOpen, setSOSDialogOpen] = useState(false);
  const [sosType, setSOSType] = useState<string>('other');
  const [sosDescription, setSOSDescription] = useState('');
  const [sosLoading, setSOSLoading] = useState(false);
  const [activeSOSAlert, setActiveSOSAlert] = useState<SOSAlert | null>(null);
  const [sosSnackbar, setSOSSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    severity: 'info',
  });

  // Fetch initial tracking data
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

  // Check for existing SOS alerts
  useEffect(() => {
    const checkSOSStatus = async () => {
      if (!bookingId) return;
      try {
        const response = await getSOSStatus(bookingId);
        if (response.data && ['active', 'responding'].includes(response.data.status)) {
          setActiveSOSAlert(response.data);
        }
      } catch (err) {
        // No active SOS, which is fine
      }
    };
    checkSOSStatus();
  }, [bookingId]);

  // Set up socket listeners for real-time updates
  useEffect(() => {
    if (!bookingId) return;

    // Join booking room
    socketService.joinBookingRoom(bookingId);

    // Listen for location updates
    const unsubLocation = socketService.on('location_update', (data) => {
      if (data.bookingId === bookingId) {
        setLiveLocation({
          latitude: data.location.latitude,
          longitude: data.location.longitude,
          speed: data.location.speed || 0,
        });
        
        // Update tracking data with new distance
        setTrackingData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tracking: {
              ...prev.tracking,
              liveLocation: {
                coordinates: [data.location.longitude, data.location.latitude],
              },
              speed: data.location.speed || 0,
              distanceCovered: data.distanceCovered || prev.tracking.distanceCovered,
              driverStatus: data.driverStatus || prev.tracking.driverStatus,
            },
          };
        });
      }
    });

    // Listen for driver status updates
    const unsubStatus = socketService.on('driver_status_update', (data) => {
      if (data.bookingId === bookingId) {
        setTrackingData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tracking: {
              ...prev.tracking,
              driverStatus: data.driverStatus,
            },
          };
        });
      }
    });

    // Listen for SOS resolution
    const unsubSOSResolved = socketService.on('sos_resolved', (data) => {
      setActiveSOSAlert(null);
      setSOSSnackbar({
        open: true,
        message: data.message || 'Your SOS alert has been resolved',
        severity: 'info',
      });
    });

    // Cleanup
    return () => {
      socketService.leaveBookingRoom(bookingId);
      unsubLocation();
      unsubStatus();
      unsubSOSResolved();
    };
  }, [bookingId]);

  // Handle SOS trigger
  const handleTriggerSOS = async () => {
    if (!bookingId) return;

    setSOSLoading(true);
    try {
      // Get current location
      const location = await new Promise<{ lat: number; lng: number; address?: string }>((resolve, reject) => {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            async (position) => {
              const { latitude, longitude } = position.coords;
              // Try to get address from coordinates
              try {
                const response = await fetch(
                  `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
                );
                const data = await response.json();
                resolve({
                  lat: latitude,
                  lng: longitude,
                  address: data.display_name || undefined,
                });
              } catch {
                resolve({ lat: latitude, lng: longitude });
              }
            },
            () => {
              // Fallback to tracked location if geolocation fails
              if (liveLocation) {
                resolve({ lat: liveLocation.latitude, lng: liveLocation.longitude });
              } else if (trackingData?.tracking.liveLocation) {
                resolve({
                  lat: trackingData.tracking.liveLocation.coordinates[1],
                  lng: trackingData.tracking.liveLocation.coordinates[0],
                });
              } else {
                reject(new Error('Unable to get location'));
              }
            },
            { enableHighAccuracy: true, timeout: 10000 }
          );
        } else {
          reject(new Error('Geolocation not supported'));
        }
      });

      const response = await triggerSOS({
        bookingId,
        location,
        type: sosType as any,
        description: sosDescription || undefined,
      });

      setActiveSOSAlert({ ...response.data, status: 'active' } as SOSAlert);
      setSOSDialogOpen(false);
      setSOSSnackbar({
        open: true,
        message: 'SOS alert sent! Help is on the way. Your emergency contacts and admin have been notified.',
        severity: 'success',
      });
    } catch (err: any) {
      setSOSSnackbar({
        open: true,
        message: err.response?.data?.message || 'Failed to send SOS. Please try again or call emergency services directly.',
        severity: 'error',
      });
    } finally {
      setSOSLoading(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !trackingData) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {error || 'Tracking data not available'}
        </Alert>
        <Button variant="contained" onClick={() => navigate(-1)}>
          Go Back
        </Button>
      </Box>
    );
  }

  const { tripDetails, driver, car, tracking, timeline } = trackingData;
  const currentLocation = liveLocation || {
    latitude: tracking.liveLocation.coordinates[1],
    longitude: tracking.liveLocation.coordinates[0],
    speed: tracking.speed,
  };

  // Calculate progress percentage
  const progressSteps = ['not-started', 'heading-to-pickup', 'at-pickup', 'on-trip', 'at-destination'];
  const currentStepIndex = progressSteps.indexOf(tracking.driverStatus);
  const progressPercent = ((currentStepIndex + 1) / progressSteps.length) * 100;

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <IconButton onClick={() => navigate(-1)} sx={{ mr: 2 }}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h5" fontWeight={600}>
          Live Trip Tracking
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        <IconButton onClick={fetchTrackingData} title="Refresh">
          <RefreshIcon />
        </IconButton>
      </Box>

      {/* Booking Number & Status */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="body2" color="text.secondary">
              Booking Number
            </Typography>
            <Typography variant="h6" fontWeight={600}>
              {trackingData.bookingNumber}
            </Typography>
          </Box>
          <Chip
            label={driverStatusLabels[tracking.driverStatus]}
            color={driverStatusColors[tracking.driverStatus]}
            size="medium"
            sx={{ fontSize: '0.95rem', py: 2 }}
          />
        </Box>
        <Box sx={{ mt: 2 }}>
          <LinearProgress 
            variant="determinate" 
            value={progressPercent} 
            sx={{ height: 8, borderRadius: 4 }}
          />
        </Box>
      </Paper>

      <Grid container spacing={3}>
        {/* Map Placeholder / Location Info */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <LocationOnIcon color="primary" />
              Live Location
            </Typography>
            
            {/* Live Tracking Map */}
            <Box sx={{ mb: 2 }}>
              <LiveTrackingMap
                pickupLocation={{
                  lat: tripDetails.pickupLocation.coordinates[1],
                  lng: tripDetails.pickupLocation.coordinates[0],
                  address: tripDetails.pickupLocation.address,
                }}
                dropLocation={{
                  lat: tripDetails.dropLocation.coordinates[1],
                  lng: tripDetails.dropLocation.coordinates[0],
                  address: tripDetails.dropLocation.address,
                }}
                driverLocation={
                  currentLocation.latitude !== 0 && currentLocation.longitude !== 0
                    ? { lat: currentLocation.latitude, lng: currentLocation.longitude }
                    : undefined
                }
                driverStatus={driverStatusLabels[tracking.driverStatus]}
              />
            </Box>

            {/* Location Stats */}
            <Grid container spacing={2}>
              <Grid size={{ xs: 6, sm: 3 }}>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'grey.50', borderRadius: 2 }}>
                  <SpeedIcon color="primary" />
                  <Typography variant="h6">{currentLocation.speed.toFixed(0)} km/h</Typography>
                  <Typography variant="caption" color="text.secondary">Current Speed</Typography>
                </Box>
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'grey.50', borderRadius: 2 }}>
                  <RouteIcon color="primary" />
                  <Typography variant="h6">{tracking.distanceCovered.toFixed(1)} km</Typography>
                  <Typography variant="caption" color="text.secondary">Distance Covered</Typography>
                </Box>
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'grey.50', borderRadius: 2 }}>
                  <RouteIcon color="secondary" />
                  <Typography variant="h6">{tripDetails.estimatedDistance} km</Typography>
                  <Typography variant="caption" color="text.secondary">Total Distance</Typography>
                </Box>
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'grey.50', borderRadius: 2 }}>
                  <AccessTimeIcon color="primary" />
                  <Typography variant="h6">{Math.round(tripDetails.estimatedDuration / 60)} min</Typography>
                  <Typography variant="caption" color="text.secondary">Est. Duration</Typography>
                </Box>
              </Grid>
            </Grid>
          </Paper>

          {/* Route Details */}
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Route Details
            </Typography>
            
            <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <LocationOnIcon color="success" />
                <Box sx={{ width: 2, height: 40, bgcolor: 'grey.300', my: 0.5 }} />
                <LocationOnIcon color="error" />
              </Box>
              <Box sx={{ flex: 1 }}>
                <Box sx={{ mb: 3 }}>
                  <Typography variant="caption" color="text.secondary">PICKUP</Typography>
                  <Typography variant="body1" fontWeight={500}>
                    {tripDetails.pickupLocation.address}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {tripDetails.pickupLocation.city}, {tripDetails.pickupLocation.state}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">DROP-OFF</Typography>
                  <Typography variant="body1" fontWeight={500}>
                    {tripDetails.dropLocation.address}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {tripDetails.dropLocation.city}, {tripDetails.dropLocation.state}
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Paper>
        </Grid>

        {/* Sidebar - Driver & Timeline */}
        <Grid size={{ xs: 12, md: 4 }}>
          {/* Driver Card */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Driver Details
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                <Avatar sx={{ width: 60, height: 60, bgcolor: 'primary.main' }}>
                  {driver.photo ? (
                    <img src={driver.photo} alt={driver.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <PersonIcon fontSize="large" />
                  )}
                </Avatar>
                <Box>
                  <Typography variant="body1" fontWeight={600}>
                    {driver.name}
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<PhoneIcon />}
                    href={`tel:${driver.phone}`}
                    sx={{ mt: 0.5 }}
                  >
                    {driver.phone}
                  </Button>
                </Box>
              </Box>
              <Divider sx={{ my: 2 }} />
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <DirectionsCarIcon color="primary" />
                <Box>
                  <Typography variant="body2" fontWeight={500}>
                    {car.details.make} {car.details.model}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {car.details.registrationNumber}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Trip Timeline
              </Typography>
              <Stepper orientation="vertical" activeStep={timeline.length - 1}>
                {timeline.map((item, index) => (
                  <Step key={index} completed>
                    <StepLabel>
                      <Typography variant="body2" fontWeight={500}>
                        {item.note || item.status}
                      </Typography>
                    </StepLabel>
                    <StepContent>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(item.timestamp).toLocaleString()}
                      </Typography>
                    </StepContent>
                  </Step>
                ))}
              </Stepper>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* SOS Floating Button */}
      <Fab
        color="error"
        aria-label="SOS"
        onClick={() => setSOSDialogOpen(true)}
        disabled={!!activeSOSAlert}
        sx={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          width: 80,
          height: 80,
          animation: activeSOSAlert ? 'pulse 2s infinite' : 'none',
          '@keyframes pulse': {
            '0%': { boxShadow: '0 0 0 0 rgba(211, 47, 47, 0.7)' },
            '70%': { boxShadow: '0 0 0 15px rgba(211, 47, 47, 0)' },
            '100%': { boxShadow: '0 0 0 0 rgba(211, 47, 47, 0)' },
          },
        }}
      >
        <SosIcon sx={{ fontSize: 40 }} />
      </Fab>

      {/* Active SOS Alert Banner */}
      {activeSOSAlert && (
        <Alert
          severity="warning"
          icon={<WarningIcon />}
          sx={{
            position: 'fixed',
            bottom: 120,
            right: 24,
            left: 24,
            maxWidth: 400,
            marginLeft: 'auto',
            zIndex: 1000,
          }}
        >
          <Typography variant="body2" fontWeight={600}>
            SOS Alert Active
          </Typography>
          <Typography variant="caption">
            Status: {activeSOSAlert.status === 'active' ? 'Waiting for response' : 'Help is responding'}
          </Typography>
        </Alert>
      )}

      {/* SOS Confirmation Dialog */}
      <Dialog 
        open={sosDialogOpen} 
        onClose={() => !sosLoading && setSOSDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ bgcolor: 'error.main', color: 'white', display: 'flex', alignItems: 'center', gap: 1 }}>
          <SosIcon />
          Emergency SOS Alert
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Alert severity="warning" sx={{ mb: 3 }}>
            <Typography variant="body2">
              This will immediately notify your emergency contacts, the car owner, and our support team with your current location.
            </Typography>
          </Alert>

          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Type of Emergency</InputLabel>
            <Select
              value={sosType}
              label="Type of Emergency"
              onChange={(e) => setSOSType(e.target.value)}
            >
              <MenuItem value="accident">🚗 Accident</MenuItem>
              <MenuItem value="breakdown">🔧 Vehicle Breakdown</MenuItem>
              <MenuItem value="medical">🏥 Medical Emergency</MenuItem>
              <MenuItem value="harassment">⚠️ Harassment / Safety Concern</MenuItem>
              <MenuItem value="theft">🚨 Theft</MenuItem>
              <MenuItem value="other">📞 Other Emergency</MenuItem>
            </Select>
          </FormControl>

          <TextField
            fullWidth
            multiline
            rows={3}
            label="Additional Details (Optional)"
            placeholder="Describe your emergency situation..."
            value={sosDescription}
            onChange={(e) => setSOSDescription(e.target.value)}
          />

          <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.100', borderRadius: 1 }}>
            <Typography variant="caption" color="text.secondary">
              📍 Your current location will be automatically shared
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button 
            onClick={() => setSOSDialogOpen(false)} 
            disabled={sosLoading}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleTriggerSOS}
            disabled={sosLoading}
            startIcon={sosLoading ? <CircularProgress size={20} color="inherit" /> : <SosIcon />}
          >
            {sosLoading ? 'Sending Alert...' : 'Send SOS Alert'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={sosSnackbar.open}
        autoHideDuration={6000}
        onClose={() => setSOSSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert 
          onClose={() => setSOSSnackbar((prev) => ({ ...prev, open: false }))} 
          severity={sosSnackbar.severity}
          sx={{ width: '100%' }}
        >
          {sosSnackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default TripTracking;
