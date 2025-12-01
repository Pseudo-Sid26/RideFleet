import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Stepper,
  Step,
  StepLabel,
  Button,
  Card,
  CardContent,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
  Alert,
  CircularProgress,
  Chip,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Collapse,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  DirectionsCar,
  Person,
  Payment,
  CheckCircle,
  ArrowBack,
  ArrowForward,
  LocationOn,
  CalendarToday,
  Groups,
  Phone,
  Map as MapIcon,
  Receipt,
} from '@mui/icons-material';
import { useAppDispatch, useAppSelector } from '../hooks';
import { RootState } from '../store';
import { fetchCarById } from '../features/cars/carSlice';
import { getEstimate, createBooking, clearEstimate } from '../features/bookings/bookingSlice';
import { initiatePayment, verifyPayment, clearCurrentOrder } from '../features/payment/paymentSlice';
import paymentService from '../services/payment.service';
import invoiceService from '../services/invoice.service';
import { LocationPicker } from '../components/common/MapComponents';
import CouponInput from '../components/common/CouponInput';

const STEPS = ['Select Car', 'Trip Details', 'Review & Pay', 'Confirmation'];

type TripType = 'one-way' | 'round-trip' | 'multi-day' | 'hourly';

interface LocationData {
  address: string;
  city: string;
  state: string;
  coordinates: [number, number];
  landmark?: string;
}

interface BookingFormData {
  tripType: TripType;
  pickupLocation: LocationData;
  dropLocation: LocationData;
  pickupDateTime: string;
  returnDateTime: string;
  passengers: number;
  contactPerson: {
    name: string;
    phone: string;
  };
  paymentMethod: string;
  notes: string;
}

const initialFormData: BookingFormData = {
  tripType: 'one-way',
  pickupLocation: {
    address: '',
    city: '',
    state: '',
    coordinates: [0, 0],
  },
  dropLocation: {
    address: '',
    city: '',
    state: '',
    coordinates: [0, 0],
  },
  pickupDateTime: '',
  returnDateTime: '',
  passengers: 1,
  contactPerson: {
    name: '',
    phone: '',
  },
  paymentMethod: 'upi',
  notes: '',
};

// Helper to format datetime-local input
const getMinDateTime = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
};

const BookingFlow: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();

  const carId = searchParams.get('carId');

  const { user } = useAppSelector((state: RootState) => state.auth);
  const { selectedCar, isLoading: carLoading } = useAppSelector((state: RootState) => state.cars);
  const { estimate, current: createdBooking, isLoading: bookingLoading, error: bookingError } = useAppSelector(
    (state: RootState) => state.bookings
  );
  const { currentOrder, isProcessing: paymentProcessing, error: paymentError } = useAppSelector(
    (state: RootState) => state.payment
  );

  const [activeStep, setActiveStep] = useState(0);
  const [formData, setFormData] = useState<BookingFormData>(initialFormData);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showPickupMap, setShowPickupMap] = useState(false);
  const [showDropMap, setShowDropMap] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);

  // Fetch car details on mount
  useEffect(() => {
    if (carId) {
      dispatch(fetchCarById(carId));
    }
  }, [carId, dispatch]);

  // Pre-fill contact info from user
  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        contactPerson: {
          name: `${user.profile.firstName} ${user.profile.lastName}`.trim(),
          phone: user.phone || '',
        },
      }));
    }
  }, [user]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      dispatch(clearEstimate());
      dispatch(clearCurrentOrder());
    };
  }, [dispatch]);

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount || 0);

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const validateStep = useCallback(
    (step: number): boolean => {
      const errors: Record<string, string> = {};

      if (step === 0) {
        if (!selectedCar) {
          errors.car = 'Please select a car to continue';
        }
      }

      if (step === 1) {
        if (!formData.pickupLocation.city) {
          errors.pickupCity = 'Pickup city is required';
        }
        if (!formData.dropLocation.city) {
          errors.dropCity = 'Drop city is required';
        }
        if (!formData.pickupDateTime) {
          errors.pickupDateTime = 'Pickup date & time is required';
        } else {
          const pickupDate = new Date(formData.pickupDateTime);
          const now = new Date();
          const fourHoursFromNow = new Date(now.getTime() + 4 * 60 * 60 * 1000);
          
          if (pickupDate < now) {
            errors.pickupDateTime = 'Pickup time must be in the future';
          } else if (pickupDate < fourHoursFromNow) {
            errors.pickupDateTime = 'Pickup time must be at least 4 hours from now';
          }
        }
        if (formData.tripType === 'round-trip' && !formData.returnDateTime) {
          errors.returnDateTime = 'Return date & time is required for round trips';
        }
        if (formData.passengers < 1) {
          errors.passengers = 'At least 1 passenger is required';
        }
        if (!formData.contactPerson.name) {
          errors.contactName = 'Contact name is required';
        }
        if (!formData.contactPerson.phone || !/^\d{10}$/.test(formData.contactPerson.phone)) {
          errors.contactPhone = 'Valid 10-digit phone number is required';
        }
      }

      setFormErrors(errors);
      return Object.keys(errors).length === 0;
    },
    [formData, selectedCar]
  );

  const handleNext = async () => {
    if (!validateStep(activeStep)) {
      return;
    }

    if (activeStep === 1) {
      // Fetch estimate before proceeding to review
      await dispatch(
        getEstimate({
          carId: selectedCar!._id,
          tripType: formData.tripType,
          pickupLocation: formData.pickupLocation,
          dropLocation: formData.dropLocation,
          pickupDateTime: new Date(formData.pickupDateTime).toISOString(),
          returnDateTime: formData.returnDateTime ? new Date(formData.returnDateTime).toISOString() : undefined,
          passengers: formData.passengers,
        })
      );
    }

    setActiveStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setActiveStep((prev) => prev - 1);
  };

  const handleCreateBooking = async () => {
    if (!selectedCar || !formData.pickupDateTime) return;

    const bookingData: any = {
      carId: selectedCar._id,
      tripType: formData.tripType,
      pickupLocation: formData.pickupLocation,
      dropLocation: formData.dropLocation,
      pickupDateTime: new Date(formData.pickupDateTime).toISOString(),
      returnDateTime: formData.returnDateTime ? new Date(formData.returnDateTime).toISOString() : undefined,
      passengers: formData.passengers,
      contactPerson: formData.contactPerson,
      paymentMethod: formData.paymentMethod,
      notes: formData.notes,
    };

    // Include coupon if applied
    if (appliedCoupon) {
      bookingData.couponCode = appliedCoupon.code;
    }

    const result = await dispatch(createBooking(bookingData));

    if (createBooking.fulfilled.match(result) && result.payload) {
      // Initiate payment
      setShowPaymentDialog(true);
      const payload = result.payload as { data: { _id: string } };
      await dispatch(initiatePayment({ bookingId: payload.data._id, paymentType: 'advance' }));
    }
  };

  const handlePayNow = async () => {
    if (!currentOrder || !createdBooking) return;

    try {
      const razorpayResponse = await paymentService.openCheckout(currentOrder);

      const verifyResult = await dispatch(
        verifyPayment({
          razorpay_order_id: razorpayResponse.razorpay_order_id,
          razorpay_payment_id: razorpayResponse.razorpay_payment_id,
          razorpay_signature: razorpayResponse.razorpay_signature,
          bookingId: createdBooking._id,
        })
      );

      if (verifyPayment.fulfilled.match(verifyResult)) {
        setShowPaymentDialog(false);
        setActiveStep(3); // Move to confirmation
      }
    } catch (error) {
      // Payment was cancelled or failed
      console.error('Payment failed:', error);
    }
  };

  const renderCarSelection = () => (
    <Box>
      {carLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      ) : selectedCar ? (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 4 }}>
                <Box
                  sx={{
                    height: 200,
                    bgcolor: 'grey.200',
                    borderRadius: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {selectedCar.images?.[0] ? (
                    <img
                      src={selectedCar.images[0]}
                      alt={`${selectedCar.details.make} ${selectedCar.details.model}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <DirectionsCar sx={{ fontSize: 64, color: 'grey.400' }} />
                  )}
                </Box>
              </Grid>
              <Grid size={{ xs: 12, md: 8 }}>
                <Typography variant="h5" fontWeight="bold" gutterBottom>
                  {selectedCar.details.make} {selectedCar.details.model}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                  <Chip label={selectedCar.category.type} size="small" />
                  <Chip label={`${selectedCar.category.seatingCapacity} seats`} size="small" variant="outlined" />
                  <Chip label={selectedCar.details.fuelType} size="small" variant="outlined" />
                  <Chip label={selectedCar.details.transmission} size="small" variant="outlined" />
                </Stack>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  {selectedCar.details.color} • {selectedCar.details.year} • {selectedCar.details.registrationNumber}
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Grid container spacing={2}>
                  <Grid size={6}>
                    <Typography variant="body2" color="text.secondary">
                      Base Rate
                    </Typography>
                    <Typography variant="h6" fontWeight="bold">
                      {formatCurrency(selectedCar.pricing.baseRatePerKm)}/km
                    </Typography>
                  </Grid>
                  <Grid size={6}>
                    <Typography variant="body2" color="text.secondary">
                      Driver Charge
                    </Typography>
                    <Typography variant="h6" fontWeight="bold">
                      {formatCurrency(selectedCar.pricing.driverChargePerDay)}/day
                    </Typography>
                  </Grid>
                </Grid>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      ) : (
        <Alert severity="warning" sx={{ mb: 3 }}>
          No car selected. Please go back and select a car from the listing.
        </Alert>
      )}

      {!carId && (
        <Button variant="outlined" onClick={() => navigate('/cars')}>
          Browse Cars
        </Button>
      )}
    </Box>
  );

  const renderTripDetails = () => (
    <Grid container spacing={3}>
      <Grid size={12}>
        <FormControl fullWidth>
          <InputLabel>Trip Type</InputLabel>
          <Select
            value={formData.tripType}
            label="Trip Type"
            onChange={(e) => setFormData({ ...formData, tripType: e.target.value as TripType })}
          >
            <MenuItem value="one-way">One Way</MenuItem>
            <MenuItem value="round-trip">Round Trip</MenuItem>
            <MenuItem value="multi-day">Multi Day</MenuItem>
            <MenuItem value="hourly">Hourly</MenuItem>
          </Select>
        </FormControl>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="subtitle2" color="text.secondary">
            <LocationOn fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
            Pickup Location
          </Typography>
          <Button
            size="small"
            startIcon={<MapIcon />}
            onClick={() => setShowPickupMap(!showPickupMap)}
            color={showPickupMap ? 'primary' : 'inherit'}
          >
            {showPickupMap ? 'Hide Map' : 'Pick on Map'}
          </Button>
        </Box>
        
        <Collapse in={showPickupMap}>
          <Box sx={{ mb: 2, borderRadius: 1, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
            <LocationPicker
              initialLocation={formData.pickupLocation.coordinates[0] !== 0 ? {
                lat: formData.pickupLocation.coordinates[0],
                lng: formData.pickupLocation.coordinates[1],
                address: formData.pickupLocation.address,
                city: formData.pickupLocation.city,
                state: formData.pickupLocation.state,
              } : undefined}
              onLocationSelect={(location) => {
                setFormData({
                  ...formData,
                  pickupLocation: {
                    ...formData.pickupLocation,
                    address: location.address || '',
                    city: location.city || '',
                    state: location.state || '',
                    coordinates: [location.lat, location.lng],
                  },
                });
              }}
              label="Select Pickup Location"
            />
          </Box>
        </Collapse>

        <TextField
          fullWidth
          label="City"
          value={formData.pickupLocation.city}
          onChange={(e) =>
            setFormData({
              ...formData,
              pickupLocation: { ...formData.pickupLocation, city: e.target.value },
            })
          }
          error={!!formErrors.pickupCity}
          helperText={formErrors.pickupCity}
          sx={{ mb: 2 }}
        />
        <TextField
          fullWidth
          label="State"
          value={formData.pickupLocation.state}
          onChange={(e) =>
            setFormData({
              ...formData,
              pickupLocation: { ...formData.pickupLocation, state: e.target.value },
            })
          }
          sx={{ mb: 2 }}
        />
        <TextField
          fullWidth
          label="Address"
          value={formData.pickupLocation.address}
          onChange={(e) =>
            setFormData({
              ...formData,
              pickupLocation: { ...formData.pickupLocation, address: e.target.value },
            })
          }
        />
        {formData.pickupLocation.coordinates[0] !== 0 && (
          <Typography variant="caption" color="success.main" sx={{ mt: 0.5, display: 'block' }}>
            ✓ Location coordinates saved
          </Typography>
        )}
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="subtitle2" color="text.secondary">
            <LocationOn fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
            Drop Location
          </Typography>
          <Button
            size="small"
            startIcon={<MapIcon />}
            onClick={() => setShowDropMap(!showDropMap)}
            color={showDropMap ? 'primary' : 'inherit'}
          >
            {showDropMap ? 'Hide Map' : 'Pick on Map'}
          </Button>
        </Box>
        
        <Collapse in={showDropMap}>
          <Box sx={{ mb: 2, borderRadius: 1, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
            <LocationPicker
              initialLocation={formData.dropLocation.coordinates[0] !== 0 ? {
                lat: formData.dropLocation.coordinates[0],
                lng: formData.dropLocation.coordinates[1],
                address: formData.dropLocation.address,
                city: formData.dropLocation.city,
                state: formData.dropLocation.state,
              } : undefined}
              onLocationSelect={(location) => {
                setFormData({
                  ...formData,
                  dropLocation: {
                    ...formData.dropLocation,
                    address: location.address || '',
                    city: location.city || '',
                    state: location.state || '',
                    coordinates: [location.lat, location.lng],
                  },
                });
              }}
              label="Select Drop Location"
            />
          </Box>
        </Collapse>

        <TextField
          fullWidth
          label="City"
          value={formData.dropLocation.city}
          onChange={(e) =>
            setFormData({
              ...formData,
              dropLocation: { ...formData.dropLocation, city: e.target.value },
            })
          }
          error={!!formErrors.dropCity}
          helperText={formErrors.dropCity}
          sx={{ mb: 2 }}
        />
        <TextField
          fullWidth
          label="State"
          value={formData.dropLocation.state}
          onChange={(e) =>
            setFormData({
              ...formData,
              dropLocation: { ...formData.dropLocation, state: e.target.value },
            })
          }
          sx={{ mb: 2 }}
        />
        <TextField
          fullWidth
          label="Address"
          value={formData.dropLocation.address}
          onChange={(e) =>
            setFormData({
              ...formData,
              dropLocation: { ...formData.dropLocation, address: e.target.value },
            })
          }
        />
        {formData.dropLocation.coordinates[0] !== 0 && (
          <Typography variant="caption" color="success.main" sx={{ mt: 0.5, display: 'block' }}>
            ✓ Location coordinates saved
          </Typography>
        )}
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          fullWidth
          label="Pickup Date & Time"
          type="datetime-local"
          value={formData.pickupDateTime}
          onChange={(e) => setFormData({ ...formData, pickupDateTime: e.target.value })}
          InputLabelProps={{ shrink: true }}
          inputProps={{ min: getMinDateTime() }}
          error={!!formErrors.pickupDateTime}
          helperText={formErrors.pickupDateTime}
        />
      </Grid>

      {formData.tripType === 'round-trip' && (
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            fullWidth
            label="Return Date & Time"
            type="datetime-local"
            value={formData.returnDateTime}
            onChange={(e) => setFormData({ ...formData, returnDateTime: e.target.value })}
            InputLabelProps={{ shrink: true }}
            inputProps={{ min: formData.pickupDateTime || getMinDateTime() }}
            error={!!formErrors.returnDateTime}
            helperText={formErrors.returnDateTime}
          />
        </Grid>
      )}

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          fullWidth
          type="number"
          label="Number of Passengers"
          value={formData.passengers}
          onChange={(e) => setFormData({ ...formData, passengers: parseInt(e.target.value) || 1 })}
          InputProps={{ inputProps: { min: 1, max: selectedCar?.category.seatingCapacity || 10 } }}
          error={!!formErrors.passengers}
          helperText={formErrors.passengers}
        />
      </Grid>

      <Grid size={12}>
        <Divider sx={{ my: 2 }} />
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
          <Person fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
          Contact Person
        </Typography>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          fullWidth
          label="Name"
          value={formData.contactPerson.name}
          onChange={(e) =>
            setFormData({
              ...formData,
              contactPerson: { ...formData.contactPerson, name: e.target.value },
            })
          }
          error={!!formErrors.contactName}
          helperText={formErrors.contactName}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          fullWidth
          label="Phone Number"
          value={formData.contactPerson.phone}
          onChange={(e) =>
            setFormData({
              ...formData,
              contactPerson: { ...formData.contactPerson, phone: e.target.value.replace(/\D/g, '').slice(0, 10) },
            })
          }
          error={!!formErrors.contactPhone}
          helperText={formErrors.contactPhone}
          InputProps={{ startAdornment: <Phone fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} /> }}
        />
      </Grid>

      <Grid size={12}>
        <TextField
          fullWidth
          label="Special Notes (Optional)"
          multiline
          rows={2}
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          placeholder="Any special requirements or instructions..."
        />
      </Grid>
    </Grid>
  );

  const renderReviewAndPay = () => (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, md: 8 }}>
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" fontWeight="bold" gutterBottom>
            Trip Summary
          </Typography>
          <Divider sx={{ mb: 2 }} />

          <Grid container spacing={2}>
            <Grid size={6}>
              <Typography variant="body2" color="text.secondary">
                <DirectionsCar fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
                Car
              </Typography>
              <Typography variant="body1" fontWeight="bold">
                {selectedCar?.details.make} {selectedCar?.details.model}
              </Typography>
            </Grid>
            <Grid size={6}>
              <Typography variant="body2" color="text.secondary">
                Trip Type
              </Typography>
              <Typography variant="body1" fontWeight="bold" sx={{ textTransform: 'capitalize' }}>
                {formData.tripType.replace('-', ' ')}
              </Typography>
            </Grid>
            <Grid size={6}>
              <Typography variant="body2" color="text.secondary">
                <LocationOn fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
                Pickup
              </Typography>
              <Typography variant="body1">{formData.pickupLocation.city || 'Not specified'}</Typography>
            </Grid>
            <Grid size={6}>
              <Typography variant="body2" color="text.secondary">
                <LocationOn fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
                Drop
              </Typography>
              <Typography variant="body1">{formData.dropLocation.city || 'Not specified'}</Typography>
            </Grid>
            <Grid size={6}>
              <Typography variant="body2" color="text.secondary">
                <CalendarToday fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
                Pickup Date
              </Typography>
              <Typography variant="body1">{formatDateTime(formData.pickupDateTime)}</Typography>
            </Grid>
            <Grid size={6}>
              <Typography variant="body2" color="text.secondary">
                <Groups fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
                Passengers
              </Typography>
              <Typography variant="body1">{formData.passengers}</Typography>
            </Grid>
          </Grid>

          <Divider sx={{ my: 2 }} />

          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Contact Person
          </Typography>
          <Typography variant="body1">
            {formData.contactPerson.name} • {formData.contactPerson.phone}
          </Typography>
        </Paper>

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" fontWeight="bold" gutterBottom>
            Payment Method
          </Typography>
          <FormControl fullWidth>
            <Select
              value={formData.paymentMethod}
              onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
            >
              <MenuItem value="upi">UPI</MenuItem>
              <MenuItem value="card">Credit/Debit Card</MenuItem>
              <MenuItem value="netbanking">Net Banking</MenuItem>
              <MenuItem value="wallet">Wallet</MenuItem>
            </Select>
          </FormControl>
        </Paper>
      </Grid>

      <Grid size={{ xs: 12, md: 4 }}>
        <Paper sx={{ p: 3, position: 'sticky', top: 20, mb: 2 }}>
          <Typography variant="h6" fontWeight="bold" gutterBottom>
            Price Breakdown
          </Typography>
          <Divider sx={{ mb: 2 }} />

          {bookingLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={32} />
            </Box>
          ) : estimate ? (
            <Stack spacing={1.5}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  Base Fare
                </Typography>
                <Typography variant="body2" fontWeight="bold">
                  {formatCurrency(estimate.breakdown.baseAmount)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  Driver Charges
                </Typography>
                <Typography variant="body2" fontWeight="bold">
                  {formatCurrency(estimate.breakdown.driverCharges)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  GST & Fees
                </Typography>
                <Typography variant="body2" fontWeight="bold">
                  {formatCurrency(estimate.breakdown.gst + estimate.breakdown.platformFee)}
                </Typography>
              </Box>
              {appliedCoupon && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="success.main">
                    Coupon Discount ({appliedCoupon.code})
                  </Typography>
                  <Typography variant="body2" fontWeight="bold" color="success.main">
                    -{formatCurrency(appliedCoupon.discount)}
                  </Typography>
                </Box>
              )}
              <Divider />
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body1" fontWeight="bold">
                  Total Amount
                </Typography>
                <Typography variant="body1" fontWeight="bold" color="primary">
                  {formatCurrency(appliedCoupon 
                    ? estimate.estimatedAmount - appliedCoupon.discount 
                    : estimate.estimatedAmount)}
                </Typography>
              </Box>
              {appliedCoupon && (
                <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right', display: 'block' }}>
                  <s>{formatCurrency(estimate.estimatedAmount)}</s> saved {formatCurrency(appliedCoupon.discount)}!
                </Typography>
              )}
              <Divider />
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  Advance (30%)
                </Typography>
                <Typography variant="body2" fontWeight="bold" color="success.main">
                  {formatCurrency(appliedCoupon 
                    ? Math.round((estimate.estimatedAmount - appliedCoupon.discount) * 0.3) 
                    : estimate.breakdown.advanceAmount)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  Pay at Trip End
                </Typography>
                <Typography variant="body2">
                  {formatCurrency(appliedCoupon 
                    ? Math.round((estimate.estimatedAmount - appliedCoupon.discount) * 0.7) 
                    : estimate.breakdown.remainingAmount)}
                </Typography>
              </Box>
            </Stack>
          ) : (
            <Alert severity="info">Price will be calculated based on your trip details</Alert>
          )}
        </Paper>

        {/* Coupon Code Section */}
        {estimate && (
          <Paper sx={{ p: 3, position: 'sticky', top: 20 }}>
            <Typography variant="h6" fontWeight="bold" gutterBottom>
              Have a Coupon?
            </Typography>
            <CouponInput
              bookingAmount={estimate.estimatedAmount}
              tripType={formData.tripType}
              city={formData.pickupLocation.city}
              onCouponApplied={(discount, code) => setAppliedCoupon({ code, discount })}
              onCouponRemoved={() => setAppliedCoupon(null)}
              appliedCoupon={appliedCoupon?.code}
            />
          </Paper>
        )}
      </Grid>
    </Grid>
  );

  const renderConfirmation = () => (
    <Box sx={{ textAlign: 'center', py: 4 }}>
      <CheckCircle sx={{ fontSize: 80, color: 'success.main', mb: 2 }} />
      <Typography variant="h4" fontWeight="bold" gutterBottom>
        Booking Confirmed!
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Your booking has been confirmed. The car owner will contact you shortly.
      </Typography>

      {createdBooking && (
        <Paper sx={{ p: 3, maxWidth: 400, mx: 'auto', mb: 3 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Booking Number
          </Typography>
          <Typography variant="h5" fontWeight="bold" color="primary" gutterBottom>
            {createdBooking.bookingNumber}
          </Typography>
          <Divider sx={{ my: 2 }} />
          <Typography variant="body2" color="text.secondary">
            Status: <Chip label={createdBooking.status} color="info" size="small" />
          </Typography>
        </Paper>
      )}

      <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap">
        {createdBooking && (
          <Button
            variant="outlined"
            startIcon={<Receipt />}
            onClick={async () => {
              try {
                await invoiceService.downloadInvoice(createdBooking._id);
              } catch (error) {
                console.error('Invoice download failed:', error);
                alert('Failed to download invoice. Please try again.');
              }
            }}
          >
            Download Invoice
          </Button>
        )}
        <Button variant="outlined" onClick={() => navigate('/passenger/dashboard')}>
          Go to Dashboard
        </Button>
        <Button variant="contained" onClick={() => navigate('/cars')}>
          Book Another Car
        </Button>
      </Stack>
    </Box>
  );

  const renderStepContent = () => {
    switch (activeStep) {
      case 0:
        return renderCarSelection();
      case 1:
        return renderTripDetails();
      case 2:
        return renderReviewAndPay();
      case 3:
        return renderConfirmation();
      default:
        return null;
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h4" fontWeight="bold" gutterBottom>
          Book Your Ride
        </Typography>

        <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
          {STEPS.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {(bookingError || paymentError) && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {bookingError || paymentError}
          </Alert>
        )}

        {renderStepContent()}

        {activeStep < 3 && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 4 }}>
            <Button disabled={activeStep === 0} onClick={handleBack} startIcon={<ArrowBack />}>
              Back
            </Button>

            {activeStep === 2 ? (
              <Button
                variant="contained"
                onClick={handleCreateBooking}
                disabled={bookingLoading || !estimate}
                startIcon={<Payment />}
              >
                {bookingLoading ? 'Processing...' : `Pay ${formatCurrency(estimate?.breakdown.advanceAmount || 0)}`}
              </Button>
            ) : (
              <Button
                variant="contained"
                onClick={handleNext}
                endIcon={<ArrowForward />}
                disabled={activeStep === 0 && !selectedCar}
              >
                Next
              </Button>
            )}
          </Box>
        )}
      </Paper>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Complete Payment</DialogTitle>
        <DialogContent>
          {paymentProcessing ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 4 }}>
              <CircularProgress sx={{ mb: 2 }} />
              <Typography>Preparing payment...</Typography>
            </Box>
          ) : currentOrder ? (
            <Box sx={{ textAlign: 'center', py: 2 }}>
              <Typography variant="h6" gutterBottom>
                Pay Advance Amount
              </Typography>
              <Typography variant="h4" fontWeight="bold" color="primary" gutterBottom>
                {formatCurrency(currentOrder.amount / 100)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Booking #{currentOrder.bookingNumber}
              </Typography>
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowPaymentDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handlePayNow} disabled={!currentOrder || paymentProcessing}>
            Pay Now
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default BookingFlow;
