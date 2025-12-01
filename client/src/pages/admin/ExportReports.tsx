import React, { useState } from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  Grid,
  Card,
  CardContent,
  CardActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
  Alert,
  CircularProgress,
  Chip,
  Tabs,
  Tab,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import {
  Download as DownloadIcon,
  Description as CsvIcon,
  TableChart as ExcelIcon,
  DateRange as DateRangeIcon,
  DirectionsCar as CarIcon,
  People as PeopleIcon,
  Receipt as BookingIcon,
  AttachMoney as MoneyIcon,
  AccountBalance as EarningsIcon,
} from '@mui/icons-material';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import {
  exportBookingsCSV,
  exportBookingsExcel,
  exportPaymentsCSV,
  exportEarningsReport,
  exportUsersReport,
  exportCarsReport,
} from '../../services/export.service';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => {
  return (
    <div hidden={value !== index} role="tabpanel">
      {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
    </div>
  );
};

const ExportReports: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const isAdmin = user?.role === 'admin';
  const isOwner = user?.role === 'owner';

  const [tabValue, setTabValue] = useState(0);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Booking filters
  const [bookingFilters, setBookingFilters] = useState({
    startDate: '',
    endDate: '',
    status: 'all',
  });

  // Payment filters
  const [paymentFilters, setPaymentFilters] = useState({
    startDate: '',
    endDate: '',
    paymentStatus: 'all',
  });

  // User filters (admin)
  const [userFilters, setUserFilters] = useState({
    role: 'all',
    isActive: 'all',
  });

  // Car filters (admin)
  const [carFilters, setCarFilters] = useState({
    status: 'all',
  });

  // Format selection
  const [format, setFormat] = useState<'csv' | 'excel'>('csv');

  const handleExport = async (type: string) => {
    setLoading(type);
    setError(null);
    setSuccess(null);

    try {
      switch (type) {
        case 'bookings-csv':
          await exportBookingsCSV(bookingFilters);
          break;
        case 'bookings-excel':
          await exportBookingsExcel(bookingFilters);
          break;
        case 'payments':
          await exportPaymentsCSV(paymentFilters);
          break;
        case 'earnings':
          await exportEarningsReport({
            startDate: bookingFilters.startDate,
            endDate: bookingFilters.endDate,
          }, format);
          break;
        case 'users':
          await exportUsersReport({
            role: userFilters.role === 'all' ? undefined : userFilters.role,
            isActive: userFilters.isActive === 'all' ? undefined : userFilters.isActive === 'true',
          }, format);
          break;
        case 'cars':
          await exportCarsReport({
            status: carFilters.status === 'all' ? undefined : carFilters.status,
          }, format);
          break;
      }
      setSuccess(`Export completed successfully!`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Export failed. Please try again.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Paper sx={{ p: 3 }}>
        <Typography variant="h4" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <DownloadIcon color="primary" />
          Export Reports
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Download your data as CSV or Excel files for offline analysis and record-keeping.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ my: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {success && (
          <Alert severity="success" sx={{ my: 2 }} onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        )}

        <Box sx={{ borderBottom: 1, borderColor: 'divider', mt: 3 }}>
          <Tabs value={tabValue} onChange={(_, v) => setTabValue(v)}>
            <Tab icon={<BookingIcon />} label="Bookings" iconPosition="start" />
            <Tab icon={<MoneyIcon />} label="Payments" iconPosition="start" />
            {isOwner && <Tab icon={<EarningsIcon />} label="Earnings" iconPosition="start" />}
            {isAdmin && <Tab icon={<PeopleIcon />} label="Users" iconPosition="start" />}
            {isAdmin && <Tab icon={<CarIcon />} label="Cars" iconPosition="start" />}
          </Tabs>
        </Box>

        {/* Bookings Tab */}
        <TabPanel value={tabValue} index={0}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12 }}>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DateRangeIcon />
                Filter Options
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <TextField
                fullWidth
                label="Start Date"
                type="date"
                value={bookingFilters.startDate}
                onChange={(e) => setBookingFilters({ ...bookingFilters, startDate: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <TextField
                fullWidth
                label="End Date"
                type="date"
                value={bookingFilters.endDate}
                onChange={(e) => setBookingFilters({ ...bookingFilters, endDate: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={bookingFilters.status}
                  onChange={(e) => setBookingFilters({ ...bookingFilters, status: e.target.value })}
                  label="Status"
                >
                  <MenuItem value="all">All Statuses</MenuItem>
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="confirmed">Confirmed</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="completed">Completed</MenuItem>
                  <MenuItem value="cancelled">Cancelled</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Divider sx={{ my: 2 }} />
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <Card variant="outlined">
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <CsvIcon color="success" />
                    <Typography variant="h6">CSV Format</Typography>
                    <Chip label="Recommended" size="small" color="primary" />
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    Lightweight file format, great for spreadsheet software and data analysis.
                  </Typography>
                </CardContent>
                <CardActions>
                  <Button
                    variant="contained"
                    startIcon={loading === 'bookings-csv' ? <CircularProgress size={20} color="inherit" /> : <DownloadIcon />}
                    onClick={() => handleExport('bookings-csv')}
                    disabled={loading !== null}
                    fullWidth
                  >
                    Download CSV
                  </Button>
                </CardActions>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <Card variant="outlined">
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <ExcelIcon color="success" />
                    <Typography variant="h6">Excel Format</Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    Rich formatting with styled headers, summaries, and multiple sheets support.
                  </Typography>
                </CardContent>
                <CardActions>
                  <Button
                    variant="outlined"
                    startIcon={loading === 'bookings-excel' ? <CircularProgress size={20} /> : <DownloadIcon />}
                    onClick={() => handleExport('bookings-excel')}
                    disabled={loading !== null}
                    fullWidth
                  >
                    Download Excel
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Payments Tab */}
        <TabPanel value={tabValue} index={1}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12 }}>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DateRangeIcon />
                Filter Options
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <TextField
                fullWidth
                label="Start Date"
                type="date"
                value={paymentFilters.startDate}
                onChange={(e) => setPaymentFilters({ ...paymentFilters, startDate: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <TextField
                fullWidth
                label="End Date"
                type="date"
                value={paymentFilters.endDate}
                onChange={(e) => setPaymentFilters({ ...paymentFilters, endDate: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <FormControl fullWidth>
                <InputLabel>Payment Status</InputLabel>
                <Select
                  value={paymentFilters.paymentStatus}
                  onChange={(e) => setPaymentFilters({ ...paymentFilters, paymentStatus: e.target.value })}
                  label="Payment Status"
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="partial">Partial</MenuItem>
                  <MenuItem value="paid">Paid</MenuItem>
                  <MenuItem value="refunded">Refunded</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                <Button
                  variant="contained"
                  size="large"
                  startIcon={loading === 'payments' ? <CircularProgress size={20} color="inherit" /> : <DownloadIcon />}
                  onClick={() => handleExport('payments')}
                  disabled={loading !== null}
                  sx={{ minWidth: 250 }}
                >
                  Download Payment Report (CSV)
                </Button>
              </Box>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Earnings Tab (Owner) */}
        {isOwner && (
          <TabPanel value={tabValue} index={2}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <EarningsIcon />
                  Earnings Report
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Export your earnings from completed trips including commission and payout details.
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <TextField
                  fullWidth
                  label="Start Date"
                  type="date"
                  value={bookingFilters.startDate}
                  onChange={(e) => setBookingFilters({ ...bookingFilters, startDate: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <TextField
                  fullWidth
                  label="End Date"
                  type="date"
                  value={bookingFilters.endDate}
                  onChange={(e) => setBookingFilters({ ...bookingFilters, endDate: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <ToggleButtonGroup
                  value={format}
                  exclusive
                  onChange={(_, v) => v && setFormat(v)}
                  fullWidth
                >
                  <ToggleButton value="csv">CSV</ToggleButton>
                  <ToggleButton value="excel">Excel</ToggleButton>
                </ToggleButtonGroup>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                  <Button
                    variant="contained"
                    size="large"
                    color="success"
                    startIcon={loading === 'earnings' ? <CircularProgress size={20} color="inherit" /> : <DownloadIcon />}
                    onClick={() => handleExport('earnings')}
                    disabled={loading !== null}
                    sx={{ minWidth: 250 }}
                  >
                    Download Earnings Report
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </TabPanel>
        )}

        {/* Users Tab (Admin) */}
        {isAdmin && (
          <TabPanel value={tabValue} index={isOwner ? 3 : 2}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <PeopleIcon />
                  Users Report
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControl fullWidth>
                  <InputLabel>Role</InputLabel>
                  <Select
                    value={userFilters.role}
                    onChange={(e) => setUserFilters({ ...userFilters, role: e.target.value })}
                    label="Role"
                  >
                    <MenuItem value="all">All Roles</MenuItem>
                    <MenuItem value="user">Users</MenuItem>
                    <MenuItem value="owner">Owners</MenuItem>
                    <MenuItem value="admin">Admins</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControl fullWidth>
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={userFilters.isActive}
                    onChange={(e) => setUserFilters({ ...userFilters, isActive: e.target.value })}
                    label="Status"
                  >
                    <MenuItem value="all">All</MenuItem>
                    <MenuItem value="true">Active</MenuItem>
                    <MenuItem value="false">Inactive</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <ToggleButtonGroup
                  value={format}
                  exclusive
                  onChange={(_, v) => v && setFormat(v)}
                  fullWidth
                >
                  <ToggleButton value="csv">CSV</ToggleButton>
                  <ToggleButton value="excel">Excel</ToggleButton>
                </ToggleButtonGroup>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                  <Button
                    variant="contained"
                    size="large"
                    startIcon={loading === 'users' ? <CircularProgress size={20} color="inherit" /> : <DownloadIcon />}
                    onClick={() => handleExport('users')}
                    disabled={loading !== null}
                    sx={{ minWidth: 250 }}
                  >
                    Download Users Report
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </TabPanel>
        )}

        {/* Cars Tab (Admin) */}
        {isAdmin && (
          <TabPanel value={tabValue} index={isOwner ? 4 : 3}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12 }}>
                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CarIcon />
                  Cars Report
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControl fullWidth>
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={carFilters.status}
                    onChange={(e) => setCarFilters({ ...carFilters, status: e.target.value })}
                    label="Status"
                  >
                    <MenuItem value="all">All Statuses</MenuItem>
                    <MenuItem value="available">Available</MenuItem>
                    <MenuItem value="booked">Booked</MenuItem>
                    <MenuItem value="maintenance">Maintenance</MenuItem>
                    <MenuItem value="inactive">Inactive</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <ToggleButtonGroup
                  value={format}
                  exclusive
                  onChange={(_, v) => v && setFormat(v)}
                  fullWidth
                >
                  <ToggleButton value="csv">CSV</ToggleButton>
                  <ToggleButton value="excel">Excel</ToggleButton>
                </ToggleButtonGroup>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
                  <Button
                    variant="contained"
                    size="large"
                    startIcon={loading === 'cars' ? <CircularProgress size={20} color="inherit" /> : <DownloadIcon />}
                    onClick={() => handleExport('cars')}
                    disabled={loading !== null}
                    sx={{ minWidth: 250 }}
                  >
                    Download Cars Report
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </TabPanel>
        )}
      </Paper>
    </Container>
  );
};

export default ExportReports;
