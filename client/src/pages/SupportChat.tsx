import React from 'react';
import {
  Box,
  Container,
  Paper,
  Typography,
  Breadcrumbs,
  Link,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Home as HomeIcon,
  Chat as ChatIcon,
} from '@mui/icons-material';
import ChatList from '../components/common/ChatList';
import { RootState } from '../store';

const SupportChat: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);

  const getDescription = () => {
    switch (user?.role) {
      case 'owner':
        return 'Chat with passengers about bookings, or contact our support team for help with your listings, payments, or any issues.';
      case 'admin':
        return 'Manage support tickets and communicate with users.';
      default:
        return 'Chat with car owners about your bookings, or contact our support team for assistance.';
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      {/* Breadcrumbs */}
      <Breadcrumbs sx={{ mb: 2 }}>
        <Link
          component={RouterLink}
          to="/"
          color="inherit"
          sx={{ display: 'flex', alignItems: 'center' }}
        >
          <HomeIcon sx={{ mr: 0.5 }} fontSize="small" />
          Home
        </Link>
        <Typography color="text.primary" sx={{ display: 'flex', alignItems: 'center' }}>
          <ChatIcon sx={{ mr: 0.5 }} fontSize="small" />
          Support Chat
        </Typography>
      </Breadcrumbs>

      {/* Page Title */}
      <Typography variant="h4" fontWeight="bold" gutterBottom>
        Support & Messages
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        {getDescription()}
      </Typography>

      {/* Chat Interface */}
      <Paper elevation={2} sx={{ height: 'calc(100vh - 250px)', minHeight: 500 }}>
        <ChatList showChatWindow filterType="all" />
      </Paper>
    </Container>
  );
};

export default SupportChat;
