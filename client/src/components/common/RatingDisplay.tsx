import React from 'react';
import { Box, Typography, Rating, Tooltip, Chip, Stack } from '@mui/material';
import { Star, StarBorder } from '@mui/icons-material';

interface RatingDisplayProps {
  rating: number;
  totalReviews?: number;
  size?: 'small' | 'medium' | 'large';
  showCount?: boolean;
  showLabel?: boolean;
  variant?: 'default' | 'compact' | 'detailed';
}

const RatingDisplay: React.FC<RatingDisplayProps> = ({
  rating,
  totalReviews = 0,
  size = 'small',
  showCount = true,
  showLabel = false,
  variant = 'default',
}) => {
  const getRatingLabel = (value: number): string => {
    if (value >= 4.5) return 'Excellent';
    if (value >= 4) return 'Very Good';
    if (value >= 3.5) return 'Good';
    if (value >= 3) return 'Average';
    if (value >= 2) return 'Fair';
    return 'Poor';
  };

  const getRatingColor = (value: number): string => {
    if (value >= 4) return '#4caf50';
    if (value >= 3) return '#ff9800';
    return '#f44336';
  };

  if (variant === 'compact') {
    return (
      <Tooltip title={`${rating.toFixed(1)} out of 5 (${totalReviews} reviews)`}>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <Star sx={{ fontSize: 16, color: '#ffc107' }} />
          <Typography variant="body2" fontWeight="bold">
            {rating.toFixed(1)}
          </Typography>
          {showCount && totalReviews > 0 && (
            <Typography variant="caption" color="text.secondary">
              ({totalReviews})
            </Typography>
          )}
        </Box>
      </Tooltip>
    );
  }

  if (variant === 'detailed') {
    return (
      <Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
          <Typography variant="h4" fontWeight="bold" sx={{ color: getRatingColor(rating) }}>
            {rating.toFixed(1)}
          </Typography>
          <Box>
            <Rating
              value={rating}
              precision={0.5}
              readOnly
              size={size}
              sx={{
                '& .MuiRating-iconFilled': { color: '#ffc107' },
              }}
            />
            <Typography variant="caption" color="text.secondary" display="block">
              Based on {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
            </Typography>
          </Box>
        </Box>
        {showLabel && (
          <Chip
            label={getRatingLabel(rating)}
            size="small"
            sx={{
              bgcolor: getRatingColor(rating),
              color: 'white',
              fontWeight: 'bold',
            }}
          />
        )}
      </Box>
    );
  }

  // Default variant
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      <Rating
        value={rating}
        precision={0.5}
        readOnly
        size={size}
        emptyIcon={<StarBorder fontSize="inherit" />}
        sx={{
          '& .MuiRating-iconFilled': { color: '#ffc107' },
        }}
      />
      {showCount && (
        <Typography variant="body2" color="text.secondary">
          {rating.toFixed(1)} ({totalReviews})
        </Typography>
      )}
      {showLabel && (
        <Typography
          variant="caption"
          sx={{
            color: getRatingColor(rating),
            fontWeight: 'bold',
            ml: 0.5,
          }}
        >
          {getRatingLabel(rating)}
        </Typography>
      )}
    </Box>
  );
};

// Rating Stats Component for detailed breakdown
interface RatingStatsProps {
  ratings: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  totalReviews: number;
}

export const RatingStats: React.FC<RatingStatsProps> = ({ ratings, totalReviews }) => {
  const getPercentage = (count: number) => {
    if (totalReviews === 0) return 0;
    return (count / totalReviews) * 100;
  };

  return (
    <Stack spacing={1}>
      {[5, 4, 3, 2, 1].map((star) => (
        <Box key={star} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ width: 20 }}>
            {star}
          </Typography>
          <Star sx={{ fontSize: 16, color: '#ffc107' }} />
          <Box
            sx={{
              flex: 1,
              height: 8,
              bgcolor: 'grey.200',
              borderRadius: 4,
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                width: `${getPercentage(ratings[star as keyof typeof ratings])}%`,
                height: '100%',
                bgcolor: star >= 4 ? '#4caf50' : star >= 3 ? '#ff9800' : '#f44336',
                transition: 'width 0.3s ease',
              }}
            />
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ width: 30 }}>
            {ratings[star as keyof typeof ratings]}
          </Typography>
        </Box>
      ))}
    </Stack>
  );
};

export default RatingDisplay;
