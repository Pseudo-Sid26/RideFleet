import React, { useState, useEffect } from 'react';
import { IconButton, Tooltip, CircularProgress } from '@mui/material';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import { useAppSelector } from '../../hooks';
import { checkFavorite, toggleFavorite } from '../../services/favorites.service';

interface FavoriteButtonProps {
  carId: string;
  size?: 'small' | 'medium' | 'large';
  onToggle?: (isFavorite: boolean) => void;
}

const FavoriteButton: React.FC<FavoriteButtonProps> = ({ carId, size = 'medium', onToggle }) => {
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  
  // Only show favorites for passengers
  const isPassenger = user?.role === 'passenger';
  
  useEffect(() => {
    const fetchFavoriteStatus = async () => {
      if (!isAuthenticated || !isPassenger) {
        setLoading(false);
        return;
      }
      
      try {
        const status = await checkFavorite(carId);
        setIsFavorite(status);
      } catch (error) {
        console.error('Error checking favorite status:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchFavoriteStatus();
  }, [carId, isAuthenticated, isPassenger]);
  
  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click
    e.preventDefault();
    
    if (!isAuthenticated || !isPassenger || toggling) return;
    
    setToggling(true);
    try {
      const newStatus = await toggleFavorite(carId, isFavorite);
      setIsFavorite(newStatus);
      onToggle?.(newStatus);
    } catch (error) {
      console.error('Error toggling favorite:', error);
    } finally {
      setToggling(false);
    }
  };
  
  // Don't render for non-passengers or unauthenticated users
  if (!isAuthenticated || !isPassenger) {
    return null;
  }
  
  if (loading) {
    return (
      <IconButton size={size} disabled>
        <CircularProgress size={size === 'small' ? 16 : size === 'medium' ? 20 : 24} />
      </IconButton>
    );
  }
  
  return (
    <Tooltip title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}>
      <IconButton 
        onClick={handleToggle}
        size={size}
        disabled={toggling}
        sx={{
          color: isFavorite ? 'error.main' : 'action.disabled',
          '&:hover': {
            color: isFavorite ? 'error.dark' : 'error.light',
          },
        }}
      >
        {toggling ? (
          <CircularProgress size={size === 'small' ? 16 : size === 'medium' ? 20 : 24} />
        ) : isFavorite ? (
          <FavoriteIcon />
        ) : (
          <FavoriteBorderIcon />
        )}
      </IconButton>
    </Tooltip>
  );
};

export default FavoriteButton;
