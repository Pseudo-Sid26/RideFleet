import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  TextField,
  Button,
  MenuItem,
  Alert,
  CircularProgress,
  Stepper,
  Step,
  StepLabel,
  Card,
  CardContent,
  InputAdornment,
  Chip,
  IconButton,
  Tabs,
  Tab,
} from '@mui/material';
import {
  DirectionsCar,
  AttachMoney,
  PhotoCamera,
  Description,
  ArrowBack,
  ArrowForward,
  Close,
  Add,
  Link as LinkIcon,
  CloudUpload,
} from '@mui/icons-material';
import { useAppDispatch, useAppSelector } from '../hooks';
import { createCar } from '../features/cars/carSlice';
import { RootState } from '../store';
import ImageUpload from '../components/common/ImageUpload';

const steps = ['Basic Details', 'Category & Features', 'Pricing', 'Documents & Images'];

const carTypes = ['sedan', 'suv', 'muv', 'tempo-traveller', 'luxury'];
const fuelTypes = ['petrol', 'diesel', 'cng', 'electric'];
const transmissionTypes = ['manual', 'automatic'];

interface CarFormData {
  make: string;
  model: string;
  year: number;
  registrationNumber: string;
  color: string;
  type: string;
  seatingCapacity: number;
  luggageCapacity: number;
  fuelType: string;
  transmission: string;
  features: string[];
  baseRatePerKm: number;
  driverChargesPerDay: number;
  driverChargesPerNight: number;
  minimumKmPerDay: number;
  minimumDays: number;
  extraKmRate: number;
  extraHourCharge: number;
  city: string;
  state: string;
  images: string[];
  description: string;
  // Insurance
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insuranceValidUpto: string;
  insuranceCoverageAmount: number;
  // Documents
  rcBookUrl: string;
  insuranceDocUrl: string;
  permitUrl: string;
  pollutionCertificateUrl: string;
  // Permits
  hasAllIndiaPermit: boolean;
  permitValidUpto: string;
}

const initialFormData: CarFormData = {
  make: '',
  model: '',
  year: new Date().getFullYear(),
  registrationNumber: '',
  color: 'White',
  type: 'sedan',
  seatingCapacity: 4,
  luggageCapacity: 2,
  fuelType: 'petrol',
  transmission: 'manual',
  features: [],
  baseRatePerKm: 12,
  driverChargesPerDay: 500,
  driverChargesPerNight: 500,
  minimumKmPerDay: 250,
  minimumDays: 1,
  extraKmRate: 10,
  extraHourCharge: 100,
  city: '',
  state: '',
  images: [],
  description: '',
  insuranceProvider: '',
  insurancePolicyNumber: '',
  insuranceValidUpto: '',
  insuranceCoverageAmount: 500000,
  rcBookUrl: '',
  insuranceDocUrl: '',
  permitUrl: '',
  pollutionCertificateUrl: '',
  hasAllIndiaPermit: true,
  permitValidUpto: '',
};

const commonFeatures = [
  'AC',
  'Music System',
  'GPS Navigation',
  'Bluetooth',
  'USB Charging',
  'First Aid Kit',
  'Carrier',
  'Child Seat',
  'Leather Seats',
  'Sunroof',
  'Push Start',
  'Rear Camera',
];

const AddCar: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { isSaving, error } = useAppSelector((state: RootState) => state.cars);

  const [activeStep, setActiveStep] = useState(0);
  const [formData, setFormData] = useState<CarFormData>(initialFormData);
  const [validationErrors, setValidationErrors] = useState<Partial<Record<keyof CarFormData, string>>>({});
  const [newImageUrl, setNewImageUrl] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [imageInputTab, setImageInputTab] = useState(0);

  const handleChange = (field: keyof CarFormData) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const value = event.target.type === 'checkbox' 
      ? (event.target as HTMLInputElement).checked 
      : event.target.value;
    setFormData((prev) => ({
      ...prev,
      [field]: ['year', 'seatingCapacity', 'luggageCapacity', 'baseRatePerKm', 'driverChargesPerDay', 'driverChargesPerNight', 'minimumKmPerDay', 'minimumDays', 'extraKmRate', 'extraHourCharge', 'insuranceCoverageAmount'].includes(field)
        ? Number(value)
        : value,
    }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const toggleFeature = (feature: string) => {
    setFormData((prev) => ({
      ...prev,
      features: prev.features.includes(feature)
        ? prev.features.filter((f) => f !== feature)
        : [...prev.features, feature],
    }));
  };

  const addImageUrl = () => {
    if (newImageUrl.trim() && !formData.images.includes(newImageUrl.trim())) {
      setFormData((prev) => ({
        ...prev,
        images: [...prev.images, newImageUrl.trim()],
      }));
      setNewImageUrl('');
    }
  };

  const removeImage = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const validateStep = (step: number): boolean => {
    const errors: Partial<Record<keyof CarFormData, string>> = {};

    switch (step) {
      case 0:
        if (!formData.make.trim()) errors.make = 'Make is required';
        if (!formData.model.trim()) errors.model = 'Model is required';
        if (!formData.registrationNumber.trim()) errors.registrationNumber = 'Registration number is required';
        if (!formData.color.trim()) errors.color = 'Color is required';
        if (formData.year < 2000 || formData.year > new Date().getFullYear() + 1) {
          errors.year = 'Invalid year';
        }
        break;
      case 1:
        if (formData.seatingCapacity < 2 || formData.seatingCapacity > 20) {
          errors.seatingCapacity = 'Seating capacity must be between 2 and 20';
        }
        if (formData.luggageCapacity < 0) {
          errors.luggageCapacity = 'Luggage capacity cannot be negative';
        }
        break;
      case 2:
        if (formData.baseRatePerKm < 8 || formData.baseRatePerKm > 50) {
          errors.baseRatePerKm = 'Base rate must be between ₹8 and ₹50 per km';
        }
        if (formData.driverChargesPerDay < 500 || formData.driverChargesPerDay > 1500) {
          errors.driverChargesPerDay = 'Driver charges must be between ₹500 and ₹1500 per day';
        }
        if (formData.driverChargesPerNight < 300 || formData.driverChargesPerNight > 1000) {
          errors.driverChargesPerNight = 'Night charges must be between ₹300 and ₹1000';
        }
        if (!formData.city.trim()) errors.city = 'City is required';
        if (!formData.state.trim()) errors.state = 'State is required';
        break;
      case 3:
        if (formData.images.length < 3) errors.images = 'At least 3 images are required';
        if (formData.images.length > 10) errors.images = 'Maximum 10 images allowed';
        if (!formData.insuranceProvider.trim()) errors.insuranceProvider = 'Insurance provider is required';
        if (!formData.insurancePolicyNumber.trim()) errors.insurancePolicyNumber = 'Policy number is required';
        if (!formData.insuranceValidUpto) errors.insuranceValidUpto = 'Insurance validity date is required';
        if (formData.insuranceCoverageAmount < 100000) errors.insuranceCoverageAmount = 'Coverage amount must be at least ₹1,00,000';
        if (!formData.rcBookUrl.trim()) errors.rcBookUrl = 'RC Book document is required';
        if (!formData.insuranceDocUrl.trim()) errors.insuranceDocUrl = 'Insurance document is required';
        if (!formData.permitUrl.trim()) errors.permitUrl = 'Permit document is required';
        if (!formData.pollutionCertificateUrl.trim()) errors.pollutionCertificateUrl = 'Pollution certificate is required';
        if (!formData.permitValidUpto) errors.permitValidUpto = 'Permit validity date is required';
        break;
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(activeStep)) {
      setActiveStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    setActiveStep((prev) => prev - 1);
  };

  const handleSubmit = async () => {
    if (!validateStep(activeStep)) return;

    setSubmitError(null);

    const payload = {
      details: {
        make: formData.make,
        model: formData.model,
        year: formData.year,
        registrationNumber: formData.registrationNumber.toUpperCase(),
        color: formData.color,
        fuelType: formData.fuelType,
        transmission: formData.transmission,
      },
      category: {
        type: formData.type,
        seatingCapacity: formData.seatingCapacity,
        luggageCapacity: formData.luggageCapacity,
      },
      features: {
        ac: formData.features.includes('AC'),
        musicSystem: formData.features.includes('Music System'),
        gps: formData.features.includes('GPS Navigation'),
        wifi: formData.features.includes('Bluetooth') || formData.features.includes('WiFi'),
        childSeat: formData.features.includes('Child Seat'),
        firstAid: formData.features.includes('First Aid Kit'),
        other: formData.features.filter(f => !['AC', 'Music System', 'GPS Navigation', 'Bluetooth', 'WiFi', 'Child Seat', 'First Aid Kit'].includes(f)),
      },
      pricing: {
        baseRatePerKm: formData.baseRatePerKm,
        driverChargePerDay: formData.driverChargesPerDay,
        driverChargePerNight: formData.driverChargesPerNight,
        minimumKm: formData.minimumKmPerDay,
        minimumDays: formData.minimumDays,
        extraKmCharge: formData.extraKmRate,
        extraHourCharge: formData.extraHourCharge,
      },
      insurance: {
        provider: formData.insuranceProvider,
        policyNumber: formData.insurancePolicyNumber,
        validUpto: new Date(formData.insuranceValidUpto),
        coverageAmount: formData.insuranceCoverageAmount,
      },
      documents: {
        rcBook: formData.rcBookUrl,
        insurance: formData.insuranceDocUrl,
        permit: formData.permitUrl,
        pollutionCertificate: formData.pollutionCertificateUrl,
      },
      permits: {
        hasAllIndiaPermit: formData.hasAllIndiaPermit,
        statePermits: [],
        validUpto: new Date(formData.permitValidUpto),
        touristPermit: true,
      },
      location: {
        city: formData.city,
        state: formData.state,
      },
      images: formData.images,
      description: formData.description || undefined,
    };

    try {
      await dispatch(createCar(payload as any)).unwrap();
      setSubmitSuccess(true);
      setTimeout(() => {
        navigate('/owner/dashboard');
      }, 2000);
    } catch (err: any) {
      setSubmitError(err || 'Failed to add car. Please try again.');
    }
  };

  const renderStepContent = (step: number) => {
    switch (step) {
      case 0:
        return (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
            <TextField
              label="Make / Brand"
              placeholder="e.g., Toyota, Maruti Suzuki"
              value={formData.make}
              onChange={handleChange('make')}
              error={!!validationErrors.make}
              helperText={validationErrors.make}
              required
              fullWidth
            />
            <TextField
              label="Model"
              placeholder="e.g., Innova Crysta, Ertiga"
              value={formData.model}
              onChange={handleChange('model')}
              error={!!validationErrors.model}
              helperText={validationErrors.model}
              required
              fullWidth
            />
            <TextField
              label="Year of Manufacture"
              type="number"
              value={formData.year}
              onChange={handleChange('year')}
              error={!!validationErrors.year}
              helperText={validationErrors.year}
              inputProps={{ min: 2000, max: new Date().getFullYear() + 1 }}
              required
              fullWidth
            />
            <TextField
              label="Registration Number"
              placeholder="e.g., MH02AB1234"
              value={formData.registrationNumber}
              onChange={handleChange('registrationNumber')}
              error={!!validationErrors.registrationNumber}
              helperText={validationErrors.registrationNumber}
              required
              fullWidth
            />
            <TextField
              label="Color"
              placeholder="e.g., White, Silver"
              value={formData.color}
              onChange={handleChange('color')}
              fullWidth
            />
          </Box>
        );

      case 1:
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
              <TextField
                select
                label="Car Type"
                value={formData.type}
                onChange={handleChange('type')}
                required
                fullWidth
              >
                {carTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type.charAt(0).toUpperCase() + type.slice(1).replace('-', ' ')}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Seating Capacity"
                type="number"
                value={formData.seatingCapacity}
                onChange={handleChange('seatingCapacity')}
                error={!!validationErrors.seatingCapacity}
                helperText={validationErrors.seatingCapacity || 'Number of passengers'}
                inputProps={{ min: 2, max: 20 }}
                required
                fullWidth
              />
              <TextField
                label="Luggage Capacity"
                type="number"
                value={formData.luggageCapacity}
                onChange={handleChange('luggageCapacity')}
                error={!!validationErrors.luggageCapacity}
                helperText={validationErrors.luggageCapacity || 'Number of large bags'}
                inputProps={{ min: 0, max: 10 }}
                required
                fullWidth
              />
              <TextField
                select
                label="Fuel Type"
                value={formData.fuelType}
                onChange={handleChange('fuelType')}
                required
                fullWidth
              >
                {fuelTypes.map((fuel) => (
                  <MenuItem key={fuel} value={fuel}>
                    {fuel.charAt(0).toUpperCase() + fuel.slice(1)}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Transmission"
                value={formData.transmission}
                onChange={handleChange('transmission')}
                required
                fullWidth
              >
                {transmissionTypes.map((trans) => (
                  <MenuItem key={trans} value={trans}>
                    {trans.charAt(0).toUpperCase() + trans.slice(1)}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
            <Box>
              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Features (select all that apply)
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {commonFeatures.map((feature) => (
                  <Chip
                    key={feature}
                    label={feature}
                    onClick={() => toggleFeature(feature)}
                    color={formData.features.includes(feature) ? 'primary' : 'default'}
                    variant={formData.features.includes(feature) ? 'filled' : 'outlined'}
                  />
                ))}
              </Box>
            </Box>
          </Box>
        );

      case 2:
        return (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
            <TextField
              label="Base Rate per Km"
              type="number"
              value={formData.baseRatePerKm}
              onChange={handleChange('baseRatePerKm')}
              error={!!validationErrors.baseRatePerKm}
              helperText={validationErrors.baseRatePerKm || '₹8 - ₹50 per km'}
              InputProps={{
                startAdornment: <InputAdornment position="start">₹</InputAdornment>,
              }}
              inputProps={{ min: 8, max: 50 }}
              required
              fullWidth
            />
            <TextField
              label="Driver Charges per Day"
              type="number"
              value={formData.driverChargesPerDay}
              onChange={handleChange('driverChargesPerDay')}
              error={!!validationErrors.driverChargesPerDay}
              helperText={validationErrors.driverChargesPerDay || '₹500 - ₹1500 per day'}
              InputProps={{
                startAdornment: <InputAdornment position="start">₹</InputAdornment>,
              }}
              inputProps={{ min: 500, max: 1500 }}
              required
              fullWidth
            />
            <TextField
              label="Driver Charges per Night"
              type="number"
              value={formData.driverChargesPerNight}
              onChange={handleChange('driverChargesPerNight')}
              error={!!validationErrors.driverChargesPerNight}
              helperText={validationErrors.driverChargesPerNight || '₹300 - ₹1000 per night'}
              InputProps={{
                startAdornment: <InputAdornment position="start">₹</InputAdornment>,
              }}
              inputProps={{ min: 300, max: 1000 }}
              required
              fullWidth
            />
            <TextField
              label="Minimum Km per Day"
              type="number"
              value={formData.minimumKmPerDay}
              onChange={handleChange('minimumKmPerDay')}
              helperText="Minimum km to be charged per day (e.g., 250)"
              inputProps={{ min: 100 }}
              fullWidth
            />
            <TextField
              label="Extra Km Rate"
              type="number"
              value={formData.extraKmRate}
              onChange={handleChange('extraKmRate')}
              helperText="Rate for km beyond minimum"
              InputProps={{
                startAdornment: <InputAdornment position="start">₹</InputAdornment>,
              }}
              inputProps={{ min: 0 }}
              fullWidth
            />
            <TextField
              label="City"
              placeholder="e.g., Mumbai, Delhi"
              value={formData.city}
              onChange={handleChange('city')}
              error={!!validationErrors.city}
              helperText={validationErrors.city || 'Where is the car based?'}
              required
              fullWidth
            />
            <TextField
              label="State"
              placeholder="e.g., Maharashtra, Delhi"
              value={formData.state}
              onChange={handleChange('state')}
              error={!!validationErrors.state}
              helperText={validationErrors.state}
              required
              fullWidth
            />
          </Box>
        );

      case 3:
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {/* Car Images Section */}
            <Box>
              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Car Images *
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Upload at least 3 images (max 10) of your car from different angles.
              </Typography>
              
              <Tabs 
                value={imageInputTab} 
                onChange={(_, val) => setImageInputTab(val)}
                sx={{ mb: 2 }}
              >
                <Tab icon={<CloudUpload />} label="Upload" />
                <Tab icon={<LinkIcon />} label="URL" />
              </Tabs>

              {imageInputTab === 0 ? (
                <ImageUpload
                  images={formData.images}
                  onChange={(images) => setFormData((prev) => ({ ...prev, images }))}
                  maxImages={10}
                />
              ) : (
                <Box>
                  <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <TextField
                      label="Image URL"
                      placeholder="https://example.com/car-image.jpg"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      fullWidth
                    />
                    <Button variant="outlined" onClick={addImageUrl} startIcon={<Add />}>
                      Add
                    </Button>
                  </Box>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                    {formData.images.map((url, index) => (
                      <Box
                        key={index}
                        sx={{
                          position: 'relative',
                          width: 150,
                          height: 100,
                          borderRadius: 1,
                          overflow: 'hidden',
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <img
                          src={url}
                          alt={`Car ${index + 1}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=150&h=100&fit=crop';
                          }}
                        />
                        <IconButton
                          size="small"
                          sx={{
                            position: 'absolute',
                            top: 4,
                            right: 4,
                            bgcolor: 'background.paper',
                            '&:hover': { bgcolor: 'error.light', color: 'white' },
                          }}
                          onClick={() => removeImage(index)}
                        >
                          <Close fontSize="small" />
                        </IconButton>
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}

              {validationErrors.images && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {validationErrors.images}
                </Alert>
              )}
              
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                {formData.images.length}/10 images added (minimum 3 required)
              </Typography>
            </Box>

            {/* Insurance Details Section */}
            <Box>
              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Insurance Details *
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
                <TextField
                  label="Insurance Provider"
                  placeholder="e.g., ICICI Lombard, HDFC Ergo"
                  value={formData.insuranceProvider}
                  onChange={handleChange('insuranceProvider')}
                  error={!!validationErrors.insuranceProvider}
                  helperText={validationErrors.insuranceProvider}
                  required
                  fullWidth
                />
                <TextField
                  label="Policy Number"
                  placeholder="e.g., POL123456789"
                  value={formData.insurancePolicyNumber}
                  onChange={handleChange('insurancePolicyNumber')}
                  error={!!validationErrors.insurancePolicyNumber}
                  helperText={validationErrors.insurancePolicyNumber}
                  required
                  fullWidth
                />
                <TextField
                  label="Insurance Valid Until"
                  type="date"
                  value={formData.insuranceValidUpto}
                  onChange={handleChange('insuranceValidUpto')}
                  error={!!validationErrors.insuranceValidUpto}
                  helperText={validationErrors.insuranceValidUpto}
                  InputLabelProps={{ shrink: true }}
                  required
                  fullWidth
                />
                <TextField
                  label="Coverage Amount"
                  type="number"
                  value={formData.insuranceCoverageAmount}
                  onChange={handleChange('insuranceCoverageAmount')}
                  error={!!validationErrors.insuranceCoverageAmount}
                  helperText={validationErrors.insuranceCoverageAmount || 'Minimum ₹1,00,000'}
                  InputProps={{
                    startAdornment: <InputAdornment position="start">₹</InputAdornment>,
                  }}
                  inputProps={{ min: 100000 }}
                  required
                  fullWidth
                />
              </Box>
            </Box>

            {/* Documents Section */}
            <Box>
              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Required Documents *
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Upload document images or provide URLs to document images/PDFs
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
                <TextField
                  label="RC Book URL"
                  placeholder="https://example.com/rc-book.jpg"
                  value={formData.rcBookUrl}
                  onChange={handleChange('rcBookUrl')}
                  error={!!validationErrors.rcBookUrl}
                  helperText={validationErrors.rcBookUrl || 'Registration Certificate'}
                  required
                  fullWidth
                />
                <TextField
                  label="Insurance Document URL"
                  placeholder="https://example.com/insurance.jpg"
                  value={formData.insuranceDocUrl}
                  onChange={handleChange('insuranceDocUrl')}
                  error={!!validationErrors.insuranceDocUrl}
                  helperText={validationErrors.insuranceDocUrl}
                  required
                  fullWidth
                />
                <TextField
                  label="Permit Document URL"
                  placeholder="https://example.com/permit.jpg"
                  value={formData.permitUrl}
                  onChange={handleChange('permitUrl')}
                  error={!!validationErrors.permitUrl}
                  helperText={validationErrors.permitUrl || 'Tourist/Commercial permit'}
                  required
                  fullWidth
                />
                <TextField
                  label="Pollution Certificate URL"
                  placeholder="https://example.com/puc.jpg"
                  value={formData.pollutionCertificateUrl}
                  onChange={handleChange('pollutionCertificateUrl')}
                  error={!!validationErrors.pollutionCertificateUrl}
                  helperText={validationErrors.pollutionCertificateUrl}
                  required
                  fullWidth
                />
              </Box>
            </Box>

            {/* Permit Details */}
            <Box>
              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Permit Details *
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
                <TextField
                  label="Permit Valid Until"
                  type="date"
                  value={formData.permitValidUpto}
                  onChange={handleChange('permitValidUpto')}
                  error={!!validationErrors.permitValidUpto}
                  helperText={validationErrors.permitValidUpto}
                  InputLabelProps={{ shrink: true }}
                  required
                  fullWidth
                />
                <TextField
                  select
                  label="Permit Type"
                  value={formData.hasAllIndiaPermit ? 'all-india' : 'state'}
                  onChange={(e) => setFormData(prev => ({ ...prev, hasAllIndiaPermit: e.target.value === 'all-india' }))}
                  fullWidth
                >
                  <MenuItem value="all-india">All India Permit</MenuItem>
                  <MenuItem value="state">State Permit Only</MenuItem>
                </TextField>
              </Box>
            </Box>

            {/* Description */}
            <TextField
              label="Description (Optional)"
              placeholder="Add any additional details about your car..."
              value={formData.description}
              onChange={handleChange('description')}
              multiline
              rows={3}
              fullWidth
            />
          </Box>
        );

      default:
        return null;
    }
  };

  if (submitSuccess) {
    return (
      <Container maxWidth="sm" sx={{ mt: 8 }}>
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <DirectionsCar sx={{ fontSize: 64, color: 'success.main', mb: 2 }} />
          <Typography variant="h5" fontWeight="bold" gutterBottom>
            Car Added Successfully!
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Your car has been listed and is now available for bookings.
          </Typography>
          <CircularProgress size={24} />
          <Typography variant="body2" sx={{ mt: 2 }}>
            Redirecting to dashboard...
          </Typography>
        </Paper>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ mt: 4, mb: 4 }}>
      <Button
        startIcon={<ArrowBack />}
        onClick={() => navigate('/owner/dashboard')}
        sx={{ mb: 2 }}
      >
        Back to Dashboard
      </Button>

      <Paper sx={{ p: 4 }}>
        <Typography variant="h4" fontWeight="bold" gutterBottom>
          Add New Car
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 4 }}>
          List your car on RideFleet and start earning
        </Typography>

        <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
          {steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {(submitError || error) && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={() => setSubmitError(null)}>
            {submitError || error}
          </Alert>
        )}

        <Card variant="outlined" sx={{ mb: 4 }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
              {activeStep === 0 && <DirectionsCar sx={{ mr: 1, color: 'primary.main' }} />}
              {activeStep === 1 && <Description sx={{ mr: 1, color: 'primary.main' }} />}
              {activeStep === 2 && <AttachMoney sx={{ mr: 1, color: 'primary.main' }} />}
              {activeStep === 3 && <PhotoCamera sx={{ mr: 1, color: 'primary.main' }} />}
              <Typography variant="h6" fontWeight="bold">
                {steps[activeStep]}
              </Typography>
            </Box>
            {renderStepContent(activeStep)}
          </CardContent>
        </Card>

        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <Button disabled={activeStep === 0} onClick={handleBack}>
            Back
          </Button>
          <Box>
            {activeStep === steps.length - 1 ? (
              <Button
                variant="contained"
                onClick={handleSubmit}
                disabled={isSaving}
                startIcon={isSaving ? <CircularProgress size={20} /> : <Add />}
              >
                {isSaving ? 'Adding Car...' : 'Add Car'}
              </Button>
            ) : (
              <Button variant="contained" onClick={handleNext} endIcon={<ArrowForward />}>
                Next
              </Button>
            )}
          </Box>
        </Box>
      </Paper>
    </Container>
  );
};

export default AddCar;
