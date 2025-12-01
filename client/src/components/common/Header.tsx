import React, { useState } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Avatar,
  Box,
  Container,
} from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import FavoriteIcon from '@mui/icons-material/Favorite';
import SupportAgentIcon from '@mui/icons-material/SupportAgent';
import { RootState } from '../../store';
import { logout } from '../../features/auth/authSlice';
import NotificationBell from './NotificationBell';
import LanguageSwitcher from './LanguageSwitcher';

const Header: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    dispatch(logout() as any);
    handleClose();
    navigate('/');
  };

  const handleDashboard = () => {
    if (user?.role === 'admin') {
      navigate('/admin/dashboard');
    } else if (user?.role === 'owner') {
      navigate('/owner/dashboard');
    } else {
      navigate('/passenger/dashboard');
    }
    handleClose();
  };

  const handleProfile = () => {
    navigate('/profile');
    handleClose();
  };

  const handleMyBookings = () => {
    // Navigate to appropriate dashboard based on role
    if (user?.role === 'owner') {
      navigate('/owner/dashboard');
    } else {
      navigate('/passenger/dashboard');
    }
    handleClose();
  };

  return (
    <AppBar position="sticky">
      <Container maxWidth="lg">
        <Toolbar disableGutters>
          <DirectionsCarIcon sx={{ display: { xs: 'none', md: 'flex' }, mr: 1 }} />
          <Typography
            variant="h6"
            noWrap
            component={Link}
            to="/"
            sx={{
              mr: 2,
              display: { xs: 'none', md: 'flex' },
              fontWeight: 700,
              color: 'inherit',
              textDecoration: 'none',
            }}
          >
            RideFleet
          </Typography>

          <Box sx={{ flexGrow: 1, display: 'flex', gap: 2, justifyContent: 'flex-end', mr: 2 }}>
            {/* Passengers can find and book cars */}
            {(!isAuthenticated || user?.role === 'passenger') && (
              <Button color="inherit" component={Link} to="/cars">
                {t('nav.findCars')}
              </Button>
            )}
            {/* Owners see their portal */}
            {user?.role === 'owner' && (
              <Button color="inherit" onClick={() => navigate('/owner/dashboard')}>
                {t('nav.ownerPortal')}
              </Button>
            )}
            {/* Admins see admin panel */}
            {user?.role === 'admin' && (
              <>
                <Button color="inherit" component={Link} to="/cars">
                  {t('nav.findCars')}
                </Button>
                <Button color="inherit" onClick={() => navigate('/admin/dashboard')}>
                  {t('nav.adminPanel')}
                </Button>
              </>
            )}
          </Box>

          <LanguageSwitcher />

          {isAuthenticated ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography variant="body2">
                {t('common.welcome')}, {user?.profile?.firstName || 'User'}
              </Typography>
              <NotificationBell />
              <IconButton
                size="large"
                aria-label="account of current user"
                aria-controls="menu-appbar"
                aria-haspopup="true"
                onClick={handleMenu}
                color="inherit"
              >
                {user?.profile?.avatar ? (
                  <Avatar src={user.profile.avatar} />
                ) : (
                  <AccountCircleIcon />
                )}
              </IconButton>
              <Menu
                id="menu-appbar"
                anchorEl={anchorEl}
                anchorOrigin={{
                  vertical: 'top',
                  horizontal: 'right',
                }}
                keepMounted
                transformOrigin={{
                  vertical: 'top',
                  horizontal: 'right',
                }}
                open={Boolean(anchorEl)}
                onClose={handleClose}
              >
                <MenuItem onClick={handleDashboard}>{t('common.dashboard')}</MenuItem>
                <MenuItem onClick={handleProfile}>{t('common.profile')}</MenuItem>
                {/* Show My Bookings only for passengers */}
                {user?.role === 'passenger' && (
                  <MenuItem onClick={handleMyBookings}>{t('nav.myBookings')}</MenuItem>
                )}
                {/* Show My Cars for owners */}
                {user?.role === 'owner' && (
                  <MenuItem onClick={() => { navigate('/owner/dashboard'); handleClose(); }}>
                    {t('nav.myCars')}
                  </MenuItem>
                )}
                {/* Support for owners */}
                {user?.role === 'owner' && (
                  <MenuItem onClick={() => { navigate('/support'); handleClose(); }}>
                    <SupportAgentIcon sx={{ mr: 1, fontSize: 20, color: 'primary.main' }} />
                    Support
                  </MenuItem>
                )}
                {/* Favorites only for passengers */}
                {user?.role === 'passenger' && (
                  <MenuItem onClick={() => { navigate('/favorites'); handleClose(); }}>
                    <FavoriteIcon sx={{ mr: 1, fontSize: 20, color: 'error.main' }} />
                    {t('nav.myFavorites')}
                  </MenuItem>
                )}
                <MenuItem onClick={handleLogout}>{t('common.logout')}</MenuItem>
              </Menu>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button color="inherit" component={Link} to="/login">
                {t('common.login')}
              </Button>
              <Button
                color="secondary"
                variant="contained"
                component={Link}
                to="/register"
              >
                {t('common.register')}
              </Button>
            </Box>
          )}
        </Toolbar>
      </Container>
    </AppBar>
  );
};

export default Header;
