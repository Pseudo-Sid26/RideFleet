import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  Alert,
  CircularProgress,
  Divider,
  Chip,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  Edit,
  LocationOn,
  CalendarToday,
  People,
  Warning,
} from '@mui/icons-material';
import { Booking } from '../../types';
import bookingService from '../../services/booking.service';

interface BookingModificationDialogProps {
  open: boolean;
  onClose: () => void;
  booking: Booking | null;
  onModified: (booking: Booking) => void;
}

const BookingModificationDialog: React.FC<BookingModificationDialogProps> = ({
  open,
  onClose,
  booking,
  onModified,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form state
  const [pickupCity, setPickupCity] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropCity, setDropCity] = useState('');
  const [dropAddress, setDropAddress] = useState('');
  const [pickupDateTime, setPickupDateTime] = useState('');
  const [returnDateTime, setReturnDateTime] = useState('');
  const [passengers, setPassengers] = useState(1);
  const [notes, setNotes] = useState('');

  // Initialize form with booking data
  useEffect(() => {
    if (booking) {
      setPickupCity(booking.tripDetails.pickupLocation.city || '');
      setPickupAddress(booking.tripDetails.pickupLocation.address || '');
      setDropCity(booking.tripDetails.dropLocation.city || '');
      setDropAddress(booking.tripDetails.dropLocation.address || '');
      
      // Format datetime for input
      if (booking.tripDetails.pickupDateTime) {
        const pickupDate = new Date(booking.tripDetails.pickupDateTime);
        setPickupDateTime(pickupDate.toISOString().slice(0, 16));
      }
      if (booking.tripDetails.returnDateTime) {
        const returnDate = new Date(booking.tripDetails.returnDateTime);
        setReturnDateTime(returnDate.toISOString().slice(0, 16));
      }
      
      setPassengers(booking.passengers?.count || 1);
      setNotes((booking.tripDetails as any).notes || (booking as any).notes || '');
      setError(null);
      setSuccess(null);
    }
  }, [booking]);

  const handleSubmit = async () => {
    if (!booking) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const payload: any = {};
      let hasChanges = false;

      // Check for pickup location changes
      if (
        pickupCity !== booking.tripDetails.pickupLocation.city ||
        pickupAddress !== booking.tripDetails.pickupLocation.address
      ) {
        payload.pickupLocation = {
          city: pickupCity,
          address: pickupAddress,
        };
        hasChanges = true;
      }

      // Check for drop location changes
      if (
        dropCity !== booking.tripDetails.dropLocation.city ||
        dropAddress !== booking.tripDetails.dropLocation.address
      ) {
        payload.dropLocation = {
          city: dropCity,
          address: dropAddress,
        };
        hasChanges = true;
      }

      // Check for pickup datetime changes
      const originalPickup = new Date(booking.tripDetails.pickupDateTime).toISOString().slice(0, 16);
      if (pickupDateTime !== originalPickup) {
        payload.pickupDateTime = pickupDateTime;
        hasChanges = true;
      }

      // Check for return datetime changes
      if (booking.tripDetails.returnDateTime) {
        const originalReturn = new Date(booking.tripDetails.returnDateTime).toISOString().slice(0, 16);
        if (returnDateTime !== originalReturn) {
          payload.returnDateTime = returnDateTime;
          hasChanges = true;
        }
      } else if (returnDateTime) {
        payload.returnDateTime = returnDateTime;
        hasChanges = true;
      }

      // Check for passengers changes
      if (passengers !== booking.passengers?.count) {
        payload.passengers = passengers;
        hasChanges = true;
      }

      // Check for notes changes
      const originalNotes = (booking.tripDetails as any).notes || (booking as any).notes || '';
      if (notes !== originalNotes) {
        payload.notes = notes;
        hasChanges = true;
      }

      if (!hasChanges) {
        setError('No changes detected');
        setLoading(false);
        return;
      }

      const response = await bookingService.modifyBooking(booking._id, payload);
      
      setSuccess(`Booking modified successfully! Changes: ${response.modifications?.join(', ')}`);
      onModified(response.data);
      
      // Close after a brief delay to show success message
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to modify booking');
    } finally {
      setLoading(false);
    }
  };

  // Calculate minimum datetime (4 hours from now)
  const getMinDateTime = () => {
    const now = new Date();
    now.setHours(now.getHours() + 4);
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  };

  // Check if modification is allowed
  const canModify = () => {
    if (!booking) return false;
    if (!['confirmed', 'requested'].includes(booking.status)) return false;
    
    const hoursUntilPickup = 
      (new Date(booking.tripDetails.pickupDateTime).getTime() - Date.now()) / (1000 * 60 * 60);
    return hoursUntilPickup >= 4;
  };

  if (!booking) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Edit />
        Modify Booking
        <Chip 
          label={booking.bookingNumber} 
          size="small" 
          color="primary" 
          sx={{ ml: 'auto' }} 
        />
      </DialogTitle>

      <DialogContent dividers>
        {/* Warning if close to pickup time */}
        {!canModify() && (
          <Alert severity="warning" icon={<Warning />} sx={{ mb: 3 }}>
            This booking cannot be modified. Modifications are only allowed for confirmed/requested 
            bookings at least 4 hours before pickup time.
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {success}
          </Alert>
        )}

        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Current Status: <Chip label={booking.status} size="small" />
          </Typography>
        </Box>

        <Grid container spacing={3}>
          {/* Pickup Location */}
          <Grid size={12}>
            <Typography variant="subtitle1" fontWeight="bold" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <LocationOn color="primary" /> Pickup Location
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Pickup City"
              value={pickupCity}
              onChange={(e) => setPickupCity(e.target.value)}
              fullWidth
              disabled={!canModify() || loading}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Pickup Address"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              fullWidth
              disabled={!canModify() || loading}
            />
          </Grid>

          {/* Drop Location */}
          <Grid size={12}>
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle1" fontWeight="bold" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, mt: 2 }}>
              <LocationOn color="error" /> Drop Location
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Drop City"
              value={dropCity}
              onChange={(e) => setDropCity(e.target.value)}
              fullWidth
              disabled={!canModify() || loading}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Drop Address"
              value={dropAddress}
              onChange={(e) => setDropAddress(e.target.value)}
              fullWidth
              disabled={!canModify() || loading}
            />
          </Grid>

          {/* Date & Time */}
          <Grid size={12}>
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle1" fontWeight="bold" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, mt: 2 }}>
              <CalendarToday color="primary" /> Date & Time
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Pickup Date & Time"
              type="datetime-local"
              value={pickupDateTime}
              onChange={(e) => setPickupDateTime(e.target.value)}
              fullWidth
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: getMinDateTime() }}
              disabled={!canModify() || loading}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Return Date & Time (Optional)"
              type="datetime-local"
              value={returnDateTime}
              onChange={(e) => setReturnDateTime(e.target.value)}
              fullWidth
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: pickupDateTime || getMinDateTime() }}
              disabled={!canModify() || loading}
            />
          </Grid>

          {/* Passengers */}
          <Grid size={12}>
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle1" fontWeight="bold" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, mt: 2 }}>
              <People color="primary" /> Other Details
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Number of Passengers"
              type="number"
              value={passengers}
              onChange={(e) => setPassengers(parseInt(e.target.value) || 1)}
              fullWidth
              inputProps={{ min: 1, max: 20 }}
              disabled={!canModify() || loading}
            />
          </Grid>
          <Grid size={12}>
            <TextField
              label="Notes / Special Instructions"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              fullWidth
              multiline
              rows={3}
              disabled={!canModify() || loading}
            />
          </Grid>
        </Grid>

        {/* Pricing Note */}
        <Alert severity="info" sx={{ mt: 3 }}>
          <Typography variant="body2">
            <strong>Note:</strong> Modifying the booking may result in price changes based on the new trip details. 
            Any price difference will be reflected in the final bill.
          </Typography>
        </Alert>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={!canModify() || loading}
          startIcon={loading ? <CircularProgress size={20} /> : <Edit />}
        >
          {loading ? 'Saving...' : 'Save Changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default BookingModificationDialog;
