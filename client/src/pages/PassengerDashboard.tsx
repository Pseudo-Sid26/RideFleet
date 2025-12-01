import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Stack,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  TextField,
  IconButton,
  Rating,
} from '@mui/material';
import { AccountBalanceWallet, DirectionsCar, EventNote, Star, Receipt, Edit, CalendarMonth, Chat as ChatIcon } from '@mui/icons-material';
import CloseIcon from '@mui/icons-material/Close';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import invoiceService from '../services/invoice.service';
import RatingDialog from '../components/common/RatingDialog';
import BookingModificationDialog from '../components/common/BookingModificationDialog';
import { RootState } from '../store';
import { useAppDispatch, useAppSelector } from '../hooks';
import { fetchCars } from '../features/cars/carSlice';
import {
  fetchPassengerBookings,
  fetchBookingById,
  cancelBooking,
  clearCurrentBooking,
  rateBooking,
} from '../features/bookings/bookingSlice';

const PassengerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state: RootState) => state.auth);
  const {
    items: cars,
    isLoading: isCarsLoading,
    error: carsError,
  } = useAppSelector((state: RootState) => state.cars);
  const {
    list: bookings,
    listStats,
    listLoading,
    error: bookingError,
    successMessage,
    current: currentBooking,
    isLoading: isBookingLoading,
  } = useAppSelector((state: RootState) => state.bookings);

  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isDownloadingInvoice, setIsDownloadingInvoice] = useState(false);
  const [ratingDialogOpen, setRatingDialogOpen] = useState(false);
  const [ratingBooking, setRatingBooking] = useState<any>(null);
  const [modifyDialogOpen, setModifyDialogOpen] = useState(false);
  const [modifyBooking, setModifyBooking] = useState<any>(null);

  useEffect(() => {
    if (!cars.length && !isCarsLoading && !carsError) {
      dispatch(fetchCars({}));
    }
  }, [cars.length, isCarsLoading, carsError, dispatch]);

  useEffect(() => {
    if (!bookings.length && !listLoading) {
      dispatch(fetchPassengerBookings({ limit: 5 }));
    }
  }, [bookings.length, dispatch, listLoading]);

  useEffect(() => {
    if (detailOpen && selectedBookingId) {
      dispatch(fetchBookingById(selectedBookingId));
    }
  }, [detailOpen, dispatch, selectedBookingId]);

  const activeBooking = useMemo(() => {
    if (!detailOpen || !selectedBookingId) {
      return null;
    }
    if (currentBooking && currentBooking._id === selectedBookingId) {
      return currentBooking;
    }
    return null;
  }, [currentBooking, detailOpen, selectedBookingId]);

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount || 0);

  const fallbackCars = useMemo(
    () => [
      {
        id: 'mock-1',
        name: 'Toyota Innova Crysta',
        type: 'SUV',
        seating: 7,
        rate: '₹18/km',
        status: 'available',
      },
      {
        id: 'mock-2',
        name: 'Maruti Ertiga',
        type: 'MUV',
        seating: 6,
        rate: '₹14/km',
        status: 'available',
      },
      {
        id: 'mock-3',
        name: 'Tempo Traveller',
        type: 'Van',
        seating: 12,
        rate: '₹25/km',
        status: 'maintenance',
      },
    ],
    []
  );

  const featuredCars = useMemo(() => {
    if (!cars.length) {
      return fallbackCars;
    }

    return cars.slice(0, 3).map((car) => ({
      id: car._id,
      name: `${car.details.make} ${car.details.model}`,
      type: car.category.type,
      seating: car.category.seatingCapacity,
      rate: `₹${car.pricing.baseRatePerKm}/km`,
      status: car.availability.status,
    }));
  }, [cars, fallbackCars]);

  const stats = useMemo(() => {
    const walletValue = formatCurrency(user?.wallet?.balance ?? 2500);
    return [
      {
        title: 'Wallet Balance',
        value: walletValue,
        icon: <AccountBalanceWallet fontSize="large" />,
        color: '#4caf50',
      },
      {
        title: 'Total Bookings',
        value: `${listStats.total || 0}`,
        icon: <DirectionsCar fontSize="large" />,
        color: '#2196f3',
      },
      {
        title: 'Upcoming Trips',
        value: `${listStats.upcoming || 0}`,
        icon: <EventNote fontSize="large" />,
        color: '#ff9800',
      },
      {
        title: 'Trips Completed',
        value: `${listStats.completed || 0}`,
        icon: <Star fontSize="large" />,
        color: '#ffc107',
      },
    ];
  }, [listStats.completed, listStats.total, listStats.upcoming, user?.wallet?.balance]);

  const recentBookings = useMemo(() => bookings.slice(0, 5), [bookings]);

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'completed':
        return 'success';
      case 'confirmed':
      case 'requested':
        return 'info';
      case 'in-progress':
        return 'warning';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  const handleOpenBooking = useCallback(
    (bookingId: string) => {
      setCancelError(null);
      setSelectedBookingId(bookingId);
      setDetailOpen(true);
    },
    []
  );

  const handleCloseDialog = () => {
    setDetailOpen(false);
    setSelectedBookingId(null);
    setCancelReason('');
    setCancelError(null);
    dispatch(clearCurrentBooking());
  };

  const handleCancelBooking = async () => {
    if (!selectedBookingId) {
      return;
    }
    setCancelError(null);
    setIsCancelling(true);
    try {
      await dispatch(
        cancelBooking({ bookingId: selectedBookingId, reason: cancelReason.trim() || undefined })
      ).unwrap();
      setCancelReason('');
      dispatch(fetchPassengerBookings({ limit: 5 }));
    } catch (error: any) {
      setCancelError(error?.message || 'Failed to cancel booking. Please try again.');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleOpenRatingDialog = (booking: any) => {
    setRatingBooking(booking);
    setRatingDialogOpen(true);
  };

  const handleSubmitRating = async (rating: number, comment: string) => {
    if (!ratingBooking) return;
    
    await dispatch(
      rateBooking({ bookingId: ratingBooking._id, payload: { rating, comment } })
    ).unwrap();
    
    // Refresh bookings to show updated rating
    dispatch(fetchPassengerBookings({ limit: 5 }));
    if (selectedBookingId) {
      dispatch(fetchBookingById(selectedBookingId));
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom fontWeight="bold">
        Welcome back, {user?.profile.firstName}!
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Manage your bookings and track your trips
      </Typography>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 3, mb: 4 }}>
        {stats.map((stat, index) => (
          <Card key={index}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    {stat.title}
                  </Typography>
                  <Typography variant="h4" fontWeight="bold">
                    {stat.value}
                  </Typography>
                </Box>
                <Box sx={{ color: stat.color }}>{stat.icon}</Box>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Paper sx={{ p: 3, mb: 4 }}>
        <Typography variant="h6" gutterBottom fontWeight="bold">
          Quick Actions
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
          <Button variant="contained" startIcon={<DirectionsCar />} onClick={() => navigate('/cars')}>
            Book a Car
          </Button>
          <Button variant="outlined" startIcon={<CalendarMonth />} onClick={() => navigate('/calendar')}>
            View Calendar
          </Button>
          <Button variant="outlined" startIcon={<ChatIcon />} onClick={() => navigate('/support')}>
            Support Chat
          </Button>
          <Button variant="outlined" startIcon={<AccountBalanceWallet />}>
            Add Money to Wallet
          </Button>
          <Button variant="outlined" startIcon={<EventNote />}>
            View All Bookings
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: 3, mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" fontWeight="bold">
            Recommended Cars
          </Typography>
          <Button size="small">View All Cars</Button>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2 }}>
          {featuredCars.map((car) => (
            <Card key={car.id}>
              <CardContent>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  {car.type}
                </Typography>
                <Typography variant="h6" gutterBottom>
                  {car.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Seating Capacity: {car.seating}
                </Typography>
                <Typography variant="body2" fontWeight="bold" sx={{ mt: 1 }}>
                  {car.rate}
                </Typography>
                <Chip
                  label={car.status}
                  size="small"
                  color={car.status === 'available' ? 'success' : car.status === 'maintenance' ? 'warning' : 'default'}
                  sx={{ mt: 2 }}
                />
                <Button variant="outlined" fullWidth sx={{ mt: 2 }}>
                  View Details
                </Button>
              </CardContent>
            </Card>
          ))}
        </Box>
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" fontWeight="bold">
            Recent Bookings
          </Typography>
          <Button size="small" disabled={!recentBookings.length}>
            View All
          </Button>
        </Box>
        {bookingError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {bookingError}
          </Alert>
        )}
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Booking ID</TableCell>
                <TableCell>Car</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Route</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {listLoading && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <CircularProgress size={24} />
                  </TableCell>
                </TableRow>
              )}
              {!listLoading && !recentBookings.length && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No bookings yet. Start by exploring the cars above.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {!listLoading &&
                recentBookings.map((booking) => (
                  <TableRow key={booking._id} hover>
                    <TableCell>{booking.bookingNumber}</TableCell>
                    <TableCell>
                      {typeof booking.carId === 'object' && booking.carId !== null && 'details' in booking.carId
                        ? `${booking.carId.details.make} ${booking.carId.details.model}`
                        : booking.carId}
                    </TableCell>
                    <TableCell>{formatDate(booking.tripDetails.pickupDateTime)}</TableCell>
                    <TableCell>
                      {`${booking.tripDetails.pickupLocation.city} → ${booking.tripDetails.dropLocation.city}`}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                      {formatCurrency(booking.pricing.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={booking.status.replace('-', ' ')}
                        color={getStatusColor(booking.status) as any}
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        {booking.status === 'in-progress' && (
                          <Button
                            size="small"
                            variant="contained"
                            color="primary"
                            startIcon={<GpsFixedIcon />}
                            onClick={() => navigate(`/tracking/${booking._id}`)}
                          >
                            Track
                          </Button>
                        )}
                        {booking.status === 'completed' && !booking.ratings?.byPassenger && (
                          <Button
                            size="small"
                            variant="contained"
                            color="warning"
                            startIcon={<Star />}
                            onClick={() => handleOpenRatingDialog(booking)}
                          >
                            Rate
                          </Button>
                        )}
                        {booking.status === 'completed' && booking.ratings?.byPassenger && (
                          <Chip
                            icon={<Star sx={{ fontSize: 16 }} />}
                            label={`${booking.ratings.byPassenger.overallRating}/5`}
                            size="small"
                            color="success"
                            variant="outlined"
                          />
                        )}
                        <Button size="small" onClick={() => handleOpenBooking(booking._id)}>
                          View
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={detailOpen} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h6">Booking Details</Typography>
          <IconButton onClick={handleCloseDialog} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {!activeBooking || isBookingLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : (
            <Stack spacing={3}>
              {cancelError && (
                <Alert severity="error" onClose={() => setCancelError(null)}>
                  {cancelError}
                </Alert>
              )}
              {successMessage && <Alert severity="success">{successMessage}</Alert>}
              <Box>
                <Typography variant="subtitle2" color="text.secondary">
                  Booking ID
                </Typography>
                <Typography variant="h6" fontWeight="bold">
                  {activeBooking.bookingNumber}
                </Typography>
                <Chip
                  label={activeBooking.status.replace('-', ' ')}
                  color={getStatusColor(activeBooking.status) as any}
                  size="small"
                  sx={{ mt: 1 }}
                />
              </Box>
              <Divider />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
                <Box>
                  <Typography variant="subtitle2" color="text.secondary">
                    Trip Details
                  </Typography>
                  <Typography variant="body1" fontWeight="bold" sx={{ mt: 1 }}>
                    {formatDate(activeBooking.tripDetails.pickupDateTime)} · {activeBooking.tripDetails.type}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {activeBooking.tripDetails.pickupLocation.city} → {activeBooking.tripDetails.dropLocation.city}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Passengers: {activeBooking.passengers.count}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="subtitle2" color="text.secondary">
                    Car & Driver
                  </Typography>
                  <Typography variant="body1" fontWeight="bold" sx={{ mt: 1 }}>
                    {typeof activeBooking.carId === 'object' && activeBooking.carId !== null && 'details' in activeBooking.carId
                      ? `${activeBooking.carId.details.make} ${activeBooking.carId.details.model}`
                      : activeBooking.carId}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Driver: {activeBooking.driver?.name || 'To be assigned'} ({activeBooking.driver?.phone || 'NA'})
                  </Typography>
                </Box>
              </Box>
              <Divider />
              <Box>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Pricing Breakdown
                </Typography>
                <Stack spacing={1.5}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">
                      Base Fare
                    </Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatCurrency(activeBooking.pricing.baseAmount)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">
                      Driver Charges
                    </Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatCurrency(activeBooking.pricing.driverCharges)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">
                      Fuel Charges
                    </Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatCurrency(activeBooking.pricing.fuelCharges)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">
                      Toll & Parking
                    </Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatCurrency(activeBooking.pricing.tollCharges)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">
                      Taxes & Platform Fee
                    </Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatCurrency(activeBooking.pricing.gst + activeBooking.pricing.platformFee)}
                    </Typography>
                  </Box>
                  {!!activeBooking.pricing.discount && (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">
                        Discounts
                      </Typography>
                      <Typography variant="body2" fontWeight="bold" sx={{ color: 'success.main' }}>
                        -{formatCurrency(activeBooking.pricing.discount)}
                      </Typography>
                    </Box>
                  )}
                  <Divider />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body1" fontWeight="bold">
                      Total Amount
                    </Typography>
                    <Typography variant="body1" fontWeight="bold">
                      {formatCurrency(activeBooking.pricing.totalAmount)}
                    </Typography>
                  </Box>
                </Stack>
              </Box>
              <Divider />
              {/* Rating Section for Completed Bookings */}
              {activeBooking.status === 'completed' && (
                <>
                  <Box>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                      Your Rating
                    </Typography>
                    {activeBooking.ratings?.byPassenger ? (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Rating
                          value={activeBooking.ratings.byPassenger.overallRating || 0}
                          readOnly
                          size="large"
                        />
                        <Typography variant="body1" fontWeight="bold">
                          {activeBooking.ratings.byPassenger.overallRating}/5
                        </Typography>
                      </Box>
                    ) : (
                      <Button
                        variant="contained"
                        color="warning"
                        startIcon={<Star />}
                        onClick={() => handleOpenRatingDialog(activeBooking)}
                      >
                        Rate This Trip
                      </Button>
                    )}
                    {activeBooking.ratings?.byPassenger?.comment && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1, fontStyle: 'italic' }}>
                        "{activeBooking.ratings.byPassenger.comment}"
                      </Typography>
                    )}
                  </Box>
                  <Divider />
                </>
              )}
              {activeBooking.status !== 'completed' && activeBooking.status !== 'cancelled' && (
                <Stack spacing={2}>
                  <Typography variant="subtitle2" color="text.secondary">
                    Need to cancel?
                  </Typography>
                  <TextField
                    label="Cancellation reason"
                    placeholder="Optional but appreciated"
                    minRows={2}
                    multiline
                    fullWidth
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                  />
                </Stack>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Close</Button>
          {activeBooking && ['confirmed', 'in-progress', 'completed'].includes(activeBooking.status) && (
            <Button
              variant="outlined"
              color="primary"
              startIcon={isDownloadingInvoice ? <CircularProgress size={16} /> : <Receipt />}
              disabled={isDownloadingInvoice}
              onClick={async () => {
                try {
                  setIsDownloadingInvoice(true);
                  await invoiceService.downloadInvoice(activeBooking._id);
                } catch (error) {
                  console.error('Invoice download failed:', error);
                  alert('Failed to download invoice. Please try again.');
                } finally {
                  setIsDownloadingInvoice(false);
                }
              }}
            >
              {isDownloadingInvoice ? 'Downloading...' : 'Download Invoice'}
            </Button>
          )}
          {activeBooking?.status === 'in-progress' && (
            <Button
              variant="contained"
              color="primary"
              startIcon={<GpsFixedIcon />}
              onClick={() => {
                handleCloseDialog();
                navigate(`/tracking/${activeBooking._id}`);
              }}
            >
              Track Trip
            </Button>
          )}
          {activeBooking && ['requested', 'confirmed'].includes(activeBooking.status) && (
            <Button
              variant="outlined"
              color="primary"
              startIcon={<Edit />}
              onClick={() => {
                setModifyBooking(activeBooking);
                setModifyDialogOpen(true);
              }}
            >
              Modify
            </Button>
          )}
          <Button
            color="error"
            variant="contained"
            disabled={
              !activeBooking ||
              isCancelling ||
              !['requested', 'confirmed'].includes(activeBooking.status)
            }
            onClick={handleCancelBooking}
          >
            {isCancelling ? 'Cancelling...' : 'Cancel Booking'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Rating Dialog */}
      <RatingDialog
        open={ratingDialogOpen}
        onClose={() => {
          setRatingDialogOpen(false);
          setRatingBooking(null);
        }}
        onSubmit={handleSubmitRating}
        bookingNumber={ratingBooking?.bookingNumber || ''}
        carName={
          ratingBooking?.carId && typeof ratingBooking.carId === 'object'
            ? `${ratingBooking.carId.details?.make || ''} ${ratingBooking.carId.details?.model || ''}`
            : 'Your Car'
        }
        driverName={ratingBooking?.driver?.name}
        tripDate={ratingBooking ? formatDate(ratingBooking.tripDetails?.pickupDateTime) : ''}
        existingRating={ratingBooking?.ratings?.byPassenger}
        ratingType="passenger"
      />

      {/* Booking Modification Dialog */}
      <BookingModificationDialog
        open={modifyDialogOpen}
        onClose={() => {
          setModifyDialogOpen(false);
          setModifyBooking(null);
        }}
        booking={modifyBooking}
        onModified={(updatedBooking) => {
          // Refresh the bookings list
          dispatch(fetchPassengerBookings({ limit: 5 }));
          // Close both dialogs
          setModifyDialogOpen(false);
          setModifyBooking(null);
          handleCloseDialog();
        }}
      />
    </Container>
  );
};

export default PassengerDashboard;
