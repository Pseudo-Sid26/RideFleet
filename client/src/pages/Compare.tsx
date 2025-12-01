import React from 'react';
import { Container, Typography, Box, Breadcrumbs, Link } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { Home as HomeIcon, NavigateNext } from '@mui/icons-material';
import CarComparison from '../components/common/CarComparison';

const Compare: React.FC = () => {
  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      {/* Breadcrumbs */}
      <Breadcrumbs separator={<NavigateNext fontSize="small" />} sx={{ mb: 3 }}>
        <Link
          component={RouterLink}
          to="/"
          color="inherit"
          sx={{ display: 'flex', alignItems: 'center' }}
        >
          <HomeIcon sx={{ mr: 0.5 }} fontSize="small" />
          Home
        </Link>
        <Link component={RouterLink} to="/cars" color="inherit">
          Cars
        </Link>
        <Typography color="text.primary">Compare</Typography>
      </Breadcrumbs>

      {/* Page Title */}
      <Box mb={4}>
        <Typography variant="h4" fontWeight="bold" gutterBottom>
          Compare Cars
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Compare features, prices, and specifications side by side to find your perfect car
        </Typography>
      </Box>

      {/* Comparison Component (full page mode) */}
      <CarComparison showFab={false} />
    </Container>
  );
};

export default Compare;
