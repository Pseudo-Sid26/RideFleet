import React, { useEffect } from 'react';
import { Container, Typography, Box, Breadcrumbs, Link } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { NavigateNext } from '@mui/icons-material';
import BookingCalendar from '../components/common/BookingCalendar';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootState } from '../store';
import { fetchPassengerBookings, fetchOwnerBookings } from '../features/bookings/bookingSlice';

const BookingCalendarPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state: RootState) => state.auth);
  const {
    list: passengerBookings,
    listLoading,
    ownerList: ownerBookings,
    ownerListLoading,
    error,
  } = useAppSelector((state: RootState) => state.bookings);

  // Fetch bookings based on user role
  useEffect(() => {
    if (user?.role === 'owner') {
      dispatch(fetchOwnerBookings({ limit: 100 })); // Fetch more for calendar view
    } else {
      dispatch(fetchPassengerBookings({ limit: 100 }));
    }
  }, [dispatch, user?.role]);

  const bookings = user?.role === 'owner' ? ownerBookings : passengerBookings;
  const loading = user?.role === 'owner' ? ownerListLoading : listLoading;

  const handleBookingClick = (booking: any) => {
    // Navigate to booking details or trip tracking
    if (booking.status === 'in-progress') {
      if (user?.role === 'owner') {
        navigate(`/owner/trip/${booking._id}`);
      } else {
        navigate(`/tracking/${booking._id}`);
      }
    }
    // Otherwise the calendar's built-in detail dialog will show
  };

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Breadcrumbs separator={<NavigateNext fontSize="small" />} sx={{ mb: 2 }}>
        <Link 
          color="inherit" 
          href="#" 
          onClick={(e) => { e.preventDefault(); navigate('/'); }}
          underline="hover"
        >
          Home
        </Link>
        {user?.role === 'owner' ? (
          <Link 
            color="inherit" 
            href="#" 
            onClick={(e) => { e.preventDefault(); navigate('/owner/dashboard'); }}
            underline="hover"
          >
            Owner Dashboard
          </Link>
        ) : (
          <Link 
            color="inherit" 
            href="#" 
            onClick={(e) => { e.preventDefault(); navigate('/passenger/dashboard'); }}
            underline="hover"
          >
            Dashboard
          </Link>
        )}
        <Typography color="text.primary">Booking Calendar</Typography>
      </Breadcrumbs>

      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" gutterBottom fontWeight="bold">
          Booking Calendar
        </Typography>
        <Typography variant="body1" color="text.secondary">
          View and manage your bookings in a calendar format. Click on any booking to see details.
        </Typography>
      </Box>

      <BookingCalendar 
        bookings={bookings}
        loading={loading}
        error={error || undefined}
        onBookingClick={handleBookingClick}
      />
    </Container>
  );
};

export default BookingCalendarPage;
