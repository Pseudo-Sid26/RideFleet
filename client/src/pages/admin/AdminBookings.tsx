import React, { useEffect, useState } from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  CircularProgress,
  Alert,
  TextField,
  MenuItem,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import { Edit, Visibility } from '@mui/icons-material';
import { RootState } from '../../store';
import { useAppDispatch, useAppSelector } from '../../hooks';
import {
  fetchBookings,
  updateBookingStatus,
  clearError,
  clearSuccessMessage,
} from '../../features/admin/adminSlice';

const AdminBookings: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user: currentUser } = useAppSelector((state: RootState) => state.auth);
  const { bookings, bookingsPagination, isLoading, isSaving, error, successMessage } = useAppSelector(
    (state: RootState) => state.admin
  );

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [statusFilter, setStatusFilter] = useState('');
  const [statusDialog, setStatusDialog] = useState<{ open: boolean; booking: any }>({ open: false, booking: null });
  const [newStatus, setNewStatus] = useState('');
  const [viewDialog, setViewDialog] = useState<{ open: boolean; booking: any }>({ open: false, booking: null });

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      dispatch(
        fetchBookings({
          page: page + 1,
          limit: rowsPerPage,
          status: statusFilter || undefined,
        })
      );
    }
  }, [currentUser?.role, dispatch, page, rowsPerPage, statusFilter]);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => dispatch(clearSuccessMessage()), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage, dispatch]);

  const handleStatusChange = async () => {
    if (!statusDialog.booking || !newStatus) return;
    await dispatch(updateBookingStatus({ id: statusDialog.booking._id, status: newStatus }));
    setStatusDialog({ open: false, booking: null });
    setNewStatus('');
    dispatch(fetchBookings({ page: page + 1, limit: rowsPerPage, status: statusFilter || undefined }));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'success';
      case 'pending':
        return 'warning';
      case 'active':
        return 'info';
      case 'completed':
        return 'primary';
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

  const formatDateTime = (value: string) =>
    new Date(value).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const formatPrice = (value: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);

  if (currentUser?.role !== 'admin') {
    return (
      <Container maxWidth="sm" sx={{ mt: 8 }}>
        <Alert severity="error">You do not have permission to access this page.</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom fontWeight="bold">
        Booking Management
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        View and manage all platform bookings
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => dispatch(clearError())}>
          {error}
        </Alert>
      )}
      {successMessage && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => dispatch(clearSuccessMessage())}>
          {successMessage}
        </Alert>
      )}

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            select
            label="Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            size="small"
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="">All Status</MenuItem>
            <MenuItem value="pending">Pending</MenuItem>
            <MenuItem value="confirmed">Confirmed</MenuItem>
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="completed">Completed</MenuItem>
            <MenuItem value="cancelled">Cancelled</MenuItem>
          </TextField>
        </Box>
      </Paper>

      {/* Bookings Table */}
      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Booking ID</TableCell>
                <TableCell>Car</TableCell>
                <TableCell>Renter</TableCell>
                <TableCell>Period</TableCell>
                <TableCell>Total</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Payment</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    <CircularProgress size={24} />
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && bookings.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No bookings found
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {!isLoading &&
                bookings.map((booking: any) => (
                  <TableRow key={booking._id} hover>
                    <TableCell>
                      <Typography variant="body2" fontFamily="monospace">
                        {booking._id.slice(-8).toUpperCase()}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {typeof booking.car === 'object'
                        ? `${booking.car?.brand} ${booking.car?.model}`
                        : booking.car}
                    </TableCell>
                    <TableCell>
                      {typeof booking.renter === 'object'
                        ? `${booking.renter?.profile?.firstName || ''} ${booking.renter?.profile?.lastName || ''}`
                        : booking.renter}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {formatDate(booking.startDate)} - {formatDate(booking.endDate)}
                      </Typography>
                    </TableCell>
                    <TableCell>{formatPrice(booking.totalAmount || 0)}</TableCell>
                    <TableCell>
                      <Chip label={booking.status} color={getStatusColor(booking.status)} size="small" />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={booking.payment?.status || 'pending'}
                        color={booking.payment?.status === 'completed' ? 'success' : 'warning'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => setViewDialog({ open: true, booking })}
                          title="View Details"
                        >
                          <Visibility fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          color="secondary"
                          onClick={() => {
                            setStatusDialog({ open: true, booking });
                            setNewStatus(booking.status);
                          }}
                          title="Change Status"
                        >
                          <Edit fontSize="small" />
                        </IconButton>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={bookingsPagination.total}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 20, 50]}
        />
      </Paper>

      {/* View Details Dialog */}
      <Dialog open={viewDialog.open} onClose={() => setViewDialog({ open: false, booking: null })} maxWidth="md" fullWidth>
        <DialogTitle>Booking Details</DialogTitle>
        <DialogContent>
          {viewDialog.booking && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3, mt: 1 }}>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Booking Information
                </Typography>
                <Typography variant="body2" gutterBottom>
                  <strong>Booking ID:</strong> {viewDialog.booking._id}
                </Typography>
                <Typography variant="body2" gutterBottom>
                  <strong>Status:</strong>{' '}
                  <Chip label={viewDialog.booking.status} color={getStatusColor(viewDialog.booking.status)} size="small" />
                </Typography>
                <Typography variant="body2" gutterBottom>
                  <strong>Start:</strong> {formatDateTime(viewDialog.booking.startDate)}
                </Typography>
                <Typography variant="body2" gutterBottom>
                  <strong>End:</strong> {formatDateTime(viewDialog.booking.endDate)}
                </Typography>
                <Typography variant="body2" gutterBottom>
                  <strong>Created:</strong> {formatDateTime(viewDialog.booking.createdAt)}
                </Typography>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Car Details
                </Typography>
                {typeof viewDialog.booking.car === 'object' ? (
                  <>
                    <Typography variant="body2" gutterBottom>
                      <strong>Car:</strong> {viewDialog.booking.car?.brand} {viewDialog.booking.car?.model}
                    </Typography>
                    <Typography variant="body2" gutterBottom>
                      <strong>Plate:</strong> {viewDialog.booking.car?.plateNumber}
                    </Typography>
                    <Typography variant="body2" gutterBottom>
                      <strong>Year:</strong> {viewDialog.booking.car?.year}
                    </Typography>
                  </>
                ) : (
                  <Typography variant="body2">Car ID: {viewDialog.booking.car}</Typography>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Renter Details
                </Typography>
                {typeof viewDialog.booking.renter === 'object' ? (
                  <>
                    <Typography variant="body2" gutterBottom>
                      <strong>Name:</strong> {viewDialog.booking.renter?.profile?.firstName}{' '}
                      {viewDialog.booking.renter?.profile?.lastName}
                    </Typography>
                    <Typography variant="body2" gutterBottom>
                      <strong>Email:</strong> {viewDialog.booking.renter?.email}
                    </Typography>
                    <Typography variant="body2" gutterBottom>
                      <strong>Phone:</strong> {viewDialog.booking.renter?.phone || 'N/A'}
                    </Typography>
                  </>
                ) : (
                  <Typography variant="body2">Renter ID: {viewDialog.booking.renter}</Typography>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Payment Details
                </Typography>
                <Typography variant="body2" gutterBottom>
                  <strong>Total:</strong> {formatPrice(viewDialog.booking.totalAmount || 0)}
                </Typography>
                <Typography variant="body2" gutterBottom>
                  <strong>Payment Status:</strong>{' '}
                  <Chip
                    label={viewDialog.booking.payment?.status || 'pending'}
                    color={viewDialog.booking.payment?.status === 'completed' ? 'success' : 'warning'}
                    size="small"
                  />
                </Typography>
                {viewDialog.booking.payment?.method && (
                  <Typography variant="body2" gutterBottom>
                    <strong>Method:</strong> {viewDialog.booking.payment.method}
                  </Typography>
                )}
                {viewDialog.booking.payment?.transactionId && (
                  <Typography variant="body2" gutterBottom>
                    <strong>Transaction ID:</strong> {viewDialog.booking.payment.transactionId}
                  </Typography>
                )}
              </Paper>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewDialog({ open: false, booking: null })}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Status Change Dialog */}
      <Dialog open={statusDialog.open} onClose={() => setStatusDialog({ open: false, booking: null })} maxWidth="sm" fullWidth>
        <DialogTitle>Change Booking Status</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Update the status for booking{' '}
            <strong>{statusDialog.booking?._id?.slice(-8).toUpperCase()}</strong>
          </Typography>
          <TextField
            select
            label="Status"
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value)}
            fullWidth
          >
            <MenuItem value="pending">Pending</MenuItem>
            <MenuItem value="confirmed">Confirmed</MenuItem>
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="completed">Completed</MenuItem>
            <MenuItem value="cancelled">Cancelled</MenuItem>
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStatusDialog({ open: false, booking: null })}>Cancel</Button>
          <Button
            variant="contained"
            color="primary"
            onClick={handleStatusChange}
            disabled={isSaving || !newStatus}
          >
            {isSaving ? 'Updating...' : 'Update Status'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminBookings;
