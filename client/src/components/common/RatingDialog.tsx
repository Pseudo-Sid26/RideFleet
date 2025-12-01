import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  TextField,
  Rating,
  Stack,
  CircularProgress,
  Alert,
  Divider,
} from '@mui/material';
import {
  Star,
  DirectionsCar,
  Person,
  ThumbUp,
} from '@mui/icons-material';

interface RatingDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => Promise<void>;
  bookingNumber: string;
  carName: string;
  driverName?: string;
  tripDate: string;
  isLoading?: boolean;
  existingRating?: {
    overallRating?: number;
    comment?: string;
  };
  ratingType?: 'passenger' | 'owner'; // Who is doing the rating
  targetName?: string; // Name of person being rated (for owner rating passenger)
}

const ratingLabels: { [key: number]: string } = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

const RatingDialog: React.FC<RatingDialogProps> = ({
  open,
  onClose,
  onSubmit,
  bookingNumber,
  carName,
  driverName,
  tripDate,
  isLoading = false,
  existingRating,
  ratingType = 'passenger',
  targetName,
}) => {
  const [rating, setRating] = useState<number | null>(existingRating?.overallRating || null);
  const [hover, setHover] = useState(-1);
  const [comment, setComment] = useState(existingRating?.comment || '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!rating) {
      setError('Please select a rating');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      await onSubmit(rating, comment);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit rating. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!submitting) {
      setRating(existingRating?.overallRating || null);
      setComment(existingRating?.comment || '');
      setError(null);
      onClose();
    }
  };

  const isPassengerRating = ratingType === 'passenger';

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Star sx={{ color: '#ffc107' }} />
          <Typography variant="h6">
            {existingRating ? 'View Rating' : isPassengerRating ? 'Rate Your Trip' : 'Rate Passenger'}
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Stack spacing={3} sx={{ pt: 1 }}>
          {error && (
            <Alert severity="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {/* Trip Info */}
          <Box sx={{ bgcolor: 'grey.50', borderRadius: 2, p: 2 }}>
            <Stack spacing={1}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DirectionsCar fontSize="small" color="primary" />
                <Typography variant="body2" fontWeight="bold">
                  {carName}
                </Typography>
              </Box>
              {isPassengerRating && driverName && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Person fontSize="small" color="action" />
                  <Typography variant="body2" color="text.secondary">
                    Driver: {driverName}
                  </Typography>
                </Box>
              )}
              {!isPassengerRating && targetName && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Person fontSize="small" color="action" />
                  <Typography variant="body2" color="text.secondary">
                    Passenger: {targetName}
                  </Typography>
                </Box>
              )}
              <Typography variant="caption" color="text.secondary">
                Booking #{bookingNumber} • {tripDate}
              </Typography>
            </Stack>
          </Box>

          <Divider />

          {/* Rating Stars */}
          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="subtitle1" gutterBottom>
              {isPassengerRating
                ? 'How was your overall experience?'
                : 'How was the passenger?'}
            </Typography>
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 1 }}>
              <Rating
                name="trip-rating"
                value={rating}
                onChange={(_, newValue) => {
                  if (!existingRating) setRating(newValue);
                }}
                onChangeActive={(_, newHover) => {
                  setHover(newHover);
                }}
                size="large"
                readOnly={!!existingRating}
                sx={{
                  fontSize: '3rem',
                  '& .MuiRating-iconFilled': {
                    color: '#ffc107',
                  },
                  '& .MuiRating-iconHover': {
                    color: '#ffb300',
                  },
                }}
              />
              {rating !== null && (
                <Typography
                  variant="body1"
                  fontWeight="bold"
                  sx={{
                    color: rating >= 4 ? 'success.main' : rating >= 3 ? 'warning.main' : 'error.main',
                  }}
                >
                  {ratingLabels[hover !== -1 ? hover : rating]}
                </Typography>
              )}
            </Box>
          </Box>

          {/* Quick Rating Options */}
          {!existingRating && (
            <Box>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Quick select:
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {[
                  { label: '😊 Great service', value: 5 },
                  { label: '👍 Good trip', value: 4 },
                  { label: '😐 Average', value: 3 },
                  { label: '👎 Could be better', value: 2 },
                ].map((option) => (
                  <Button
                    key={option.value}
                    variant={rating === option.value ? 'contained' : 'outlined'}
                    size="small"
                    onClick={() => setRating(option.value)}
                    sx={{ borderRadius: 3, textTransform: 'none' }}
                  >
                    {option.label}
                  </Button>
                ))}
              </Stack>
            </Box>
          )}

          <Divider />

          {/* Comment */}
          <Box>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              {existingRating ? 'Review' : 'Share your experience (optional)'}
            </Typography>
            <TextField
              fullWidth
              multiline
              rows={3}
              placeholder={
                isPassengerRating
                  ? 'Tell us about your trip experience, driver, car condition...'
                  : 'Tell us about the passenger...'
              }
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              disabled={!!existingRating || submitting}
              inputProps={{ maxLength: 500 }}
              helperText={!existingRating ? `${comment.length}/500 characters` : undefined}
            />
          </Box>

          {/* Info Note */}
          {!existingRating && (
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, bgcolor: 'info.50', p: 2, borderRadius: 1 }}>
              <ThumbUp fontSize="small" sx={{ color: 'info.main', mt: 0.5 }} />
              <Typography variant="caption" color="text.secondary">
                Your feedback helps us improve our service and helps other users make informed decisions.
                Ratings are visible to {isPassengerRating ? 'car owners' : 'passengers'}.
              </Typography>
            </Box>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} disabled={submitting}>
          {existingRating ? 'Close' : 'Cancel'}
        </Button>
        {!existingRating && (
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={!rating || submitting}
            startIcon={submitting ? <CircularProgress size={16} /> : <Star />}
          >
            {submitting ? 'Submitting...' : 'Submit Rating'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default RatingDialog;
