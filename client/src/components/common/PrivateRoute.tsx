import React from 'react';
import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';

interface PrivateRouteProps {
  children: React.ReactElement;
  allowedRoles?: Array<'passenger' | 'owner' | 'admin'>;
  redirectTo?: string;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ 
  children, 
  allowedRoles,
  redirectTo 
}) => {
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // If specific roles are required, check if user has one of them
  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    // Redirect to appropriate dashboard based on role
    const dashboardPath = getDashboardPath(user.role);
    return <Navigate to={redirectTo || dashboardPath} replace />;
  }

  return children;
};

// Helper function to get dashboard path by role
export const getDashboardPath = (role: string): string => {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'owner':
      return '/owner/dashboard';
    case 'passenger':
    default:
      return '/passenger/dashboard';
  }
};

// Smart Dashboard Redirect Component - redirects to appropriate dashboard based on role
export const DashboardRedirect: React.FC = () => {
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getDashboardPath(user?.role || 'passenger')} replace />;
};

export default PrivateRoute;
