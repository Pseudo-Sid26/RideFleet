import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  Chip,
  Divider,
  Alert,
  CircularProgress,
  ImageList,
  ImageListItem,
  Card,
  CardContent,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  ArrowBack,
  LocalGasStation,
  AirlineSeatReclineNormal,
  Settings,
  CalendarMonth,
  LocationOn,
  CheckCircle,
  DirectionsCar,
  AcUnit,
  MusicNote,
  Wifi,
  ChildCare,
  MedicalServices,
  GpsFixed,
} from '@mui/icons-material';
import { RootState } from '../store';
import { useAppDispatch, useAppSelector } from '../hooks';
import { fetchCarById, clearSelectedCar } from '../features/cars/carSlice';

const CarDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { selectedCar, isLoading, error } = useAppSelector((state: RootState) => state.cars);
  const { isAuthenticated } = useAppSelector((state: RootState) => state.auth);
  const [selectedImage, setSelectedImage] = useState(0);

  useEffect(() => {
    if (id) {
      dispatch(fetchCarById(id));
    }
    return () => {
      dispatch(clearSelectedCar());
    };
  }, [dispatch, id]);

  const formatPrice = (value: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);

  const handleBookNow = () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/cars/${id}` } });
      return;
    }
    navigate(`/booking/${id}`);
  };

  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress size={60} />
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Alert severity="error">{error}</Alert>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/cars')} sx={{ mt: 2 }}>
          Back to Cars
        </Button>
      </Container>
    );
  }

  if (!selectedCar) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Alert severity="warning">Car not found</Alert>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/cars')} sx={{ mt: 2 }}>
          Back to Cars
        </Button>
      </Container>
    );
  }

  // Get feature list from boolean flags
  const getFeaturesList = () => {
    const features: { name: string; icon: React.ReactNode; enabled: boolean }[] = [
      { name: 'AC', icon: <AcUnit fontSize="small" />, enabled: selectedCar.features?.ac || false },
      { name: 'Music System', icon: <MusicNote fontSize="small" />, enabled: selectedCar.features?.musicSystem || false },
      { name: 'GPS', icon: <GpsFixed fontSize="small" />, enabled: selectedCar.features?.gps || false },
      { name: 'WiFi', icon: <Wifi fontSize="small" />, enabled: selectedCar.features?.wifi || false },
      { name: 'Child Seat', icon: <ChildCare fontSize="small" />, enabled: selectedCar.features?.childSeat || false },
      { name: 'First Aid', icon: <MedicalServices fontSize="small" />, enabled: selectedCar.features?.firstAid || false },
    ];
    return features.filter(f => f.enabled);
  };

  const enabledFeatures = getFeaturesList();
  const otherFeatures = selectedCar.features?.other || [];

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Button startIcon={<ArrowBack />} onClick={() => navigate('/cars')} sx={{ mb: 2 }}>
        Back to Cars
      </Button>

      <Grid container spacing={3}>
        {/* Image Gallery */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Paper sx={{ p: 2 }}>
            {/* Main Image */}
            <Box
              sx={{
                width: '100%',
                height: 400,
                borderRadius: 2,
                overflow: 'hidden',
                mb: 2,
                position: 'relative',
              }}
            >
              <img
                src={selectedCar.images?.[selectedImage] || 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=800'}
                alt={`${selectedCar.details?.make} ${selectedCar.details?.model}`}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </Box>

            {/* Thumbnail Images */}
            {selectedCar.images && selectedCar.images.length > 1 && (
              <ImageList cols={5} rowHeight={80} gap={8}>
                {selectedCar.images.map((img, index) => (
                  <ImageListItem
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    sx={{
                      cursor: 'pointer',
                      border: index === selectedImage ? '3px solid' : '1px solid',
                      borderColor: index === selectedImage ? 'primary.main' : 'divider',
                      borderRadius: 1,
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={img}
                      alt={`Car view ${index + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </ImageListItem>
                ))}
              </ImageList>
            )}
          </Paper>
        </Grid>

        {/* Car Info */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper sx={{ p: 3 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
              <Box>
                <Typography variant="h4" fontWeight="bold">
                  {selectedCar.details?.make} {selectedCar.details?.model}
                </Typography>
                <Typography variant="subtitle1" color="text.secondary">
                  {selectedCar.details?.year} • {selectedCar.details?.registrationNumber}
                </Typography>
              </Box>
              <Chip
                label={selectedCar.availability?.status || 'unknown'}
                color={selectedCar.availability?.status === 'available' ? 'success' : 'default'}
                size="small"
              />
            </Box>

            <Divider sx={{ my: 2 }} />

            {/* Features */}
            <Typography variant="h6" gutterBottom>
              Features
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 3 }}>
              {enabledFeatures.map((feature, index) => (
                <Chip
                  key={index}
                  icon={feature.icon as React.ReactElement}
                  label={feature.name}
                  size="small"
                  color="primary"
                  variant="outlined"
                />
              ))}
              {otherFeatures.map((feature, index) => (
                <Chip
                  key={`other-${index}`}
                  icon={<CheckCircle fontSize="small" />}
                  label={feature}
                  size="small"
                  color="primary"
                  variant="outlined"
                />
              ))}
              {enabledFeatures.length === 0 && otherFeatures.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  No features listed
                </Typography>
              )}
            </Box>

            <Divider sx={{ my: 2 }} />

            {/* Specifications */}
            <Typography variant="h6" gutterBottom>
              Specifications
            </Typography>
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid size={6}>
                <Card variant="outlined">
                  <CardContent sx={{ py: 1, px: 2, '&:last-child': { pb: 1 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <DirectionsCar color="primary" fontSize="small" />
                      <Typography variant="caption" color="text.secondary">
                        Type
                      </Typography>
                    </Box>
                    <Typography variant="body2" fontWeight="medium">
                      {selectedCar.category?.type?.charAt(0).toUpperCase() + selectedCar.category?.type?.slice(1).replace('-', ' ') || 'N/A'}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid size={6}>
                <Card variant="outlined">
                  <CardContent sx={{ py: 1, px: 2, '&:last-child': { pb: 1 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <AirlineSeatReclineNormal color="primary" fontSize="small" />
                      <Typography variant="caption" color="text.secondary">
                        Seats
                      </Typography>
                    </Box>
                    <Typography variant="body2" fontWeight="medium">
                      {selectedCar.category?.seatingCapacity || 'N/A'} seats
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid size={6}>
                <Card variant="outlined">
                  <CardContent sx={{ py: 1, px: 2, '&:last-child': { pb: 1 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Settings color="primary" fontSize="small" />
                      <Typography variant="caption" color="text.secondary">
                        Transmission
                      </Typography>
                    </Box>
                    <Typography variant="body2" fontWeight="medium">
                      {selectedCar.details?.transmission?.charAt(0).toUpperCase() + selectedCar.details?.transmission?.slice(1) || 'N/A'}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid size={6}>
                <Card variant="outlined">
                  <CardContent sx={{ py: 1, px: 2, '&:last-child': { pb: 1 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <LocalGasStation color="primary" fontSize="small" />
                      <Typography variant="caption" color="text.secondary">
                        Fuel Type
                      </Typography>
                    </Box>
                    <Typography variant="body2" fontWeight="medium">
                      {selectedCar.details?.fuelType?.charAt(0).toUpperCase() + selectedCar.details?.fuelType?.slice(1) || 'N/A'}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid size={6}>
                <Card variant="outlined">
                  <CardContent sx={{ py: 1, px: 2, '&:last-child': { pb: 1 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CalendarMonth color="primary" fontSize="small" />
                      <Typography variant="caption" color="text.secondary">
                        Year
                      </Typography>
                    </Box>
                    <Typography variant="body2" fontWeight="medium">
                      {selectedCar.details?.year || 'N/A'}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid size={6}>
                <Card variant="outlined">
                  <CardContent sx={{ py: 1, px: 2, '&:last-child': { pb: 1 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <LocationOn color="primary" fontSize="small" />
                      <Typography variant="caption" color="text.secondary">
                        Location
                      </Typography>
                    </Box>
                    <Typography variant="body2" fontWeight="medium">
                      {selectedCar.location?.city || 'N/A'}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>

            <Divider sx={{ my: 2 }} />

            {/* Pricing */}
            <Typography variant="h6" gutterBottom>
              Pricing
            </Typography>
            <Box sx={{ mb: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Base Rate
                </Typography>
                <Typography fontWeight="bold" color="primary">
                  {formatPrice(selectedCar.pricing?.baseRatePerKm || 0)}/km
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Driver Charge (Day)
                </Typography>
                <Typography>{formatPrice(selectedCar.pricing?.driverChargePerDay || 0)}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Driver Charge (Night)
                </Typography>
                <Typography>{formatPrice(selectedCar.pricing?.driverChargePerNight || 0)}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Minimum Km/Day
                </Typography>
                <Typography>{selectedCar.pricing?.minimumKm || 0} km</Typography>
              </Box>
            </Box>

            {/* Book Button */}
            <Button
              variant="contained"
              size="large"
              fullWidth
              onClick={handleBookNow}
              disabled={selectedCar.availability?.status !== 'available'}
            >
              {selectedCar.availability?.status === 'available' ? 'Book Now' : 'Not Available'}
            </Button>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default CarDetails;
