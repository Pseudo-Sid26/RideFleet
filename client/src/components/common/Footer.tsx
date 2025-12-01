import React from 'react';
import { Box, Container, Typography, Link, Stack } from '@mui/material';

const Footer: React.FC = () => {
  return (
    <Box
      component="footer"
      sx={{
        py: 3,
        px: 2,
        mt: 'auto',
        backgroundColor: (theme) =>
          theme.palette.mode === 'light'
            ? theme.palette.grey[200]
            : theme.palette.grey[800],
      }}
    >
      <Container maxWidth="lg">
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
            gap: 4,
          }}
        >
          <Box>
            <Typography variant="h6" color="text.primary" gutterBottom>
              RideFleet
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Your trusted car rental platform for intercity and interstate travel.
            </Typography>
          </Box>
          <Box>
            <Typography variant="h6" color="text.primary" gutterBottom>
              Quick Links
            </Typography>
            <Stack spacing={0.5}>
              <Link href="/" color="inherit" display="block">
                Home
              </Link>
              <Link href="/about" color="inherit" display="block">
                About Us
              </Link>
              <Link href="/contact" color="inherit" display="block">
                Contact
              </Link>
            </Stack>
          </Box>
          <Box>
            <Typography variant="h6" color="text.primary" gutterBottom>
              Legal
            </Typography>
            <Stack spacing={0.5}>
              <Link href="/terms" color="inherit" display="block">
                Terms & Conditions
              </Link>
              <Link href="/privacy" color="inherit" display="block">
                Privacy Policy
              </Link>
            </Stack>
          </Box>
        </Box>
        <Box mt={3}>
          <Typography variant="body2" color="text.secondary" align="center">
            {'Copyright © '}
            <Link color="inherit" href="/">
              RideFleet
            </Link>{' '}
            {new Date().getFullYear()}
            {'.'}
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;
