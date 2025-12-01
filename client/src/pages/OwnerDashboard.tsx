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
  Avatar,
  Stack,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
} from '@mui/material';
import {
  AccountBalanceWallet,
  DirectionsCar,
  TrendingUp,
  Star,
  Add,
  Visibility,
  Close,
  CheckCircle,
  Cancel,
  Edit,
  GpsFixed,
  LocationOn,
  Receipt,
  Person as PersonIcon,
  CalendarMonth,
  Chat as ChatIcon,
  Download as DownloadIcon,
  SupportAgent as SupportIcon,
} from '@mui/icons-material';
import { RootState } from '../store';
import { useAppDispatch, useAppSelector } from '../hooks';
import { fetchOwnerCars } from '../features/cars/carSlice';
import invoiceService from '../services/invoice.service';
import RatingDialog from '../components/common/RatingDialog';
import DriverAssignmentDialog from '../components/common/DriverAssignmentDialog';
import {
  fetchOwnerBookings,
  acceptBooking,
  rejectBooking,
  clearSuccessMessage,
  clearError,
  rateBooking,
} from '../features/bookings/bookingSlice';

const OwnerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state: RootState) => state.auth);
  const { ownerItems, isOwnerLoading, error: carsError } = useAppSelector((state: RootState) => state.cars);
  const {
    ownerList: bookings,
    ownerStats,
    ownerListLoading,
    isSaving,
    error: bookingError,
    successMessage,
  } = useAppSelector((state: RootState) => state.bookings);

  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [ratingDialogOpen, setRatingDialogOpen] = useState(false);
  const [ratingBooking, setRatingBooking] = useState<any>(null);
  const [driverDialogOpen, setDriverDialogOpen] = useState(false);
  const [selectedBookingForDriver, setSelectedBookingForDriver] = useState<any>(null);

  useEffect(() => {
    if (user?.role === 'owner' && !ownerItems.length && !isOwnerLoading && !carsError) {
      dispatch(fetchOwnerCars(user.id));
    }
  }, [user?.role, user?.id, ownerItems.length, isOwnerLoading, carsError, dispatch]);

  useEffect(() => {
    if (user?.role === 'owner' && !bookings.length && !ownerListLoading) {
      dispatch(fetchOwnerBookings({ limit: 10 }));
    }
  }, [user?.role, bookings.length, ownerListLoading, dispatch]);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => dispatch(clearSuccessMessage()), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage, dispatch]);

  const displayCars = useMemo(() => {
    if (!ownerItems.length) {
      return [];
    }

    return ownerItems.map((car) => ({
      id: car._id,
      name: `${car.details.make} ${car.details.model}`,
      type: car.category.type,
      registration: car.details.registrationNumber,
      seating: car.category.seatingCapacity,
      status: car.availability.status,
      bookings: car.statistics?.totalTrips || 0,
      earnings: car.statistics?.totalEarnings || 0,
      image: car.images?.[0] || 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=100&h=100&fit=crop',
    }));
  }, [ownerItems]);

  const formatCurrency = (value: number | undefined) => `₹${(value || 0).toLocaleString()}`;

  const stats = useMemo(() => {
    const totalEarnings = ownerItems.reduce((sum, car) => sum + (car.statistics?.totalEarnings || 0), 0);
    const totalBookings = ownerItems.reduce((sum, car) => sum + (car.statistics?.totalTrips || 0), 0);
    const activeCars = ownerItems.filter((car) => car.availability.status === 'available').length;
    const totalRatings = ownerItems.filter(car => car.ratings?.average).length;
    const averageRating = totalRatings > 0
      ? (ownerItems.reduce((sum, car) => sum + (car.ratings?.average || 0), 0) / totalRatings).toFixed(1)
      : 'N/A';

    return [
      {
        title: 'Total Earnings',
        value: formatCurrency(totalEarnings),
        icon: <AccountBalanceWallet fontSize="large" />,
        color: '#4caf50',
        change: `${activeCars} Active cars`
      },
      {
        title: 'My Cars',
        value: `${ownerItems.length}`,
        icon: <DirectionsCar fontSize="large" />,
        color: '#2196f3',
        change: `${activeCars} Available`,
      },
      {
        title: 'Total Bookings',
        value: `${ownerStats.total || totalBookings}`,
        icon: <TrendingUp fontSize="large" />,
        color: '#ff9800',
        change: `${ownerStats.pending || 0} Pending`,
      },
      {
        title: 'Average Rating',
        value: averageRating,
        icon: <Star fontSize="large" />,
        color: '#ffc107',
        change: `Across ${ownerItems.length} cars`,
      },
    ];
  }, [ownerItems, ownerStats]);

  const recentBookings = useMemo(() => bookings.slice(0, 10), [bookings]);

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active':
      case 'available':
      case 'confirmed':
        return 'success';
      case 'requested':
      case 'pending':
        return 'warning';
      case 'maintenance':
      case 'rejected':
      case 'cancelled':
        return 'error';
      case 'in-progress':
        return 'info';
      case 'completed':
        return 'success';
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

  const handleAcceptBooking = useCallback(
    async (bookingId: string) => {
      try {
        await dispatch(acceptBooking(bookingId)).unwrap();
        dispatch(fetchOwnerBookings({ limit: 10 }));
      } catch (error) {
        console.error('Failed to accept booking:', error);
      }
    },
    [dispatch]
  );

  const handleOpenRejectDialog = (bookingId: string) => {
    setSelectedBookingId(bookingId);
    setRejectReason('');
    setRejectDialogOpen(true);
  };

  const handleRejectBooking = async () => {
    if (!selectedBookingId) return;
    try {
      await dispatch(rejectBooking({ bookingId: selectedBookingId, reason: rejectReason.trim() || undefined })).unwrap();
      setRejectDialogOpen(false);
      setSelectedBookingId(null);
      setRejectReason('');
      dispatch(fetchOwnerBookings({ limit: 10 }));
    } catch (error) {
      console.error('Failed to reject booking:', error);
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
    dispatch(fetchOwnerBookings({ limit: 10 }));
  };

  const getPassengerName = (booking: any) => {
    if (typeof booking.passengerId === 'object' && booking.passengerId?.profile) {
      return `${booking.passengerId.profile.firstName || ''} ${booking.passengerId.profile.lastName || ''}`.trim() || 'Passenger';
    }
    return booking.passengers?.contactPerson?.name || 'Passenger';
  };

  const getCarName = (booking: any) => {
    if (typeof booking.carId === 'object' && booking.carId?.details) {
      return `${booking.carId.details.make} ${booking.carId.details.model}`;
    }
    return 'Car';
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom fontWeight="bold">
        Welcome, {user?.profile?.firstName || 'Owner'}!
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Manage your cars and track your earnings
      </Typography>

      {successMessage && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => dispatch(clearSuccessMessage())}>
          {successMessage}
        </Alert>
      )}
      {(bookingError || carsError) && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => dispatch(clearError())}>
          {bookingError || carsError}
        </Alert>
      )}

      {/* Stats Cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr 1fr' }, gap: 3, mb: 4 }}>
        {stats.map((stat, index) => (
          <Card key={index}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    {stat.title}
                  </Typography>
                  <Typography variant="h4" fontWeight="bold" gutterBottom>
                    {stat.value}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {stat.change}
                  </Typography>
                </Box>
                <Box sx={{ color: stat.color }}>{stat.icon}</Box>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Quick Actions */}
      <Paper sx={{ p: 3, mb: 4 }}>
        <Typography variant="h6" gutterBottom fontWeight="bold">
          Quick Actions
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
          <Button variant="contained" startIcon={<Add />} onClick={() => navigate('/owner/cars/add')}>
            Add New Car
          </Button>
          <Button variant="outlined" startIcon={<PersonIcon />} onClick={() => navigate('/owner/drivers')}>
            Manage Drivers
          </Button>
          <Button variant="outlined" startIcon={<CalendarMonth />} onClick={() => navigate('/owner/calendar')}>
            View Calendar
          </Button>
          <Button variant="outlined" startIcon={<ChatIcon />} onClick={() => navigate('/support')}>
            Messages
          </Button>
          <Button variant="contained" color="secondary" startIcon={<SupportIcon />} onClick={() => navigate('/support')}>
            Contact Support
          </Button>
          <Button variant="outlined" startIcon={<DownloadIcon />} onClick={() => navigate('/export')}>
            Export Reports
          </Button>
          <Button variant="outlined" startIcon={<AccountBalanceWallet />}>
            Withdraw Earnings
          </Button>
          <Button variant="outlined" startIcon={<TrendingUp />}>
            View Analytics
          </Button>
        </Stack>
      </Paper>

      {/* My Cars */}
      <Paper sx={{ p: 3, mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" fontWeight="bold">
            My Cars
          </Typography>
          <Button size="small" startIcon={<Add />} onClick={() => navigate('/owner/cars/add')}>
            Add Car
          </Button>
        </Box>
        {isOwnerLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        )}
        {!isOwnerLoading && displayCars.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <DirectionsCar sx={{ fontSize: 64, color: 'text.secondary', opacity: 0.5, mb: 2 }} />
            <Typography color="text.secondary" gutterBottom>
              You haven't added any cars yet
            </Typography>
            <Button variant="contained" startIcon={<Add />} onClick={() => navigate('/owner/cars/add')} sx={{ mt: 2 }}>
              Add Your First Car
            </Button>
          </Box>
        )}
        {!isOwnerLoading && displayCars.length > 0 && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
            {displayCars.map((car) => (
              <Card key={car.id}>
                <Box sx={{ display: 'flex', p: 2 }}>
                  <Avatar
                    src={car.image}
                    variant="rounded"
                    sx={{ width: 80, height: 80, mr: 2 }}
                  />
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="h6" gutterBottom>
                      {car.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      {car.registration} • {car.seating} Seater
                    </Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
                      <Chip
                        label={car.status === 'available' ? 'Active' : car.status}
                        color={getStatusColor(car.status) as any}
                        size="small"
                      />
                      <Typography variant="body2" fontWeight="bold" color="primary">
                        {formatCurrency(car.earnings)}
                      </Typography>
                    </Box>
                  </Box>
                </Box>
                <Box sx={{ px: 2, pb: 2, display: 'flex', gap: 1 }}>
                  <Button 
                    size="small" 
                    startIcon={<Visibility />} 
                    onClick={() => navigate(`/cars/${car.id}`)}
                    sx={{ flex: 1 }}
                  >
                    View
                  </Button>
                  <Button 
                    size="small" 
                    startIcon={<Edit />} 
                    onClick={() => navigate(`/owner/cars/${car.id}/edit`)}
                    color="primary"
                    variant="outlined"
                    sx={{ flex: 1 }}
                  >
                    Edit
                  </Button>
                </Box>
              </Card>
            ))}
          </Box>
        )}
      </Paper>

      {/* Recent Booking Requests */}
      <Paper sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" fontWeight="bold">
            Booking Requests
          </Typography>
          <Button size="small" disabled={!recentBookings.length}>
            View All
          </Button>
        </Box>
        {ownerListLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        )}
        {!ownerListLoading && recentBookings.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <TrendingUp sx={{ fontSize: 64, color: 'text.secondary', opacity: 0.5, mb: 2 }} />
            <Typography color="text.secondary">
              No booking requests yet. Add more cars to increase visibility!
            </Typography>
          </Box>
        )}
        {!ownerListLoading && recentBookings.length > 0 && (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Booking ID</TableCell>
                  <TableCell>Passenger</TableCell>
                  <TableCell>Car</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Route</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="center">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {recentBookings.map((booking) => (
                  <TableRow key={booking._id} hover>
                    <TableCell>{booking.bookingNumber}</TableCell>
                    <TableCell>{getPassengerName(booking)}</TableCell>
                    <TableCell>{getCarName(booking)}</TableCell>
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
                    <TableCell align="center">
                      {booking.status === 'requested' ? (
                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                          <Button
                            size="small"
                            variant="contained"
                            color="success"
                            startIcon={<CheckCircle />}
                            disabled={isSaving}
                            onClick={() => handleAcceptBooking(booking._id)}
                          >
                            Accept
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            startIcon={<Cancel />}
                            disabled={isSaving}
                            onClick={() => handleOpenRejectDialog(booking._id)}
                          >
                            Reject
                          </Button>
                        </Box>
                      ) : booking.status === 'in-progress' ? (
                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                          <Button
                            size="small"
                            variant="contained"
                            color="primary"
                            startIcon={<GpsFixed />}
                            onClick={() => navigate(`/tracking/${booking._id}`)}
                          >
                            Track
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<LocationOn />}
                            onClick={() => navigate(`/owner/trip/${booking._id}`)}
                          >
                            Update
                          </Button>
                        </Box>
                      ) : ['confirmed', 'completed'].includes(booking.status) ? (
                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
                          {booking.status === 'confirmed' && (
                            <Button
                              size="small"
                              variant="contained"
                              color="primary"
                              startIcon={<PersonIcon />}
                              onClick={() => {
                                setSelectedBookingForDriver(booking);
                                setDriverDialogOpen(true);
                              }}
                            >
                              {booking.driver?.name ? 'Change Driver' : 'Assign Driver'}
                            </Button>
                          )}
                          {booking.status === 'completed' && !booking.ratings?.byOwner && (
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
                          {booking.status === 'completed' && booking.ratings?.byOwner && (
                            <Chip
                              icon={<Star sx={{ fontSize: 16 }} />}
                              label={`${booking.ratings.byOwner.passengerRating}/5`}
                              size="small"
                              color="success"
                              variant="outlined"
                            />
                          )}
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Receipt />}
                            onClick={async () => {
                              try {
                                await invoiceService.downloadInvoice(booking._id);
                              } catch (error) {
                                console.error('Invoice download failed:', error);
                                alert('Failed to download invoice.');
                              }
                            }}
                          >
                            Invoice
                          </Button>
                          <Button size="small" onClick={() => navigate(`/tracking/${booking._id}`)}>
                            View
                          </Button>
                        </Box>
                      ) : (
                        <Button size="small" onClick={() => navigate(`/tracking/${booking._id}`)}>
                          View
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onClose={() => setRejectDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">Reject Booking</Typography>
          <IconButton onClick={() => setRejectDialogOpen(false)} size="small">
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Please provide a reason for rejecting this booking. The passenger will be notified.
          </Typography>
          <TextField
            label="Rejection Reason"
            placeholder="e.g., Car not available, Schedule conflict, etc."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            multiline
            rows={3}
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleRejectBooking}
            disabled={isSaving}
          >
            {isSaving ? 'Rejecting...' : 'Reject Booking'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Rating Dialog for Owners to rate passengers */}
      <RatingDialog
        open={ratingDialogOpen}
        onClose={() => {
          setRatingDialogOpen(false);
          setRatingBooking(null);
        }}
        onSubmit={handleSubmitRating}
        bookingNumber={ratingBooking?.bookingNumber || ''}
        carName={getCarName(ratingBooking || {})}
        tripDate={ratingBooking ? formatDate(ratingBooking.tripDetails?.pickupDateTime) : ''}
        existingRating={
          ratingBooking?.ratings?.byOwner
            ? { overallRating: ratingBooking.ratings.byOwner.passengerRating, comment: ratingBooking.ratings.byOwner.comment }
            : undefined
        }
        ratingType="owner"
        targetName={getPassengerName(ratingBooking || {})}
      />

      {/* Driver Assignment Dialog */}
      <DriverAssignmentDialog
        open={driverDialogOpen}
        onClose={() => {
          setDriverDialogOpen(false);
          setSelectedBookingForDriver(null);
        }}
        booking={selectedBookingForDriver}
        onSuccess={() => {
          dispatch(fetchOwnerBookings({ limit: 10 }));
        }}
      />
    </Container>
  );
};

export default OwnerDashboard;
