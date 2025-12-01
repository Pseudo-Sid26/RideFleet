import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CardMedia,
  CardActionArea,
  Skeleton,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { LocationOn, TrendingUp } from '@mui/icons-material';
import searchService, { PopularDestination } from '../../services/search.service';

interface PopularDestinationsProps {
  maxItems?: number;
  onSelect?: (destination: PopularDestination) => void;
}

// Placeholder images for destinations (using Unsplash)
const getPlaceholderImage = (city: string): string => {
  const images: Record<string, string> = {
    'New Delhi': 'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=400&h=300&fit=crop',
    'Mumbai': 'https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?w=400&h=300&fit=crop',
    'Bangalore': 'https://images.unsplash.com/photo-1596176530529-78163a4f7af2?w=400&h=300&fit=crop',
    'Hyderabad': 'https://images.unsplash.com/photo-1600850056064-a8b380df8395?w=400&h=300&fit=crop',
    'Chennai': 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?w=400&h=300&fit=crop',
    'Pune': 'https://images.unsplash.com/photo-1609947017136-9daf32f2e79d?w=400&h=300&fit=crop',
    'Jaipur': 'https://images.unsplash.com/photo-1477587458883-47145ed94245?w=400&h=300&fit=crop',
    'Goa': 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=400&h=300&fit=crop',
    'Kolkata': 'https://images.unsplash.com/photo-1558431382-27e303142255?w=400&h=300&fit=crop',
    'Ahmedabad': 'https://images.unsplash.com/photo-1609948543911-7360e5d6c6d6?w=400&h=300&fit=crop',
  };
  return images[city] || 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=400&h=300&fit=crop';
};

const PopularDestinations: React.FC<PopularDestinationsProps> = ({
  maxItems = 6,
  onSelect,
}) => {
  const navigate = useNavigate();
  const [destinations, setDestinations] = useState<PopularDestination[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate loading delay for better UX
    const timer = setTimeout(() => {
      setDestinations(searchService.getPopularDestinations(maxItems));
      setLoading(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [maxItems]);

  const handleSelect = (destination: PopularDestination) => {
    // Add to recent searches
    searchService.addRecentSearch({
      type: 'location',
      query: destination.city,
      details: {
        city: destination.city,
        state: destination.state,
        coordinates: destination.coordinates,
      },
    });

    if (onSelect) {
      onSelect(destination);
    } else {
      // Navigate to cars page with city filter
      navigate(`/cars?city=${encodeURIComponent(destination.city)}`);
    }
  };

  const formatSearchCount = (count: number): string => {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}k+ searches`;
    }
    return `${count}+ searches`;
  };

  if (loading) {
    return (
      <Box sx={{ py: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
          <TrendingUp color="primary" />
          <Typography variant="h5" fontWeight="bold">
            Popular Destinations
          </Typography>
        </Box>
        <Grid container spacing={3}>
          {Array.from({ length: maxItems }).map((_, index) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={index}>
              <Skeleton variant="rectangular" height={200} sx={{ borderRadius: 2 }} />
              <Skeleton variant="text" sx={{ mt: 1 }} />
              <Skeleton variant="text" width="60%" />
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  return (
    <Box sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <TrendingUp color="primary" />
        <Typography variant="h5" fontWeight="bold">
          Popular Destinations
        </Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Explore the most searched destinations by our travelers
      </Typography>
      <Grid container spacing={3}>
        {destinations.map((destination) => (
          <Grid size={{ xs: 12, sm: 6, md: 4 }} key={destination.id}>
            <Card
              sx={{
                height: '100%',
                transition: 'transform 0.2s, box-shadow 0.2s',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: 6,
                },
              }}
            >
              <CardActionArea onClick={() => handleSelect(destination)}>
                <CardMedia
                  component="img"
                  height="160"
                  image={getPlaceholderImage(destination.name)}
                  alt={destination.name}
                  sx={{
                    objectFit: 'cover',
                  }}
                />
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                    <LocationOn color="primary" fontSize="small" />
                    <Typography variant="h6" component="div" fontWeight="bold">
                      {destination.name}
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    {destination.state}
                  </Typography>
                  <Typography variant="caption" color="primary.main" fontWeight="medium">
                    {formatSearchCount(destination.searchCount)}
                  </Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};

export default PopularDestinations;
