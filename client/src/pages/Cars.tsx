import React, { useEffect, useState } from 'react';
import {
  Box,
  Container,
  Typography,
  Paper,
  TextField,
  MenuItem,
  Button,
  Stack,
  Alert,
  CircularProgress,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import SearchIcon from '@mui/icons-material/Search';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { useAppDispatch, useAppSelector } from '../hooks';
import { fetchCars } from '../features/cars/carSlice';
import CarCard from '../components/cars/CarCard';
import { CarFilters } from '../services/car.service';

const defaultFilters: CarFilters = {
  city: '',
  type: undefined,
  seatingCapacity: undefined,
  minRate: undefined,
  maxRate: undefined,
  sort: 'price-asc',
};

const Cars: React.FC = () => {
  const dispatch = useAppDispatch();
  const { items: cars, isLoading, error } = useAppSelector((state) => state.cars);
  const [filters, setFilters] = useState<CarFilters>(defaultFilters);

  useEffect(() => {
    if (!cars.length) {
      dispatch(fetchCars({}));
    }
  }, [cars.length, dispatch]);

  const handleFilterChange = (field: keyof CarFilters, value: string | number | undefined) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleApplyFilters = () => {
    const payload: CarFilters = {
      ...filters,
      seatingCapacity: filters.seatingCapacity ? Number(filters.seatingCapacity) : undefined,
      minRate: filters.minRate ? Number(filters.minRate) : undefined,
      maxRate: filters.maxRate ? Number(filters.maxRate) : undefined,
    };
    dispatch(fetchCars(payload));
  };

  const handleResetFilters = () => {
    setFilters(defaultFilters);
    dispatch(fetchCars({}));
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" fontWeight="bold" gutterBottom>
        Find Your Perfect Ride
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Browse verified cars listed by trusted owners. Use filters to narrow down the best option for your trip.
      </Typography>

      <Paper sx={{ p: 3, mb: 4 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField
              fullWidth
              label="City"
              value={filters.city}
              onChange={(e) => handleFilterChange('city', e.target.value)}
              placeholder="Enter city"
            />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField
              fullWidth
              select
              label="Vehicle Type"
              value={filters.type || ''}
              onChange={(e) => handleFilterChange('type', e.target.value || undefined)}
            >
              <MenuItem value="">All Types</MenuItem>
              <MenuItem value="sedan">Sedan</MenuItem>
              <MenuItem value="suv">SUV</MenuItem>
              <MenuItem value="muv">MUV</MenuItem>
              <MenuItem value="tempo-traveller">Tempo Traveller</MenuItem>
              <MenuItem value="luxury">Luxury</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <TextField
              fullWidth
              type="number"
              label="Seats"
              value={filters.seatingCapacity || ''}
              onChange={(e) => handleFilterChange('seatingCapacity', e.target.value ? Number(e.target.value) : undefined)}
              placeholder="6"
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <TextField
              fullWidth
              type="number"
              label="Min Rate (₹/km)"
              value={filters.minRate || ''}
              onChange={(e) => handleFilterChange('minRate', e.target.value ? Number(e.target.value) : undefined)}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <TextField
              fullWidth
              type="number"
              label="Max Rate (₹/km)"
              value={filters.maxRate || ''}
              onChange={(e) => handleFilterChange('maxRate', e.target.value ? Number(e.target.value) : undefined)}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <TextField
              fullWidth
              select
              label="Sort By"
              value={filters.sort || ''}
              onChange={(e) => handleFilterChange('sort', e.target.value || undefined)}
            >
              <MenuItem value="price-asc">Price: Low to High</MenuItem>
              <MenuItem value="price-desc">Price: High to Low</MenuItem>
              <MenuItem value="rating">Rating</MenuItem>
              <MenuItem value="recent">Newest Listings</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ height: '100%' }}>
              <Button fullWidth variant="contained" startIcon={<SearchIcon />} onClick={handleApplyFilters}>
                Apply Filters
              </Button>
              <Button fullWidth variant="outlined" startIcon={<RestartAltIcon />} onClick={handleResetFilters}>
                Reset
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : cars.length ? (
        <Grid container spacing={3}>
          {cars.map((car) => (
            <Grid size={{ xs: 12, md: 4 }} key={car._id}>
              <CarCard car={car} />
            </Grid>
          ))}
        </Grid>
      ) : (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            No cars found for the selected criteria
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Try adjusting your filters or check back later for new listings.
          </Typography>
          <Button variant="contained" onClick={handleResetFilters}>
            Reset Filters
          </Button>
        </Paper>
      )}
    </Container>
  );
};

export default Cars;
