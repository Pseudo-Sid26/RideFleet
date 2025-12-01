import React, { useState, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Button,
  Chip,
  Tooltip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Avatar,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  useTheme,
  alpha,
} from '@mui/material';
import {
  ChevronLeft,
  ChevronRight,
  Today as TodayIcon,
  DirectionsCar as CarIcon,
  Person as PersonIcon,
  LocationOn as LocationIcon,
  AccessTime as TimeIcon,
  CalendarMonth as CalendarIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, addMonths, subMonths, isSameMonth, isSameDay, parseISO, isWithinInterval } from 'date-fns';

interface Booking {
  _id: string;
  bookingNumber: string;
  tripDetails: {
    type: string;
    pickupLocation: { city: string; address: string };
    dropLocation: { city: string; address: string };
    pickupDateTime: string;
    returnDateTime?: string;
  };
  status: string;
  pricing: { totalAmount: number };
  carId?: string | {
    _id: string;
    details: { make: string; model: string };
    images: string[];
  };
  passengerId?: string | {
    _id: string;
    profile: { firstName: string; lastName: string };
    phone: string;
  };
  driver?: {
    name: string;
    phone: string;
  };
}

interface BookingCalendarProps {
  // Accept flexible booking types from app to avoid strict type mismatches
  bookings: any[];
  loading?: boolean;
  error?: string;
  onDateSelect?: (date: Date) => void;
  onBookingClick?: (booking: any) => void;
}

const BookingCalendar: React.FC<BookingCalendarProps> = ({
  bookings,
  loading = false,
  error,
  onDateSelect,
  onBookingClick,
}) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedBookings, setSelectedBookings] = useState<Booking[]>([]);

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Generate calendar days
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const days: Date[] = [];
    let day = startDate;

    while (day <= endDate) {
      days.push(day);
      day = addDays(day, 1);
    }

    return days;
  }, [currentDate]);

  // Get bookings for a specific date
  const getBookingsForDate = (date: Date): Booking[] => {
    return bookings.filter((booking) => {
      const pickupDate = parseISO(booking.tripDetails.pickupDateTime);
      const returnDate = booking.tripDetails.returnDateTime
        ? parseISO(booking.tripDetails.returnDateTime)
        : pickupDate;

      // Check if the date falls within the booking period
      return (
        isSameDay(date, pickupDate) ||
        isSameDay(date, returnDate) ||
        isWithinInterval(date, { start: pickupDate, end: returnDate })
      );
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return theme.palette.success.main;
      case 'in-progress':
        return theme.palette.info.main;
      case 'requested':
        return theme.palette.warning.main;
      case 'completed':
        return theme.palette.grey[500];
      case 'cancelled':
        return theme.palette.error.main;
      default:
        return theme.palette.grey[400];
    }
  };

  const handleDateClick = (date: Date) => {
    const dayBookings = getBookingsForDate(date);
    setSelectedDate(date);
    setSelectedBookings(dayBookings);
    
    if (dayBookings.length > 0) {
      setDetailsOpen(true);
    }
    
    onDateSelect?.(date);
  };

  const handlePrevMonth = () => {
    setCurrentDate(subMonths(currentDate, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(addMonths(currentDate, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const formatCurrency = (amount: number) => `₹${amount.toLocaleString()}`;

  // Count bookings by status for stats
  const stats = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    
    const monthBookings = bookings.filter((b) => {
      const pickupDate = parseISO(b.tripDetails.pickupDateTime);
      return isWithinInterval(pickupDate, { start: monthStart, end: monthEnd });
    });

    return {
      total: monthBookings.length,
      confirmed: monthBookings.filter((b) => b.status === 'confirmed').length,
      inProgress: monthBookings.filter((b) => b.status === 'in-progress').length,
      completed: monthBookings.filter((b) => b.status === 'completed').length,
    };
  }, [bookings, currentDate]);

  return (
    <Paper sx={{ p: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box display="flex" alignItems="center" gap={2}>
          <CalendarIcon color="primary" />
          <Typography variant="h6" fontWeight="bold">
            Booking Calendar
          </Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={1}>
          <Button size="small" startIcon={<TodayIcon />} onClick={handleToday}>
            Today
          </Button>
          <IconButton onClick={handlePrevMonth}>
            <ChevronLeft />
          </IconButton>
          <Typography variant="h6" sx={{ minWidth: 150, textAlign: 'center' }}>
            {format(currentDate, 'MMMM yyyy')}
          </Typography>
          <IconButton onClick={handleNextMonth}>
            <ChevronRight />
          </IconButton>
        </Box>
      </Box>

      {/* Stats */}
      <Box display="flex" gap={2} mb={3} flexWrap="wrap">
        <Chip
          label={`${stats.total} Total Bookings`}
          color="primary"
          variant="outlined"
        />
        <Chip
          label={`${stats.confirmed} Confirmed`}
          sx={{ bgcolor: alpha(theme.palette.success.main, 0.1), color: 'success.main' }}
        />
        <Chip
          label={`${stats.inProgress} In Progress`}
          sx={{ bgcolor: alpha(theme.palette.info.main, 0.1), color: 'info.main' }}
        />
        <Chip
          label={`${stats.completed} Completed`}
          sx={{ bgcolor: alpha(theme.palette.grey[500], 0.1) }}
        />
      </Box>

      {loading && (
        <Box display="flex" justifyContent="center" py={4}>
          <CircularProgress />
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!loading && !error && (
        <>
          {/* Week days header */}
          <Box
            display="grid"
            gridTemplateColumns="repeat(7, 1fr)"
            gap={1}
            mb={1}
          >
            {weekDays.map((day) => (
              <Box
                key={day}
                textAlign="center"
                py={1}
                sx={{
                  bgcolor: 'grey.100',
                  borderRadius: 1,
                  fontWeight: 'bold',
                }}
              >
                <Typography variant="body2" fontWeight="bold">
                  {day}
                </Typography>
              </Box>
            ))}
          </Box>

          {/* Calendar grid */}
          <Box
            display="grid"
            gridTemplateColumns="repeat(7, 1fr)"
            gap={1}
          >
            {calendarDays.map((day, index) => {
              const dayBookings = getBookingsForDate(day);
              const isCurrentMonth = isSameMonth(day, currentDate);
              const isToday = isSameDay(day, new Date());
              const isSelected = selectedDate && isSameDay(day, selectedDate);

              return (
                <Box
                  key={index}
                  onClick={() => handleDateClick(day)}
                  sx={{
                    minHeight: 100,
                    p: 1,
                    border: '1px solid',
                    borderColor: isSelected ? 'primary.main' : 'divider',
                    borderRadius: 1,
                    bgcolor: isToday
                      ? alpha(theme.palette.primary.main, 0.1)
                      : isCurrentMonth
                      ? 'background.paper'
                      : 'grey.50',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    '&:hover': {
                      bgcolor: alpha(theme.palette.primary.main, 0.05),
                      borderColor: 'primary.light',
                    },
                  }}
                >
                  <Typography
                    variant="body2"
                    fontWeight={isToday ? 'bold' : 'normal'}
                    color={isCurrentMonth ? 'text.primary' : 'text.disabled'}
                    sx={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      bgcolor: isToday ? 'primary.main' : 'transparent',
                      color: isToday ? 'white' : undefined,
                    }}
                  >
                    {format(day, 'd')}
                  </Typography>

                  {/* Booking indicators */}
                  <Box mt={0.5}>
                    {dayBookings.slice(0, 3).map((booking) => (
                      <Tooltip
                        key={booking._id}
                        title={`${booking.bookingNumber} - ${booking.tripDetails.pickupLocation.city} to ${booking.tripDetails.dropLocation.city}`}
                      >
                        <Box
                          sx={{
                            height: 6,
                            borderRadius: 1,
                            bgcolor: getStatusColor(booking.status),
                            mb: 0.5,
                          }}
                        />
                      </Tooltip>
                    ))}
                    {dayBookings.length > 3 && (
                      <Typography variant="caption" color="text.secondary">
                        +{dayBookings.length - 3} more
                      </Typography>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>

          {/* Legend */}
          <Box display="flex" gap={2} mt={3} flexWrap="wrap" justifyContent="center">
            {[
              { status: 'confirmed', label: 'Confirmed', color: theme.palette.success.main },
              { status: 'in-progress', label: 'In Progress', color: theme.palette.info.main },
              { status: 'requested', label: 'Requested', color: theme.palette.warning.main },
              { status: 'completed', label: 'Completed', color: theme.palette.grey[500] },
              { status: 'cancelled', label: 'Cancelled', color: theme.palette.error.main },
            ].map((item) => (
              <Box key={item.status} display="flex" alignItems="center" gap={0.5}>
                <Box
                  sx={{
                    width: 12,
                    height: 12,
                    borderRadius: 1,
                    bgcolor: item.color,
                  }}
                />
                <Typography variant="caption">{item.label}</Typography>
              </Box>
            ))}
          </Box>
        </>
      )}

      {/* Booking Details Dialog */}
      <Dialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={1}>
            <CalendarIcon color="primary" />
            <Typography variant="h6">
              Bookings on {selectedDate && format(selectedDate, 'MMMM d, yyyy')}
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent dividers>
          {selectedBookings.length === 0 ? (
            <Typography color="text.secondary" textAlign="center" py={3}>
              No bookings on this date
            </Typography>
          ) : (
            <List>
              {selectedBookings.map((booking, index) => (
                <React.Fragment key={booking._id}>
                  {index > 0 && <Divider />}
                  <ListItem
                    sx={{ cursor: 'pointer' }}
                    onClick={() => {
                      if (onBookingClick) {
                        onBookingClick(booking);
                      } else {
                        navigate(`/tracking/${booking._id}`);
                      }
                      setDetailsOpen(false);
                    }}
                  >
                    <ListItemAvatar>
                      <Avatar
                        src={typeof booking.carId === 'object' ? booking.carId?.images?.[0] : undefined}
                        variant="rounded"
                      >
                        <CarIcon />
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Box display="flex" alignItems="center" gap={1}>
                          <Typography fontWeight="medium">
                            {booking.bookingNumber}
                          </Typography>
                          <Chip
                            label={booking.status}
                            size="small"
                            sx={{
                              bgcolor: alpha(getStatusColor(booking.status), 0.2),
                              color: getStatusColor(booking.status),
                              textTransform: 'capitalize',
                            }}
                          />
                        </Box>
                      }
                      secondary={
                        <Box mt={1}>
                          {typeof booking.carId === 'object' && booking.carId && (
                            <Typography variant="body2" display="flex" alignItems="center" gap={0.5}>
                              <CarIcon fontSize="small" color="action" />
                              {booking.carId.details.make} {booking.carId.details.model}
                            </Typography>
                          )}
                          <Typography variant="body2" display="flex" alignItems="center" gap={0.5}>
                            <LocationIcon fontSize="small" color="action" />
                            {booking.tripDetails.pickupLocation.city} → {booking.tripDetails.dropLocation.city}
                          </Typography>
                          <Typography variant="body2" display="flex" alignItems="center" gap={0.5}>
                            <TimeIcon fontSize="small" color="action" />
                            {format(parseISO(booking.tripDetails.pickupDateTime), 'h:mm a')}
                          </Typography>
                          {typeof booking.passengerId === 'object' && booking.passengerId && (
                            <Typography variant="body2" display="flex" alignItems="center" gap={0.5}>
                              <PersonIcon fontSize="small" color="action" />
                              {booking.passengerId.profile.firstName} {booking.passengerId.profile.lastName}
                            </Typography>
                          )}
                          <Typography variant="body2" fontWeight="bold" mt={1}>
                            {formatCurrency(booking.pricing.totalAmount)}
                          </Typography>
                        </Box>
                      }
                    />
                  </ListItem>
                </React.Fragment>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailsOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};

export default BookingCalendar;
