import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material';
import { Provider } from 'react-redux';
import { store } from './store';

// Pages
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import PassengerDashboard from './pages/PassengerDashboard';
import OwnerDashboard from './pages/OwnerDashboard';
import Cars from './pages/Cars';
import CarDetails from './pages/CarDetails';
import EditCar from './pages/EditCar';
import BookingFlow from './pages/BookingFlow';
import AddCar from './pages/AddCar';
import Profile from './pages/Profile';
import TripTracking from './pages/TripTracking';
import OwnerTripManagement from './pages/OwnerTripManagement';
import Favorites from './pages/Favorites';
import DriverManagement from './pages/DriverManagement';
import Compare from './pages/Compare';
import BookingCalendarPage from './pages/BookingCalendarPage';
import SupportChat from './pages/SupportChat';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminCars from './pages/admin/AdminCars';
import AdminBookings from './pages/admin/AdminBookings';
import Analytics from './pages/admin/Analytics';
import AdminCoupons from './pages/admin/AdminCoupons';
import ExportReports from './pages/admin/ExportReports';
import AdminSOSAlerts from './pages/admin/AdminSOSAlerts';
import AdminSupportChats from './pages/admin/AdminSupportChats';

// Components
import Layout from './components/common/Layout';
import PrivateRoute, { DashboardRedirect } from './components/common/PrivateRoute';
import SocketProvider from './components/common/SocketProvider';
import InstallPWA from './components/common/InstallPWA';
import FloatingChatButton from './components/common/FloatingChatButton';

// Theme
const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
      light: '#42a5f5',
      dark: '#1565c0',
    },
    secondary: {
      main: '#ff9800',
      light: '#ffb74d',
      dark: '#f57c00',
    },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontSize: '2.5rem',
      fontWeight: 600,
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 600,
    },
  },
});

function App() {
  return (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Router>
          <SocketProvider>
            <Layout>
              <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/cars" element={<Cars />} />
              <Route path="/cars/:id" element={<CarDetails />} />
              <Route path="/compare" element={<Compare />} />

              {/* Protected Routes */}
              <Route
                path="/booking"
                element={
                  <PrivateRoute>
                    <BookingFlow />
                  </PrivateRoute>
                }
              />
              <Route
                path="/tracking/:bookingId"
                element={
                  <PrivateRoute>
                    <TripTracking />
                  </PrivateRoute>
                }
              />
              {/* Smart Dashboard Redirect - redirects based on user role */}
              <Route
                path="/dashboard"
                element={
                  <PrivateRoute>
                    <DashboardRedirect />
                  </PrivateRoute>
                }
              />
              <Route
                path="/passenger/dashboard"
                element={
                  <PrivateRoute allowedRoles={['passenger']}>
                    <PassengerDashboard />
                  </PrivateRoute>
                }
              />
              <Route
                path="/owner/dashboard"
                element={
                  <PrivateRoute allowedRoles={['owner']}>
                    <OwnerDashboard />
                  </PrivateRoute>
                }
              />
              <Route
                path="/owner/cars/add"
                element={
                  <PrivateRoute allowedRoles={['owner']}>
                    <AddCar />
                  </PrivateRoute>
                }
              />
              <Route
                path="/owner/cars/:id/edit"
                element={
                  <PrivateRoute allowedRoles={['owner']}>
                    <EditCar />
                  </PrivateRoute>
                }
              />
              <Route
                path="/owner/trip/:bookingId"
                element={
                  <PrivateRoute allowedRoles={['owner']}>
                    <OwnerTripManagement />
                  </PrivateRoute>
                }
              />
              <Route
                path="/owner/drivers"
                element={
                  <PrivateRoute allowedRoles={['owner']}>
                    <DriverManagement />
                  </PrivateRoute>
                }
              />
              <Route
                path="/owner/calendar"
                element={
                  <PrivateRoute allowedRoles={['owner']}>
                    <BookingCalendarPage />
                  </PrivateRoute>
                }
              />
              <Route
                path="/calendar"
                element={
                  <PrivateRoute>
                    <BookingCalendarPage />
                  </PrivateRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <PrivateRoute>
                    <Profile />
                  </PrivateRoute>
                }
              />
              <Route
                path="/favorites"
                element={
                  <PrivateRoute>
                    <Favorites />
                  </PrivateRoute>
                }
              />
              <Route
                path="/support"
                element={
                  <PrivateRoute>
                    <SupportChat />
                  </PrivateRoute>
                }
              />

              {/* Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <PrivateRoute>
                    <AdminDashboard />
                  </PrivateRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <PrivateRoute>
                    <AdminUsers />
                  </PrivateRoute>
                }
              />
              <Route
                path="/admin/cars"
                element={
                  <PrivateRoute>
                    <AdminCars />
                  </PrivateRoute>
                }
              />
              <Route
                path="/admin/bookings"
                element={
                  <PrivateRoute>
                    <AdminBookings />
                  </PrivateRoute>
                }
              />
              <Route
                path="/admin/analytics"
                element={
                  <PrivateRoute>
                    <Analytics />
                  </PrivateRoute>
                }
              />
              <Route
                path="/admin/coupons"
                element={
                  <PrivateRoute>
                    <AdminCoupons />
                  </PrivateRoute>
                }
              />
              <Route
                path="/admin/export"
                element={
                  <PrivateRoute>
                    <ExportReports />
                  </PrivateRoute>
                }
              />
              <Route
                path="/admin/sos"
                element={
                  <PrivateRoute allowedRoles={['admin']}>
                    <AdminSOSAlerts />
                  </PrivateRoute>
                }
              />
              <Route
                path="/admin/support-chats"
                element={
                  <PrivateRoute allowedRoles={['admin']}>
                    <AdminSupportChats />
                  </PrivateRoute>
                }
              />
              <Route
                path="/export"
                element={
                  <PrivateRoute>
                    <ExportReports />
                  </PrivateRoute>
                }
              />

              {/* Redirect unknown routes */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
          <FloatingChatButton />
          <InstallPWA />
          </SocketProvider>
        </Router>
      </ThemeProvider>
    </Provider>
  );
}

export default App;
