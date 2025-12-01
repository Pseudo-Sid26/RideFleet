import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Avatar,
  Rating,
  Fab,
  Badge,
  Drawer,
  Divider,
  Card,
  CardMedia,
} from '@mui/material';
import {
  Close as CloseIcon,
  Compare as CompareIcon,
  Check as CheckIcon,
  Remove as RemoveIcon,
  Delete as DeleteIcon,
  LocalGasStation as FuelIcon,
  AirlineSeatReclineNormal as SeatIcon,
  Settings as TransmissionIcon,
  AcUnit as AcIcon,
  Bluetooth as BluetoothIcon,
  Usb as UsbIcon,
  MusicNote as MusicIcon,
  WbSunny as SunroofIcon,
  Security as AirbagsIcon,
  Luggage as LuggageIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { comparisonService, ComparisonCar } from '../../services/comparison.service';

interface CarComparisonProps {
  showFab?: boolean;
}

const CarComparison: React.FC<CarComparisonProps> = ({ showFab = true }) => {
  const navigate = useNavigate();
  const [cars, setCars] = useState<ComparisonCar[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    // Initial load
    setCars(comparisonService.getComparisonList());

    // Subscribe to changes
    const unsubscribe = comparisonService.subscribe((list) => {
      setCars(list);
    });

    return unsubscribe;
  }, []);

  const handleRemove = (carId: string) => {
    comparisonService.removeFromComparison(carId);
  };

  const handleClear = () => {
    comparisonService.clearComparison();
    setDrawerOpen(false);
  };

  const formatCurrency = (amount: number) => `₹${amount.toLocaleString()}`;

  const FeatureCheck: React.FC<{ value: boolean | number }> = ({ value }) => {
    if (typeof value === 'boolean') {
      return value ? (
        <CheckIcon color="success" fontSize="small" />
      ) : (
        <RemoveIcon color="disabled" fontSize="small" />
      );
    }
    return <Typography variant="body2">{value}</Typography>;
  };

  const comparisonRows = [
    { label: 'Type', getValue: (car: ComparisonCar) => car.category.type },
    { label: 'Year', getValue: (car: ComparisonCar) => car.details.year },
    { label: 'Seating Capacity', getValue: (car: ComparisonCar) => `${car.category.seatingCapacity} seats`, icon: <SeatIcon fontSize="small" /> },
    { label: 'Fuel Type', getValue: (car: ComparisonCar) => car.category.fuelType, icon: <FuelIcon fontSize="small" /> },
    { label: 'Transmission', getValue: (car: ComparisonCar) => car.category.transmission, icon: <TransmissionIcon fontSize="small" /> },
    { label: 'Base Price/Day', getValue: (car: ComparisonCar) => formatCurrency(car.pricing.basePrice), highlight: true },
    { label: 'Price/Km', getValue: (car: ComparisonCar) => formatCurrency(car.pricing.pricePerKm) },
    { label: 'Driver Charges/Day', getValue: (car: ComparisonCar) => formatCurrency(car.pricing.driverCharges) },
    { label: 'Rating', getValue: (car: ComparisonCar) => car.ratings.average, isRating: true },
    { label: 'Reviews', getValue: (car: ComparisonCar) => `${car.ratings.count} reviews` },
    { label: 'AC', getValue: (car: ComparisonCar) => car.features.ac, isFeature: true, icon: <AcIcon fontSize="small" /> },
    { label: 'GPS', getValue: (car: ComparisonCar) => car.features.gps, isFeature: true },
    { label: 'Bluetooth', getValue: (car: ComparisonCar) => car.features.bluetooth, isFeature: true, icon: <BluetoothIcon fontSize="small" /> },
    { label: 'USB Charger', getValue: (car: ComparisonCar) => car.features.usbCharger, isFeature: true, icon: <UsbIcon fontSize="small" /> },
    { label: 'Music System', getValue: (car: ComparisonCar) => car.features.musicSystem, isFeature: true, icon: <MusicIcon fontSize="small" /> },
    { label: 'Sunroof', getValue: (car: ComparisonCar) => car.features.sunroof, isFeature: true, icon: <SunroofIcon fontSize="small" /> },
    { label: 'Airbags', getValue: (car: ComparisonCar) => car.features.airbags, icon: <AirbagsIcon fontSize="small" /> },
    { label: 'Luggage Capacity', getValue: (car: ComparisonCar) => `${car.features.luggageCapacity} bags`, icon: <LuggageIcon fontSize="small" /> },
  ];

  // Find best values for highlighting
  const getBestValue = (row: typeof comparisonRows[0]): string | null => {
    if (cars.length < 2) return null;
    
    const values = cars.map((car) => {
      const val = row.getValue(car);
      if (typeof val === 'number') return val;
      if (typeof val === 'string' && val.startsWith('₹')) {
        return parseInt(val.replace(/[₹,]/g, ''));
      }
      return null;
    });

    if (values.some((v) => v === null)) return null;

    // For prices, lower is better
    if (row.label.includes('Price') || row.label.includes('Charges')) {
      const minVal = Math.min(...(values as number[]));
      const minIndex = values.indexOf(minVal);
      return cars[minIndex]?._id;
    }
    
    // For ratings and features, higher is better
    if (row.label === 'Rating' || row.label === 'Airbags' || row.label === 'Seating Capacity') {
      const maxVal = Math.max(...(values as number[]));
      const maxIndex = values.indexOf(maxVal);
      return cars[maxIndex]?._id;
    }

    return null;
  };

  if (!showFab && cars.length === 0) {
    return (
      <Box textAlign="center" py={8}>
        <CompareIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
        <Typography variant="h6" color="text.secondary">
          No cars to compare
        </Typography>
        <Typography variant="body2" color="text.secondary" mb={3}>
          Add cars to comparison from the car listing or details page
        </Typography>
        <Button variant="contained" onClick={() => navigate('/cars')}>
          Browse Cars
        </Button>
      </Box>
    );
  }

  return (
    <>
      {/* Floating Action Button */}
      {showFab && cars.length > 0 && (
        <Fab
          color="primary"
          sx={{
            position: 'fixed',
            bottom: 80,
            right: 24,
            zIndex: 1000,
          }}
          onClick={() => setDrawerOpen(true)}
        >
          <Badge badgeContent={cars.length} color="error">
            <CompareIcon />
          </Badge>
        </Fab>
      )}

      {/* Comparison Drawer */}
      <Drawer
        anchor="right"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        PaperProps={{
          sx: { width: { xs: '100%', sm: 400, md: Math.min(300 * cars.length + 200, 1200) } },
        }}
      >
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">
            Compare Cars ({cars.length})
          </Typography>
          <Box>
            <Button size="small" color="error" onClick={handleClear} sx={{ mr: 1 }}>
              Clear All
            </Button>
            <IconButton onClick={() => setDrawerOpen(false)}>
              <CloseIcon />
            </IconButton>
          </Box>
        </Box>
        <Divider />
        
        {cars.length > 0 && (
          <TableContainer sx={{ maxHeight: 'calc(100vh - 120px)' }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ minWidth: 120, bgcolor: 'background.paper' }}>
                    <Typography variant="subtitle2">Specification</Typography>
                  </TableCell>
                  {cars.map((car) => (
                    <TableCell
                      key={car._id}
                      align="center"
                      sx={{ minWidth: 180, bgcolor: 'background.paper' }}
                    >
                      <Box position="relative">
                        <IconButton
                          size="small"
                          sx={{ position: 'absolute', top: -8, right: -8 }}
                          onClick={() => handleRemove(car._id)}
                        >
                          <CloseIcon fontSize="small" />
                        </IconButton>
                        <Avatar
                          src={car.images[0]}
                          variant="rounded"
                          sx={{ width: 100, height: 70, mx: 'auto', mb: 1 }}
                        />
                        <Typography variant="subtitle2" noWrap>
                          {car.details.make} {car.details.model}
                        </Typography>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => {
                            navigate(`/cars/${car._id}`);
                            setDrawerOpen(false);
                          }}
                          sx={{ mt: 1 }}
                        >
                          View Details
                        </Button>
                      </Box>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {comparisonRows.map((row) => {
                  const bestCarId = getBestValue(row);
                  return (
                    <TableRow key={row.label} hover>
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          {row.icon}
                          <Typography variant="body2">{row.label}</Typography>
                        </Box>
                      </TableCell>
                      {cars.map((car) => {
                        const value = row.getValue(car);
                        const isBest = bestCarId === car._id;
                        return (
                          <TableCell
                            key={car._id}
                            align="center"
                            sx={{
                              bgcolor: isBest ? 'success.light' : undefined,
                              fontWeight: isBest ? 'bold' : 'normal',
                            }}
                          >
                            {row.isRating ? (
                              <Box display="flex" alignItems="center" justifyContent="center" gap={0.5}>
                                <Rating value={value as number} precision={0.1} size="small" readOnly />
                                <Typography variant="body2">({value})</Typography>
                              </Box>
                            ) : row.isFeature ? (
                              <FeatureCheck value={value as boolean} />
                            ) : row.highlight ? (
                              <Typography variant="body2" fontWeight="bold" color="primary">
                                {value}
                              </Typography>
                            ) : (
                              <Typography variant="body2">{value}</Typography>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {cars.length === 0 && (
          <Box textAlign="center" p={4}>
            <Typography color="text.secondary">
              Add cars to comparison to see them here
            </Typography>
          </Box>
        )}
      </Drawer>

      {/* Full page comparison (when not using FAB mode) */}
      {!showFab && cars.length > 0 && (
        <Paper sx={{ p: 3 }}>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
            <Typography variant="h5">
              Compare Cars ({cars.length})
            </Typography>
            <Button color="error" startIcon={<DeleteIcon />} onClick={handleClear}>
              Clear All
            </Button>
          </Box>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ minWidth: 150 }}>
                    <Typography fontWeight="bold">Specification</Typography>
                  </TableCell>
                  {cars.map((car) => (
                    <TableCell key={car._id} align="center" sx={{ minWidth: 200 }}>
                      <Box position="relative">
                        <IconButton
                          size="small"
                          sx={{ position: 'absolute', top: 0, right: 0 }}
                          onClick={() => handleRemove(car._id)}
                        >
                          <CloseIcon fontSize="small" />
                        </IconButton>
                        <Card sx={{ maxWidth: 200, mx: 'auto' }}>
                          <CardMedia
                            component="img"
                            height="120"
                            image={car.images[0] || 'https://via.placeholder.com/200x120'}
                            alt={`${car.details.make} ${car.details.model}`}
                          />
                        </Card>
                        <Typography variant="h6" mt={1}>
                          {car.details.make} {car.details.model}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {car.details.year}
                        </Typography>
                        <Button
                          variant="contained"
                          size="small"
                          onClick={() => navigate(`/cars/${car._id}`)}
                          sx={{ mt: 1 }}
                        >
                          Book Now
                        </Button>
                      </Box>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {comparisonRows.map((row) => {
                  const bestCarId = getBestValue(row);
                  return (
                    <TableRow key={row.label}>
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          {row.icon}
                          <Typography>{row.label}</Typography>
                        </Box>
                      </TableCell>
                      {cars.map((car) => {
                        const value = row.getValue(car);
                        const isBest = bestCarId === car._id;
                        return (
                          <TableCell
                            key={car._id}
                            align="center"
                            sx={{
                              bgcolor: isBest ? 'success.light' : undefined,
                            }}
                          >
                            {row.isRating ? (
                              <Box display="flex" alignItems="center" justifyContent="center" gap={1}>
                                <Rating value={value as number} precision={0.1} readOnly />
                                <Typography>({value})</Typography>
                              </Box>
                            ) : row.isFeature ? (
                              <FeatureCheck value={value as boolean} />
                            ) : row.highlight ? (
                              <Typography fontWeight="bold" color="primary" variant="h6">
                                {value}
                              </Typography>
                            ) : (
                              <Typography>{value}</Typography>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </>
  );
};

export default CarComparison;
