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
  InputAdornment,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CardMedia,
} from '@mui/material';
import { Search, CheckCircle, Cancel, Delete, Visibility } from '@mui/icons-material';
import { RootState } from '../../store';
import { useAppDispatch, useAppSelector } from '../../hooks';
import {
  fetchCars,
  updateCarApproval,
  deleteCar,
  clearError,
  clearSuccessMessage,
} from '../../features/admin/adminSlice';

const AdminCars: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user: currentUser } = useAppSelector((state: RootState) => state.auth);
  const { cars, carsPagination, isLoading, isSaving, error, successMessage } = useAppSelector(
    (state: RootState) => state.admin
  );

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [approvalDialog, setApprovalDialog] = useState<{
    open: boolean;
    car: any;
    action: 'approve' | 'reject';
  }>({ open: false, car: null, action: 'approve' });
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; car: any }>({ open: false, car: null });
  const [reason, setReason] = useState('');
  const [viewDialog, setViewDialog] = useState<{ open: boolean; car: any }>({ open: false, car: null });

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      dispatch(
        fetchCars({
          page: page + 1,
          limit: rowsPerPage,
          search: search || undefined,
          status: statusFilter || undefined,
        })
      );
    }
  }, [currentUser?.role, dispatch, page, rowsPerPage, search, statusFilter]);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => dispatch(clearSuccessMessage()), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage, dispatch]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    dispatch(fetchCars({ page: 1, limit: rowsPerPage, search, status: statusFilter || undefined }));
  };

  const handleApproval = async () => {
    if (!approvalDialog.car) return;
    const approved = approvalDialog.action === 'approve';
    await dispatch(
      updateCarApproval({ id: approvalDialog.car._id, approved, reason: approved ? undefined : reason })
    );
    setApprovalDialog({ open: false, car: null, action: 'approve' });
    setReason('');
    dispatch(fetchCars({ page: page + 1, limit: rowsPerPage, search, status: statusFilter || undefined }));
  };

  const handleDelete = async () => {
    if (!deleteDialog.car) return;
    await dispatch(deleteCar(deleteDialog.car._id));
    setDeleteDialog({ open: false, car: null });
    dispatch(fetchCars({ page: page + 1, limit: rowsPerPage, search, status: statusFilter || undefined }));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available':
        return 'success';
      case 'booked':
        return 'info';
      case 'maintenance':
        return 'warning';
      case 'inactive':
        return 'default';
      case 'pending-approval':
        return 'warning';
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
        Car Management
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        View, approve, and manage all listed cars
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
        <Box component="form" onSubmit={handleSearch} sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            placeholder="Search by brand, model, or plate"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            size="small"
            sx={{ minWidth: 250 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            size="small"
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="">All Status</MenuItem>
            <MenuItem value="available">Available</MenuItem>
            <MenuItem value="booked">Booked</MenuItem>
            <MenuItem value="maintenance">Maintenance</MenuItem>
            <MenuItem value="inactive">Inactive</MenuItem>
            <MenuItem value="pending-approval">Pending Approval</MenuItem>
          </TextField>
          <Button type="submit" variant="contained">
            Search
          </Button>
        </Box>
      </Paper>

      {/* Cars Table */}
      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Car</TableCell>
                <TableCell>Owner</TableCell>
                <TableCell>Price/Day</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Approved</TableCell>
                <TableCell>Listed</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <CircularProgress size={24} />
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && cars.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No cars found
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {!isLoading &&
                cars.map((car: any) => (
                  <TableRow key={car._id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box
                          component="img"
                          src={car.images?.[0] || 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=100&h=60&fit=crop'}
                          alt={`${car.details?.make || car.brand || ''} ${car.details?.model || car.model || ''}`}
                          sx={{ width: 60, height: 40, objectFit: 'cover', borderRadius: 1 }}
                        />
                        <Box>
                          <Typography variant="body2" fontWeight="medium">
                            {car.details?.make || car.brand} {car.details?.model || car.model}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {car.details?.registrationNumber || car.plateNumber}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box>
                        <Typography variant="body2">
                          {car.ownerId?.profile?.firstName || ''} {car.ownerId?.profile?.lastName || ''}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {car.ownerId?.email || ''}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>{formatPrice(car.pricing?.baseRatePerKm ? car.pricing.baseRatePerKm * (car.pricing?.minimumKm || 100) : (car.pricing?.perDay || 0))}</TableCell>
                    <TableCell>
                      <Chip 
                        label={car.availability?.status || car.status || 'N/A'} 
                        color={getStatusColor(car.availability?.status || car.status)} 
                        size="small" 
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={car.availability?.status === 'available' || car.isApproved ? 'Approved' : 'Pending'}
                        color={car.availability?.status === 'available' || car.isApproved ? 'success' : 'warning'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{formatDate(car.createdAt)}</TableCell>
                    <TableCell align="center">
                      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => setViewDialog({ open: true, car })}
                          title="View Details"
                        >
                          <Visibility fontSize="small" />
                        </IconButton>
                        {(car.availability?.status === 'pending-approval' || !car.isApproved) && (
                          <IconButton
                            size="small"
                            color="success"
                            onClick={() => setApprovalDialog({ open: true, car, action: 'approve' })}
                            title="Approve Car"
                          >
                            <CheckCircle fontSize="small" />
                          </IconButton>
                        )}
                        {(car.availability?.status === 'available' || car.isApproved) && (
                          <IconButton
                            size="small"
                            color="warning"
                            onClick={() => setApprovalDialog({ open: true, car, action: 'reject' })}
                            title="Revoke Approval"
                          >
                            <Cancel fontSize="small" />
                          </IconButton>
                        )}
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteDialog({ open: true, car })}
                          title="Delete Car"
                        >
                          <Delete fontSize="small" />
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
          count={carsPagination.total}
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
      <Dialog open={viewDialog.open} onClose={() => setViewDialog({ open: false, car: null })} maxWidth="md" fullWidth>
        <DialogTitle>Car Details</DialogTitle>
        <DialogContent>
          {viewDialog.car && (
            <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
              <Box sx={{ flex: '1 1 300px' }}>
                <CardMedia
                  component="img"
                  image={viewDialog.car.images?.[0] || 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=300&fit=crop'}
                  alt={`${viewDialog.car.details?.make || viewDialog.car.brand} ${viewDialog.car.details?.model || viewDialog.car.model}`}
                  sx={{ borderRadius: 2, maxHeight: 250, objectFit: 'cover' }}
                />
              </Box>
              <Box sx={{ flex: '1 1 300px' }}>
                <Typography variant="h5" gutterBottom>
                  {viewDialog.car.details?.make || viewDialog.car.brand} {viewDialog.car.details?.model || viewDialog.car.model} ({viewDialog.car.details?.year || viewDialog.car.year})
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Owner:</strong> {viewDialog.car.ownerId?.profile?.firstName || ''} {viewDialog.car.ownerId?.profile?.lastName || ''} ({viewDialog.car.ownerId?.email || ''})
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Registration:</strong> {viewDialog.car.details?.registrationNumber || viewDialog.car.plateNumber}
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Category:</strong> {typeof viewDialog.car.category === 'object' ? viewDialog.car.category?.type : viewDialog.car.category}
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Seating Capacity:</strong> {viewDialog.car.category?.seatingCapacity || viewDialog.car.seats || 'N/A'}
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Luggage Capacity:</strong> {viewDialog.car.category?.luggageCapacity || 'N/A'} bags
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Transmission:</strong> {viewDialog.car.details?.transmission || viewDialog.car.transmission}
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Fuel Type:</strong> {viewDialog.car.details?.fuelType || viewDialog.car.fuelType}
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Color:</strong> {viewDialog.car.details?.color || 'N/A'}
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Base Rate/Km:</strong> {formatPrice(viewDialog.car.pricing?.baseRatePerKm || 0)}
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Driver Charge/Day:</strong> {formatPrice(viewDialog.car.pricing?.driverChargePerDay || 0)}
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Location:</strong> {viewDialog.car.location?.city}, {viewDialog.car.location?.state}
                </Typography>
                <Box sx={{ mt: 2 }}>
                  <Chip 
                    label={viewDialog.car.availability?.status || viewDialog.car.status || 'N/A'} 
                    color={getStatusColor(viewDialog.car.availability?.status || viewDialog.car.status)} 
                    sx={{ mr: 1 }} 
                  />
                  <Chip
                    label={viewDialog.car.availability?.status === 'available' || viewDialog.car.isApproved ? 'Approved' : 'Pending'}
                    color={viewDialog.car.availability?.status === 'available' || viewDialog.car.isApproved ? 'success' : 'warning'}
                  />
                </Box>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewDialog({ open: false, car: null })}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Approval Dialog */}
      <Dialog
        open={approvalDialog.open}
        onClose={() => setApprovalDialog({ open: false, car: null, action: 'approve' })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{approvalDialog.action === 'approve' ? 'Approve Car' : 'Revoke Approval'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Are you sure you want to {approvalDialog.action === 'approve' ? 'approve' : 'revoke approval for'}{' '}
            <strong>
              {approvalDialog.car?.brand} {approvalDialog.car?.model}
            </strong>
            ?
          </Typography>
          {approvalDialog.action === 'reject' && (
            <TextField
              label="Reason for rejection"
              placeholder="Enter reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              multiline
              rows={2}
              fullWidth
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApprovalDialog({ open: false, car: null, action: 'approve' })}>Cancel</Button>
          <Button
            variant="contained"
            color={approvalDialog.action === 'approve' ? 'success' : 'warning'}
            onClick={handleApproval}
            disabled={isSaving}
          >
            {isSaving ? 'Processing...' : approvalDialog.action === 'approve' ? 'Approve' : 'Revoke'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialog.open} onClose={() => setDeleteDialog({ open: false, car: null })} maxWidth="sm">
        <DialogTitle>Delete Car</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Are you sure you want to delete{' '}
            <strong>
              {deleteDialog.car?.brand} {deleteDialog.car?.model}
            </strong>
            ? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog({ open: false, car: null })}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleDelete} disabled={isSaving}>
            {isSaving ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminCars;
