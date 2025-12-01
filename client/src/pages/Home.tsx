import React, { useState } from 'react';
import {
  Box,
  Container,
  Typography,
  Button,
  Card,
  CardContent,
  CardMedia,
  TextField,
  Paper,
  InputAdornment,
  Stack,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  DirectionsCar,
  Security,
  Verified,
  Support,
  Search,
  CalendarToday,
  People,
  Map as MapIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import PopularDestinations from '../components/common/PopularDestinations';
import EnhancedSearchInput from '../components/common/EnhancedSearchInput';
import { LocationPicker } from '../components/common/MapComponents';

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  
  // Search form state
  const [pickupLocation, setPickupLocation] = useState('');
  const [dropLocation, setDropLocation] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [passengers, setPassengers] = useState(2);
  
  // Map picker state
  const [showPickupMap, setShowPickupMap] = useState(false);
  const [showDropMap, setShowDropMap] = useState(false);

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (pickupLocation) params.append('city', pickupLocation);
    if (passengers) params.append('seats', passengers.toString());
    
    if (isAuthenticated) {
      navigate(`/cars?${params.toString()}`);
    } else {
      navigate('/login');
    }
  };

  const features = [
    {
      icon: <DirectionsCar fontSize="large" color="primary" />,
      title: 'Wide Selection',
      description: 'From sedans to 20-seater buses, find the perfect vehicle for your needs',
    },
    {
      icon: <Security fontSize="large" color="primary" />,
      title: 'Verified Owners',
      description: 'All car owners are KYC verified with proper documentation',
    },
    {
      icon: <Verified fontSize="large" color="primary" />,
      title: 'Insured Rides',
      description: 'All vehicles are fully insured with valid permits',
    },
    {
      icon: <Support fontSize="large" color="primary" />,
      title: '24/7 Support',
      description: 'Round-the-clock customer support for your journey',
    },
  ];

  const carTypes = [
    {
      name: 'Sedan',
      capacity: '4 Passengers',
      image: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=400&h=300&fit=crop',
      price: 'From ₹12/km',
    },
    {
      name: 'SUV',
      capacity: '6-7 Passengers',
      image: 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=400&h=300&fit=crop',
      price: 'From ₹18/km',
    },
    {
      name: 'Tempo Traveller',
      capacity: '12-14 Passengers',
      image: 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?w=400&h=300&fit=crop',
      price: 'From ₹25/km',
    },
    {
      name: 'Mini Bus',
      capacity: '17-20 Passengers',
      image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=400&h=300&fit=crop',
      price: 'From ₹35/km',
    },
  ];

  return (
    <Box>
      {/* Hero Section */}
      <Box
        sx={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          py: 8,
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 4, alignItems: 'center' }}>
            <Box sx={{ flex: 1 }}>
              <Typography variant="h2" gutterBottom fontWeight="bold">
                Your Journey, Your Way
              </Typography>
              <Typography variant="h5" sx={{ mb: 4, opacity: 0.9 }}>
                Book entire cars for your family, friends, or group trips. Travel in comfort with verified owners.
              </Typography>
              {!isAuthenticated && (
                <Stack direction="row" spacing={2}>
                  <Button
                    variant="contained"
                    size="large"
                    onClick={() => navigate('/register')}
                    sx={{
                      bgcolor: 'white',
                      color: 'primary.main',
                      '&:hover': { bgcolor: 'grey.100' },
                    }}
                  >
                    Get Started
                  </Button>
                  <Button
                    variant="outlined"
                    size="large"
                    onClick={() => navigate('/login')}
                    sx={{
                      borderColor: 'white',
                      color: 'white',
                      '&:hover': { borderColor: 'grey.100', bgcolor: 'rgba(255,255,255,0.1)' },
                    }}
                  >
                    Sign In
                  </Button>
                </Stack>
              )}
            </Box>
            <Box sx={{ flex: 1, width: '100%' }}>
              {/* Search Box */}
              <Paper elevation={3} sx={{ p: 3, width: '100%', maxWidth: { xs: '100%', md: 450 }, overflow: 'hidden' }}>
                <Typography variant="h6" gutterBottom color="text.primary">
                  Find Your Perfect Ride
                </Typography>
                <Stack spacing={2}>
                  {/* Pickup Location */}
                  <Box>
                    {!showPickupMap ? (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ flex: 1 }}>
                          <EnhancedSearchInput
                            value={pickupLocation}
                            onChange={setPickupLocation}
                            onSelect={(dest) => setPickupLocation(dest.city)}
                            label="Pickup City"
                            placeholder="Search for a city..."
                            searchType="location"
                          />
                        </Box>
                        <Tooltip title="Pick exact location on map">
                          <IconButton 
                            onClick={() => setShowPickupMap(true)}
                            color="default"
                            sx={{ mt: 1 }}
                          >
                            <MapIcon />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    ) : (
                      <Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                          <Typography variant="body2" color="text.secondary">
                            Select Pickup Location
                          </Typography>
                          <IconButton size="small" onClick={() => setShowPickupMap(false)}>
                            <CloseIcon fontSize="small" />
                          </IconButton>
                        </Box>
                        <LocationPicker
                          onLocationSelect={(location) => {
                            setPickupLocation(location.address || location.city || `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`);
                            setShowPickupMap(false);
                          }}
                          placeholder="Search or click on map..."
                        />
                      </Box>
                    )}
                  </Box>

                  {/* Drop Location */}
                  <Box>
                    {!showDropMap ? (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ flex: 1 }}>
                          <EnhancedSearchInput
                            value={dropLocation}
                            onChange={setDropLocation}
                            onSelect={(dest) => setDropLocation(dest.city)}
                            label="Drop City"
                            placeholder="Search for destination..."
                            searchType="location"
                          />
                        </Box>
                        <Tooltip title="Pick exact location on map">
                          <IconButton 
                            onClick={() => setShowDropMap(true)}
                            color="default"
                            sx={{ mt: 1 }}
                          >
                            <MapIcon />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    ) : (
                      <Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                          <Typography variant="body2" color="text.secondary">
                            Select Drop Location
                          </Typography>
                          <IconButton size="small" onClick={() => setShowDropMap(false)}>
                            <CloseIcon fontSize="small" />
                          </IconButton>
                        </Box>
                        <LocationPicker
                          onLocationSelect={(location) => {
                            setDropLocation(location.address || location.city || `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`);
                            setShowDropMap(false);
                          }}
                          placeholder="Search or click on map..."
                        />
                      </Box>
                    )}
                  </Box>

                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <TextField
                      fullWidth
                      type="date"
                      label="Pickup Date"
                      value={pickupDate}
                      onChange={(e) => setPickupDate(e.target.value)}
                      InputLabelProps={{ shrink: true }}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <CalendarToday color="primary" />
                          </InputAdornment>
                        ),
                      }}
                    />
                    <TextField
                      fullWidth
                      type="number"
                      label="Passengers"
                      value={passengers}
                      onChange={(e) => setPassengers(parseInt(e.target.value) || 1)}
                      InputProps={{
                        inputProps: { min: 1, max: 20 },
                        startAdornment: (
                          <InputAdornment position="start">
                            <People color="primary" />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Stack>
                  <Button
                    variant="contained"
                    size="large"
                    fullWidth
                    startIcon={<Search />}
                    onClick={handleSearch}
                  >
                    Search Cars
                  </Button>
                </Stack>
              </Paper>
            </Box>
          </Box>
        </Container>
      </Box>

      {/* Features Section */}
      <Container maxWidth="lg" sx={{ py: 8 }}>
        <Typography variant="h3" align="center" gutterBottom fontWeight="bold">
          Why Choose RideFleet?
        </Typography>
        <Typography variant="h6" align="center" color="text.secondary" sx={{ mb: 6 }}>
          Your trusted partner for comfortable group travel
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr 1fr' }, gap: 4 }}>
          {features.map((feature, index) => (
            <Box key={index} sx={{ textAlign: 'center' }}>
              <Box sx={{ mb: 2 }}>{feature.icon}</Box>
              <Typography variant="h6" gutterBottom>
                {feature.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {feature.description}
              </Typography>
            </Box>
          ))}
        </Box>
      </Container>

      {/* Popular Destinations Section */}
      <Box sx={{ bgcolor: 'grey.50', py: 4 }}>
        <Container maxWidth="lg">
          <PopularDestinations maxItems={6} />
        </Container>
      </Box>

      {/* Car Types Section */}
      <Box sx={{ py: 8 }}>
        <Container maxWidth="lg">
          <Typography variant="h3" align="center" gutterBottom fontWeight="bold">
            Choose Your Ride
          </Typography>
          <Typography variant="h6" align="center" color="text.secondary" sx={{ mb: 6 }}>
            From compact sedans to spacious buses
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr 1fr' }, gap: 4 }}>
            {carTypes.map((car, index) => (
              <Card
                key={index}
                sx={{
                  height: '100%',
                  cursor: 'pointer',
                  transition: 'transform 0.2s',
                  '&:hover': { transform: 'translateY(-8px)' },
                }}
              >
                <CardMedia
                  component="img"
                  height="200"
                  image={car.image}
                  alt={car.name}
                />
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    {car.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    {car.capacity}
                  </Typography>
                  <Typography variant="h6" color="primary">
                    {car.price}
                  </Typography>
                </CardContent>
              </Card>
            ))}
          </Box>
        </Container>
      </Box>

      {/* CTA Section */}
      <Box
        sx={{
          background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
          color: 'white',
          py: 8,
        }}
      >
        <Container maxWidth="md" sx={{ textAlign: 'center' }}>
          <Typography variant="h3" gutterBottom fontWeight="bold">
            Own a Car? Start Earning Today!
          </Typography>
          <Typography variant="h6" sx={{ mb: 4, opacity: 0.9 }}>
            List your car on RideFleet and earn extra income. We handle insurance, verification, and customer support.
          </Typography>
          <Button
            variant="contained"
            size="large"
            onClick={() => navigate('/register')}
            sx={{
              bgcolor: 'white',
              color: 'primary.main',
              px: 4,
              '&:hover': { bgcolor: 'grey.100' },
            }}
          >
            List Your Car
          </Button>
        </Container>
      </Box>
    </Box>
  );
};

export default Home;
