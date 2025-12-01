import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  CardContent,
  CardMedia,
  Typography,
  Box,
  Chip,
  Stack,
  Button,
  Divider,
} from '@mui/material';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import AirlineSeatReclineNormalIcon from '@mui/icons-material/AirlineSeatReclineNormal';
import LocalGasStationIcon from '@mui/icons-material/LocalGasStation';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import RatingDisplay from '../common/RatingDisplay';
import FavoriteButton from '../common/FavoriteButton';
import { Car } from '../../types';

interface CarCardProps {
  car: Car;
  onViewDetails?: (car: Car) => void;
}

const CarCard: React.FC<CarCardProps> = ({ car, onViewDetails }) => {
  const navigate = useNavigate();
  const primaryImage = car.images?.[0] || 'https://via.placeholder.com/400x250?text=Car+Image';

  return (
    <Card sx={{ position: 'relative' }}>
      {/* Favorite Button */}
      <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}>
        <FavoriteButton carId={car._id} size="medium" />
      </Box>
      <CardMedia component="img" height="200" image={primaryImage} alt={car.details.model} />
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Box>
            <Typography variant="overline" color="text.secondary">
              {car.category.type.toUpperCase()}
            </Typography>
            <Typography variant="h6" gutterBottom>
              {car.details.make} {car.details.model}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ color: 'text.secondary' }}>
              <LocationOnIcon fontSize="small" />
              <Typography variant="body2">
                {car.location.city}, {car.location.state}
              </Typography>
            </Stack>
          </Box>
          <Chip
            label={car.availability.status === 'available' ? 'Available' : car.availability.status}
            color={car.availability.status === 'available' ? 'success' : 'warning'}
          />
        </Box>

        <Stack direction="row" spacing={3} sx={{ mb: 2 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <DirectionsCarIcon fontSize="small" color="primary" />
            <Typography variant="body2">{car.details.fuelType}</Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <AirlineSeatReclineNormalIcon fontSize="small" color="primary" />
            <Typography variant="body2">{car.category.seatingCapacity}-Seater</Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <LocalGasStationIcon fontSize="small" color="primary" />
            <Typography variant="body2">{car.details.transmission}</Typography>
          </Stack>
        </Stack>

        {/* Rating Display */}
        {car.ratings && car.ratings.count > 0 && (
          <Box sx={{ mb: 2 }}>
            <RatingDisplay
              rating={car.ratings.average}
              totalReviews={car.ratings.count}
              size="small"
              showCount
            />
          </Box>
        )}

        <Divider sx={{ my: 2 }} />

        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="body2" color="text.secondary">
              Starts at
            </Typography>
            <Typography variant="h5" fontWeight="bold">
              ₹{car.pricing.baseRatePerKm}/km
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" size="small" onClick={() => navigate(`/cars/${car._id}`)}>
              Details
            </Button>
            <Button
              variant="contained"
              size="small"
              onClick={() => navigate(`/booking?carId=${car._id}`)}
              disabled={car.availability.status !== 'available'}
            >
              Book Now
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
};

export default CarCard;
