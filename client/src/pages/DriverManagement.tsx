import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Grid,
  TextField,
  InputAdornment,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Card,
  CardContent,
  CardActions,
  Avatar,
  Chip,
  IconButton,
  Menu,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Rating,
  Divider,
  LinearProgress,
  Snackbar,
} from '@mui/material';
import {
  Add as AddIcon,
  Search as SearchIcon,
  MoreVert as MoreIcon,
  Phone as PhoneIcon,
  DirectionsCar as CarIcon,
  Star as StarIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Block as BlockIcon,
  CheckCircle as ActiveIcon,
  TripOrigin as TripIcon,
  Badge as LicenseIcon,
  LocalTaxi as TaxiIcon,
} from '@mui/icons-material';
import { driverService, IDriver, DriverStats } from '../services/driver.service';
import DriverFormDialog from '../components/common/DriverFormDialog';

const statusColors: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
  available: 'success',
  'on-trip': 'warning',
  'off-duty': 'default',
  inactive: 'error',
};

const DriverManagement: React.FC = () => {
  const [snackbar, setSnackbar] = useState<{open: boolean; message: string; severity: 'success' | 'error'}>({open: false, message: '', severity: 'success'});
  const [drivers, setDrivers] = useState<IDriver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  
  // Dialogs
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<IDriver | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [statsDialogOpen, setStatsDialogOpen] = useState(false);
  const [driverStats, setDriverStats] = useState<DriverStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  
  // Menu
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [menuDriver, setMenuDriver] = useState<IDriver | null>(null);

  const fetchDrivers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await driverService.getDrivers({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: searchQuery || undefined,
      });
      if (response.success) {
        setDrivers(response.data);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch drivers');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    fetchDrivers();
  }, [fetchDrivers]);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, driver: IDriver) => {
    setAnchorEl(event.currentTarget);
    setMenuDriver(driver);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setMenuDriver(null);
  };

  const handleAddDriver = () => {
    setSelectedDriver(null);
    setFormDialogOpen(true);
  };

  const handleEditDriver = () => {
    if (menuDriver) {
      setSelectedDriver(menuDriver);
      setFormDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleDeleteClick = () => {
    if (menuDriver) {
      setSelectedDriver(menuDriver);
      setDeleteDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleDeleteConfirm = async () => {
    if (!selectedDriver) return;
    
    try {
      await driverService.deleteDriver(selectedDriver._id);
      setSnackbar({ open: true, message: 'Driver removed successfully', severity: 'success' });
      fetchDrivers();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to delete driver', severity: 'error' });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedDriver(null);
    }
  };

  const handleStatusToggle = async () => {
    if (!menuDriver) return;
    
    const newStatus = menuDriver.availability.status === 'available' ? 'off-duty' : 'available';
    try {
      await driverService.updateStatus(menuDriver._id, newStatus);
      setSnackbar({ open: true, message: `Driver status updated to ${newStatus}`, severity: 'success' });
      fetchDrivers();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to update status', severity: 'error' });
    }
    handleMenuClose();
  };

  const handleViewStats = async () => {
    if (!menuDriver) return;
    
    setSelectedDriver(menuDriver);
    setStatsDialogOpen(true);
    setStatsLoading(true);
    
    try {
      const response = await driverService.getDriverStats(menuDriver._id);
      if (response.success) {
        setDriverStats(response.data);
      }
    } catch (err: any) {
      setSnackbar({ open: true, message: 'Failed to fetch driver stats', severity: 'error' });
    } finally {
      setStatsLoading(false);
    }
    handleMenuClose();
  };

  // Summary stats
  const totalDrivers = drivers.length;
  const availableDrivers = drivers.filter((d) => d.availability.status === 'available').length;
  const onTripDrivers = drivers.filter((d) => d.availability.status === 'on-trip').length;
  const avgRating = drivers.length > 0
    ? (drivers.reduce((sum, d) => sum + (d.ratings?.average || 0), 0) / drivers.length).toFixed(1)
    : '0';

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h5" fontWeight="bold">
            Driver Management
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage your drivers and assign them to trips
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleAddDriver}
        >
          Add Driver
        </Button>
      </Box>

      {/* Stats Summary */}
      <Grid container spacing={2} mb={3}>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4" color="primary" fontWeight="bold">
              {totalDrivers}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Total Drivers
            </Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4" color="success.main" fontWeight="bold">
              {availableDrivers}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Available
            </Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4" color="warning.main" fontWeight="bold">
              {onTripDrivers}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              On Trip
            </Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Box display="flex" alignItems="center" justifyContent="center" gap={0.5}>
              <Typography variant="h4" fontWeight="bold">
                {avgRating}
              </Typography>
              <StarIcon sx={{ color: 'warning.main' }} />
            </Box>
            <Typography variant="body2" color="text.secondary">
              Avg Rating
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <TextField
              fullWidth
              placeholder="Search by name, phone, or license..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              }}
              size="small"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                value={statusFilter}
                label="Status"
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="available">Available</MenuItem>
                <MenuItem value="on-trip">On Trip</MenuItem>
                <MenuItem value="off-duty">Off Duty</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/* Driver Cards */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box display="flex" justifyContent="center" py={4}>
          <CircularProgress />
        </Box>
      ) : drivers.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center' }}>
          <TaxiIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            No drivers found
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            {searchQuery || statusFilter !== 'all'
              ? 'Try adjusting your search or filters'
              : 'Add your first driver to get started'}
          </Typography>
          {!searchQuery && statusFilter === 'all' && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={handleAddDriver}>
              Add Driver
            </Button>
          )}
        </Paper>
      ) : (
        <Grid container spacing={3}>
          {drivers.map((driver) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={driver._id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flex: 1 }}>
                  <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                    <Box display="flex" gap={2}>
                      <Avatar
                        src={driver.personalInfo.photo}
                        sx={{ width: 56, height: 56 }}
                      >
                        {driver.personalInfo.firstName[0]}
                      </Avatar>
                      <Box>
                        <Typography variant="h6">
                          {driver.personalInfo.firstName} {driver.personalInfo.lastName}
                        </Typography>
                        <Chip
                          label={driver.availability.status.replace('-', ' ')}
                          color={statusColors[driver.availability.status]}
                          size="small"
                          sx={{ textTransform: 'capitalize' }}
                        />
                      </Box>
                    </Box>
                    <IconButton size="small" onClick={(e) => handleMenuOpen(e, driver)}>
                      <MoreIcon />
                    </IconButton>
                  </Box>

                  <Box mt={2}>
                    <Box display="flex" alignItems="center" gap={1} mb={1}>
                      <PhoneIcon fontSize="small" color="action" />
                      <Typography variant="body2">{driver.personalInfo.phone}</Typography>
                    </Box>
                    <Box display="flex" alignItems="center" gap={1} mb={1}>
                      <LicenseIcon fontSize="small" color="action" />
                      <Typography variant="body2">
                        {driver.license.number} ({driver.license.type})
                      </Typography>
                    </Box>
                    {driver.assignedCars && driver.assignedCars.length > 0 && (
                      <Box display="flex" alignItems="center" gap={1} mb={1}>
                        <CarIcon fontSize="small" color="action" />
                        <Typography variant="body2">
                          {driver.assignedCars.length} vehicle(s) assigned
                        </Typography>
                      </Box>
                    )}
                  </Box>

                  <Divider sx={{ my: 2 }} />

                  <Box display="flex" justifyContent="space-between" alignItems="center">
                    <Box display="flex" alignItems="center" gap={0.5}>
                      <Rating
                        value={driver.ratings?.average || 0}
                        precision={0.1}
                        size="small"
                        readOnly
                      />
                      <Typography variant="body2" color="text.secondary">
                        ({driver.ratings?.count || 0})
                      </Typography>
                    </Box>
                    <Box display="flex" alignItems="center" gap={0.5}>
                      <TripIcon fontSize="small" color="action" />
                      <Typography variant="body2" color="text.secondary">
                        {driver.stats?.totalTrips || 0} trips
                      </Typography>
                    </Box>
                  </Box>

                  {/* Experience Tags */}
                  {driver.experience?.vehicleTypes && driver.experience.vehicleTypes.length > 0 && (
                    <Box display="flex" gap={0.5} flexWrap="wrap" mt={2}>
                      {driver.experience.vehicleTypes.slice(0, 3).map((type) => (
                        <Chip
                          key={type}
                          label={type}
                          size="small"
                          variant="outlined"
                          sx={{ fontSize: '0.7rem' }}
                        />
                      ))}
                      {driver.experience.vehicleTypes.length > 3 && (
                        <Chip
                          label={`+${driver.experience.vehicleTypes.length - 3}`}
                          size="small"
                          variant="outlined"
                          sx={{ fontSize: '0.7rem' }}
                        />
                      )}
                    </Box>
                  )}
                </CardContent>

                <CardActions sx={{ borderTop: '1px solid', borderColor: 'divider' }}>
                  <Button
                    size="small"
                    startIcon={<EditIcon />}
                    onClick={() => {
                      setSelectedDriver(driver);
                      setFormDialogOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="small"
                    startIcon={<StarIcon />}
                    onClick={() => {
                      setSelectedDriver(driver);
                      setStatsDialogOpen(true);
                      setStatsLoading(true);
                      driverService.getDriverStats(driver._id).then((res) => {
                        setDriverStats(res.data);
                        setStatsLoading(false);
                      });
                    }}
                  >
                    Stats
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Context Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleEditDriver}>
          <EditIcon fontSize="small" sx={{ mr: 1 }} />
          Edit Details
        </MenuItem>
        <MenuItem onClick={handleViewStats}>
          <StarIcon fontSize="small" sx={{ mr: 1 }} />
          View Stats
        </MenuItem>
        {menuDriver && menuDriver.availability.status !== 'on-trip' && (
          <MenuItem onClick={handleStatusToggle}>
            {menuDriver.availability.status === 'available' ? (
              <>
                <BlockIcon fontSize="small" sx={{ mr: 1 }} />
                Set Off Duty
              </>
            ) : (
              <>
                <ActiveIcon fontSize="small" sx={{ mr: 1 }} />
                Set Available
              </>
            )}
          </MenuItem>
        )}
        <Divider />
        <MenuItem onClick={handleDeleteClick} sx={{ color: 'error.main' }}>
          <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
          Remove Driver
        </MenuItem>
      </Menu>

      {/* Form Dialog */}
      <DriverFormDialog
        open={formDialogOpen}
        onClose={() => setFormDialogOpen(false)}
        driver={selectedDriver}
        onSuccess={() => {
          fetchDrivers();
          setSnackbar({
            open: true,
            message: selectedDriver ? 'Driver updated successfully' : 'Driver added successfully',
            severity: 'success'
          });
        }}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Remove Driver?</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to remove{' '}
            <strong>
              {selectedDriver?.personalInfo.firstName} {selectedDriver?.personalInfo.lastName}
            </strong>
            ? This action will deactivate the driver.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDeleteConfirm}>
            Remove
          </Button>
        </DialogActions>
      </Dialog>

      {/* Stats Dialog */}
      <Dialog
        open={statsDialogOpen}
        onClose={() => {
          setStatsDialogOpen(false);
          setDriverStats(null);
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Driver Statistics
          {selectedDriver && (
            <Typography variant="body2" color="text.secondary">
              {selectedDriver.personalInfo.firstName} {selectedDriver.personalInfo.lastName}
            </Typography>
          )}
        </DialogTitle>
        <DialogContent>
          {statsLoading ? (
            <Box py={4}>
              <LinearProgress />
            </Box>
          ) : driverStats ? (
            <Grid container spacing={2}>
              <Grid size={6}>
                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'primary.light' }}>
                  <Typography variant="h4" fontWeight="bold">
                    {driverStats.overall.totalTrips}
                  </Typography>
                  <Typography variant="body2">Total Trips</Typography>
                </Paper>
              </Grid>
              <Grid size={6}>
                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'success.light' }}>
                  <Typography variant="h4" fontWeight="bold">
                    {driverStats.overall.completedTrips}
                  </Typography>
                  <Typography variant="body2">Completed</Typography>
                </Paper>
              </Grid>
              <Grid size={6}>
                <Paper sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="h4" fontWeight="bold">
                    ₹{driverStats.overall.totalEarnings.toLocaleString()}
                  </Typography>
                  <Typography variant="body2">Total Earnings</Typography>
                </Paper>
              </Grid>
              <Grid size={6}>
                <Paper sx={{ p: 2, textAlign: 'center' }}>
                  <Box display="flex" alignItems="center" justifyContent="center" gap={0.5}>
                    <Typography variant="h4" fontWeight="bold">
                      {driverStats.ratings.average.toFixed(1)}
                    </Typography>
                    <StarIcon sx={{ color: 'warning.main' }} />
                  </Box>
                  <Typography variant="body2">Rating ({driverStats.ratings.count} reviews)</Typography>
                </Paper>
              </Grid>

              <Grid size={12}>
                <Divider sx={{ my: 1 }} />
                <Typography variant="subtitle2" gutterBottom>
                  This Month
                </Typography>
                <Box display="flex" gap={2}>
                  <Chip label={`${driverStats.monthly.trips} trips`} color="primary" />
                  <Chip label={`₹${driverStats.monthly.earnings.toLocaleString()} earned`} color="success" />
                </Box>
              </Grid>

              {driverStats.recentTrips && driverStats.recentTrips.length > 0 && (
                <Grid size={12}>
                  <Typography variant="subtitle2" sx={{ mt: 2 }} gutterBottom>
                    Recent Trips
                  </Typography>
                  {driverStats.recentTrips.slice(0, 5).map((trip) => (
                    <Box
                      key={trip._id}
                      sx={{
                        p: 1,
                        mb: 1,
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 1,
                      }}
                    >
                      <Box display="flex" justifyContent="space-between">
                        <Typography variant="body2">
                          {trip.tripDetails.pickupLocation.city} → {trip.tripDetails.dropLocation.city}
                        </Typography>
                        <Chip
                          label={trip.status}
                          size="small"
                          color={trip.status === 'completed' ? 'success' : 'warning'}
                        />
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(trip.tripDetails.pickupDateTime).toLocaleDateString()}
                      </Typography>
                    </Box>
                  ))}
                </Grid>
              )}
            </Grid>
          ) : (
            <Typography color="text.secondary">No stats available</Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStatsDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default DriverManagement;
