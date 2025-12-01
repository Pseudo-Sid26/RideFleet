import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Box,
  Grid,
  Paper,
  CircularProgress,
  Alert,
  Button,
} from '@mui/material';
import FavoriteIcon from '@mui/icons-material/Favorite';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import CarCard from '../components/cars/CarCard';
import { getFavorites } from '../services/favorites.service';
import { Car } from '../types';

const Favorites: React.FC = () => {
  const [favorites, setFavorites] = useState<Car[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    fetchFavorites();
  }, []);

  const fetchFavorites = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getFavorites();
      setFavorites(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load favorites');
    } finally {
      setLoading(false);
    }
  };

  // handleFavoriteRemoved can be passed to child components if needed

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
          <FavoriteIcon sx={{ fontSize: 32, color: 'error.main' }} />
          <Typography variant="h4" fontWeight="bold">
            {t('favorites.myFavorites')}
          </Typography>
        </Box>
        <Typography variant="body1" color="text.secondary">
          {favorites.length} car{favorites.length !== 1 ? 's' : ''} saved to your favorites
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Empty State */}
      {favorites.length === 0 && !error && (
        <Paper sx={{ p: 6, textAlign: 'center' }}>
          <FavoriteIcon sx={{ fontSize: 64, color: 'action.disabled', mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            {t('favorites.noFavorites')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            {t('favorites.browseCarsSuggestion')}
          </Typography>
          <Button
            variant="contained"
            startIcon={<DirectionsCarIcon />}
            onClick={() => navigate('/cars')}
          >
            {t('favorites.browseCars')}
          </Button>
        </Paper>
      )}

      {/* Favorites Grid */}
      {favorites.length > 0 && (
        <Grid container spacing={3}>
          {favorites.map((car) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={car._id}>
              <CarCard car={car} />
            </Grid>
          ))}
        </Grid>
      )}
    </Container>
  );
};

export default Favorites;
