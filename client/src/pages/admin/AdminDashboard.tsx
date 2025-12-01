import React, { useEffect } from 'react';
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
  CircularProgress,
  Alert,
  Stack,
} from '@mui/material';
import {
  People,
  DirectionsCar,
  EventNote,
  AttachMoney,
  TrendingUp,
  Analytics,
  LocalOffer,
  Download as DownloadIcon,
  Sos as SosIcon,
  SupportAgent as SupportAgentIcon,
} from '@mui/icons-material';
import { RootState } from '../../store';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { fetchDashboardStats, clearError } from '../../features/admin/adminSlice';

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state: RootState) => state.auth);
  const { dashboard, isDashboardLoading, error } = useAppSelector((state: RootState) => state.admin);

  useEffect(() => {
    if (user?.role === 'admin') {
      dispatch(fetchDashboardStats());
    }
  }, [user?.role, dispatch]);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(value || 0);

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'completed':
        return 'success';
      case 'confirmed':
        return 'info';
      case 'in-progress':
        return 'warning';
      case 'cancelled':
        return 'error';
      case 'requested':
        return 'warning';
      default:
        return 'default';
    }
  };

  if (user?.role !== 'admin') {
    return (
      <Container maxWidth="sm" sx={{ mt: 8 }}>
        <Alert severity="error">You do not have permission to access this page.</Alert>
      </Container>
    );
  }

  if (isDashboardLoading) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  const stats = [
    {
      title: 'Total Users',
      value: dashboard?.users.total || 0,
      icon: <People fontSize="large" />,
      color: '#2196f3',
      subtitle: `${dashboard?.users.owners || 0} Owners · ${dashboard?.users.passengers || 0} Passengers`,
    },
    {
      title: 'Total Cars',
      value: dashboard?.cars.total || 0,
      icon: <DirectionsCar fontSize="large" />,
      color: '#4caf50',
      subtitle: `${dashboard?.cars.available || 0} Available · ${dashboard?.cars.pendingApproval || 0} Pending`,
    },
    {
      title: 'Total Bookings',
      value: dashboard?.bookings.total || 0,
      icon: <EventNote fontSize="large" />,
      color: '#ff9800',
      subtitle: `${dashboard?.bookings.completed || 0} Completed · ${dashboard?.bookings.active || 0} Active`,
    },
    {
      title: 'Total Revenue',
      value: formatCurrency(dashboard?.revenue.total || 0),
      icon: <AttachMoney fontSize="large" />,
      color: '#9c27b0',
      subtitle: `Platform Fees: ${formatCurrency(dashboard?.revenue.platformFees || 0)}`,
    },
  ];

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom fontWeight="bold">
        Admin Dashboard
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Overview of platform activity and management
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => dispatch(clearError())}>
          {error}
        </Alert>
      )}

      {/* Stats Cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 3, mb: 4 }}>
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
                    {stat.subtitle}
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
        <Box sx={{ 
          display: 'flex', 
          flexWrap: 'wrap', 
          gap: 2, 
          mt: 2 
        }}>
          <Button variant="contained" startIcon={<People />} onClick={() => navigate('/admin/users')}>
            Manage Users
          </Button>
          <Button variant="outlined" startIcon={<DirectionsCar />} onClick={() => navigate('/admin/cars')}>
            Manage Cars
          </Button>
          <Button variant="outlined" startIcon={<EventNote />} onClick={() => navigate('/admin/bookings')}>
            Manage Bookings
          </Button>
          <Button variant="outlined" startIcon={<LocalOffer />} onClick={() => navigate('/admin/coupons')}>
            Manage Coupons
          </Button>
          <Button variant="outlined" color="secondary" startIcon={<Analytics />} onClick={() => navigate('/admin/analytics')}>
            View Analytics
          </Button>
          <Button variant="outlined" color="success" startIcon={<DownloadIcon />} onClick={() => navigate('/admin/export')}>
            Export Reports
          </Button>
          <Button variant="contained" color="error" startIcon={<SosIcon />} onClick={() => navigate('/admin/sos')}>
            SOS Alerts
          </Button>
          <Button variant="contained" color="info" startIcon={<SupportAgentIcon />} onClick={() => navigate('/admin/support-chats')}>
            Support Chats
          </Button>
        </Box>
      </Paper>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
        {/* Recent Bookings */}
        <Paper sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6" fontWeight="bold">
              Recent Bookings
            </Typography>
            <Button size="small" onClick={() => navigate('/admin/bookings')}>
              View All
            </Button>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>ID</TableCell>
                  <TableCell>Passenger</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {dashboard?.recentBookings?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      <Typography variant="body2" color="text.secondary">
                        No recent bookings
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {dashboard?.recentBookings?.map((booking: any) => (
                  <TableRow key={booking._id} hover>
                    <TableCell>{booking.bookingNumber}</TableCell>
                    <TableCell>
                      {typeof booking.passengerId === 'object'
                        ? `${booking.passengerId.profile?.firstName || ''} ${booking.passengerId.profile?.lastName || ''}`
                        : 'N/A'}
                    </TableCell>
                    <TableCell>{formatCurrency(booking.pricing?.totalAmount)}</TableCell>
                    <TableCell>
                      <Chip
                        label={booking.status}
                        color={getStatusColor(booking.status) as any}
                        size="small"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        {/* Recent Users */}
        <Paper sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6" fontWeight="bold">
              Recent Users
            </Typography>
            <Button size="small" onClick={() => navigate('/admin/users')}>
              View All
            </Button>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Joined</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {dashboard?.recentUsers?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      <Typography variant="body2" color="text.secondary">
                        No recent users
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {dashboard?.recentUsers?.map((user: any) => (
                  <TableRow key={user._id || user.id} hover>
                    <TableCell>
                      {`${user.profile?.firstName || ''} ${user.profile?.lastName || ''}`}
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Chip
                        label={user.role}
                        color={user.role === 'admin' ? 'error' : user.role === 'owner' ? 'primary' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{formatDate(user.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>

      {/* Monthly Trend */}
      {dashboard?.monthlyTrend && dashboard.monthlyTrend.length > 0 && (
        <Paper sx={{ p: 3, mt: 3 }}>
          <Typography variant="h6" gutterBottom fontWeight="bold">
            <TrendingUp sx={{ mr: 1, verticalAlign: 'middle' }} />
            Monthly Booking Trend
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 2, mt: 2 }}>
            {dashboard.monthlyTrend.map((month) => (
              <Card key={month._id} variant="outlined">
                <CardContent>
                  <Typography variant="body2" color="text.secondary">
                    {month._id}
                  </Typography>
                  <Typography variant="h6" fontWeight="bold">
                    {month.bookings} bookings
                  </Typography>
                  <Typography variant="body2" color="primary">
                    {formatCurrency(month.revenue)}
                  </Typography>
                </CardContent>
              </Card>
            ))}
          </Box>
        </Paper>
      )}
    </Container>
  );
};

export default AdminDashboard;
