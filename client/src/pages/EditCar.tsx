import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  TextField,
  MenuItem,
  Alert,
  CircularProgress,
  Divider,
  Chip,
  IconButton,
  Tabs,
  Tab,
  FormControlLabel,
  Switch,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { ArrowBack, Save, Delete, Add, CloudUpload, Link as LinkIcon } from '@mui/icons-material';
import { RootState } from '../store';
import { useAppDispatch, useAppSelector } from '../hooks';
import { fetchCarById, updateCar, clearSelectedCar } from '../features/cars/carSlice';
import ImageUpload from '../components/common/ImageUpload';

const carTypes = ['sedan', 'suv', 'muv', 'tempo-traveller', 'luxury', 'hatchback'];
const fuelTypes = ['petrol', 'diesel', 'cng', 'electric', 'hybrid'];
const transmissions = ['manual', 'automatic'];

const EditCar: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { selectedCar, isLoading, isSaving, error } = useAppSelector((state: RootState) => state.cars);
  const { user } = useAppSelector((state: RootState) => state.auth);

  const [formData, setFormData] = useState({
    // Details
    make: '',
    model: '',
    year: new Date().getFullYear(),
    registrationNumber: '',
    color: '',
    fuelType: 'petrol' as 'petrol' | 'diesel' | 'cng' | 'electric',
    transmission: 'manual' as 'manual' | 'automatic',
    // Category
    type: 'sedan' as 'sedan' | 'suv' | 'muv' | 'tempo-traveller' | 'luxury',
    seatingCapacity: 5,
    luggageCapacity: 2,
    // Pricing
    baseRatePerKm: 12,
    driverChargePerDay: 500,
    driverChargePerNight: 600,
    minimumKm: 250,
    minimumDays: 1,
    // Location
    city: '',
    state: '',
    // Features
    ac: true,
    musicSystem: true,
    gps: false,
    wifi: false,
    childSeat: false,
    firstAid: true,
    otherFeatures: [] as string[],
    // Images
    images: [] as string[],
    // Availability
    status: 'available' as 'available' | 'booked' | 'maintenance' | 'inactive' | 'pending-approval',
  });

  const [newFeature, setNewFeature] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [imageInputTab, setImageInputTab] = useState(0);
  const [success, setSuccess] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (id) {
      dispatch(fetchCarById(id));
    }
    return () => {
      dispatch(clearSelectedCar());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (selectedCar) {
      setFormData({
        // Details
        make: selectedCar.details?.make || '',
        model: selectedCar.details?.model || '',
        year: selectedCar.details?.year || new Date().getFullYear(),
        registrationNumber: selectedCar.details?.registrationNumber || '',
        color: selectedCar.details?.color || '',
        fuelType: selectedCar.details?.fuelType || 'petrol',
        transmission: selectedCar.details?.transmission || 'manual',
        // Category
        type: selectedCar.category?.type || 'sedan',
        seatingCapacity: selectedCar.category?.seatingCapacity || 5,
        luggageCapacity: selectedCar.category?.luggageCapacity || 2,
        // Pricing
        baseRatePerKm: selectedCar.pricing?.baseRatePerKm || 12,
        driverChargePerDay: selectedCar.pricing?.driverChargePerDay || 500,
        driverChargePerNight: selectedCar.pricing?.driverChargePerNight || 600,
        minimumKm: selectedCar.pricing?.minimumKm || 250,
        minimumDays: selectedCar.pricing?.minimumDays || 1,
        // Location
        city: selectedCar.location?.city || '',
        state: selectedCar.location?.state || '',
        // Features
        ac: selectedCar.features?.ac ?? true,
        musicSystem: selectedCar.features?.musicSystem ?? true,
        gps: selectedCar.features?.gps ?? false,
        wifi: selectedCar.features?.wifi ?? false,
        childSeat: selectedCar.features?.childSeat ?? false,
        firstAid: selectedCar.features?.firstAid ?? true,
        otherFeatures: selectedCar.features?.other || [],
        // Images
        images: selectedCar.images || [],
        // Availability
        status: selectedCar.availability?.status || 'available',
      });
    }
  }, [selectedCar]);

  // Check ownership
  const isOwner = selectedCar?.ownerId === user?.id;

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleAddFeature = () => {
    if (newFeature.trim() && !formData.otherFeatures.includes(newFeature.trim())) {
      setFormData((prev) => ({
        ...prev,
        otherFeatures: [...prev.otherFeatures, newFeature.trim()],
      }));
      setNewFeature('');
    }
  };

  const handleRemoveFeature = (feature: string) => {
    setFormData((prev) => ({
      ...prev,
      otherFeatures: prev.otherFeatures.filter((f) => f !== feature),
    }));
  };

  const handleAddImageUrl = () => {
    if (newImageUrl.trim() && !formData.images.includes(newImageUrl.trim())) {
      setFormData((prev) => ({
        ...prev,
        images: [...prev.images, newImageUrl.trim()],
      }));
      setNewImageUrl('');
    }
  };

  const handleRemoveImage = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setSuccess('');

    if (!formData.make || !formData.model || !formData.registrationNumber) {
      setLocalError('Please fill in all required fields');
      return;
    }

    if (formData.images.length === 0) {
      setLocalError('At least one image is required');
      return;
    }

    try {
      const payload: any = {
        details: {
          make: formData.make,
          model: formData.model,
          year: formData.year,
          registrationNumber: formData.registrationNumber,
          color: formData.color,
          fuelType: formData.fuelType,
          transmission: formData.transmission,
        },
        category: {
          type: formData.type,
          seatingCapacity: formData.seatingCapacity,
          luggageCapacity: formData.luggageCapacity,
        },
        pricing: {
          baseRatePerKm: formData.baseRatePerKm,
          driverChargePerDay: formData.driverChargePerDay,
          driverChargePerNight: formData.driverChargePerNight,
          minimumKm: formData.minimumKm,
          minimumDays: formData.minimumDays,
        },
        location: {
          city: formData.city,
          state: formData.state,
          // Preserve existing coordinates or use default
          coordinates: selectedCar?.location?.coordinates || {
            type: 'Point',
            coordinates: [0, 0],
          },
        },
        features: {
          ac: formData.ac,
          musicSystem: formData.musicSystem,
          gps: formData.gps,
          wifi: formData.wifi,
          childSeat: formData.childSeat,
          firstAid: formData.firstAid,
          other: formData.otherFeatures,
        },
        images: formData.images,
        availability: {
          status: formData.status,
        },
      };

      await dispatch(updateCar({ carId: id!, payload })).unwrap();
      setSuccess('Car updated successfully!');
      setTimeout(() => navigate('/owner/dashboard'), 1500);
    } catch (err: any) {
      setLocalError(err || 'Failed to update car');
    }
  };

  if (isLoading) {
    return (
      <Container maxWidth="md" sx={{ mt: 4, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (!selectedCar) {
    return (
      <Container maxWidth="md" sx={{ mt: 4 }}>
        <Alert severity="warning">Car not found</Alert>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/owner/dashboard')} sx={{ mt: 2 }}>
          Back to Dashboard
        </Button>
      </Container>
    );
  }

  if (!isOwner && user?.role !== 'admin') {
    return (
      <Container maxWidth="md" sx={{ mt: 4 }}>
        <Alert severity="error">You don't have permission to edit this car</Alert>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/owner/dashboard')} sx={{ mt: 2 }}>
          Back to Dashboard
        </Button>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ mt: 4, mb: 4 }}>
      <Button startIcon={<ArrowBack />} onClick={() => navigate('/owner/dashboard')} sx={{ mb: 2 }}>
        Back to Dashboard
      </Button>

      <Paper sx={{ p: 4 }}>
        <Typography variant="h4" gutterBottom fontWeight="bold">
          Edit Car
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
          Update your car details - {formData.make} {formData.model}
        </Typography>

        {(error || localError) && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error || localError}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 3 }}>
            {success}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit}>
          {/* Basic Details */}
          <Typography variant="h6" gutterBottom>
            Basic Details
          </Typography>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Make *"
                value={formData.make}
                onChange={(e) => handleChange('make', e.target.value)}
                fullWidth
                required
                placeholder="e.g., Toyota, Honda"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Model *"
                value={formData.model}
                onChange={(e) => handleChange('model', e.target.value)}
                fullWidth
                required
                placeholder="e.g., Innova, City"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Year *"
                type="number"
                value={formData.year}
                onChange={(e) => handleChange('year', parseInt(e.target.value))}
                fullWidth
                required
                inputProps={{ min: 2000, max: new Date().getFullYear() + 1 }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Registration Number *"
                value={formData.registrationNumber}
                onChange={(e) => handleChange('registrationNumber', e.target.value.toUpperCase())}
                fullWidth
                required
                placeholder="e.g., MH01AB1234"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Color"
                value={formData.color}
                onChange={(e) => handleChange('color', e.target.value)}
                fullWidth
                placeholder="e.g., White, Black"
              />
            </Grid>
          </Grid>

          <Divider sx={{ my: 3 }} />

          {/* Specifications */}
          <Typography variant="h6" gutterBottom>
            Specifications
          </Typography>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                label="Car Type *"
                value={formData.type}
                onChange={(e) => handleChange('type', e.target.value)}
                fullWidth
                required
              >
                {carTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type.charAt(0).toUpperCase() + type.slice(1).replace('-', ' ')}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                label="Fuel Type *"
                value={formData.fuelType}
                onChange={(e) => handleChange('fuelType', e.target.value)}
                fullWidth
                required
              >
                {fuelTypes.map((fuel) => (
                  <MenuItem key={fuel} value={fuel}>
                    {fuel.charAt(0).toUpperCase() + fuel.slice(1)}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                label="Transmission *"
                value={formData.transmission}
                onChange={(e) => handleChange('transmission', e.target.value)}
                fullWidth
                required
              >
                {transmissions.map((trans) => (
                  <MenuItem key={trans} value={trans}>
                    {trans.charAt(0).toUpperCase() + trans.slice(1)}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Seating Capacity *"
                type="number"
                value={formData.seatingCapacity}
                onChange={(e) => handleChange('seatingCapacity', parseInt(e.target.value))}
                fullWidth
                required
                inputProps={{ min: 2, max: 50 }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Luggage Capacity (bags)"
                type="number"
                value={formData.luggageCapacity}
                onChange={(e) => handleChange('luggageCapacity', parseInt(e.target.value))}
                fullWidth
                inputProps={{ min: 0, max: 20 }}
              />
            </Grid>
          </Grid>

          <Divider sx={{ my: 3 }} />

          {/* Location */}
          <Typography variant="h6" gutterBottom>
            Location
          </Typography>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="City *"
                value={formData.city}
                onChange={(e) => handleChange('city', e.target.value)}
                fullWidth
                required
                placeholder="e.g., Mumbai, Delhi"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="State *"
                value={formData.state}
                onChange={(e) => handleChange('state', e.target.value)}
                fullWidth
                required
                placeholder="e.g., Maharashtra, Delhi"
              />
            </Grid>
          </Grid>

          <Divider sx={{ my: 3 }} />

          {/* Pricing */}
          <Typography variant="h6" gutterBottom>
            Pricing
          </Typography>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Base Rate per Km (₹) *"
                type="number"
                value={formData.baseRatePerKm}
                onChange={(e) => handleChange('baseRatePerKm', parseFloat(e.target.value))}
                fullWidth
                required
                inputProps={{ min: 1 }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Driver Charge/Day (₹) *"
                type="number"
                value={formData.driverChargePerDay}
                onChange={(e) => handleChange('driverChargePerDay', parseFloat(e.target.value))}
                fullWidth
                required
                inputProps={{ min: 0 }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Driver Charge/Night (₹)"
                type="number"
                value={formData.driverChargePerNight}
                onChange={(e) => handleChange('driverChargePerNight', parseFloat(e.target.value))}
                fullWidth
                inputProps={{ min: 0 }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Minimum Km/Day"
                type="number"
                value={formData.minimumKm}
                onChange={(e) => handleChange('minimumKm', parseInt(e.target.value))}
                fullWidth
                inputProps={{ min: 0 }}
                helperText="Minimum km to charge per day"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Minimum Days"
                type="number"
                value={formData.minimumDays}
                onChange={(e) => handleChange('minimumDays', parseInt(e.target.value))}
                fullWidth
                inputProps={{ min: 1 }}
                helperText="Minimum booking duration"
              />
            </Grid>
          </Grid>

          <Divider sx={{ my: 3 }} />

          {/* Features */}
          <Typography variant="h6" gutterBottom>
            Features
          </Typography>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{ xs: 6, sm: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.ac}
                    onChange={(e) => handleChange('ac', e.target.checked)}
                  />
                }
                label="AC"
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.musicSystem}
                    onChange={(e) => handleChange('musicSystem', e.target.checked)}
                  />
                }
                label="Music System"
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.gps}
                    onChange={(e) => handleChange('gps', e.target.checked)}
                  />
                }
                label="GPS"
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.wifi}
                    onChange={(e) => handleChange('wifi', e.target.checked)}
                  />
                }
                label="WiFi"
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.childSeat}
                    onChange={(e) => handleChange('childSeat', e.target.checked)}
                  />
                }
                label="Child Seat"
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.firstAid}
                    onChange={(e) => handleChange('firstAid', e.target.checked)}
                  />
                }
                label="First Aid Kit"
              />
            </Grid>
          </Grid>
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle2" gutterBottom>
              Other Features
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
              <TextField
                size="small"
                placeholder="Add a feature"
                value={newFeature}
                onChange={(e) => setNewFeature(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddFeature())}
              />
              <Button variant="outlined" onClick={handleAddFeature} startIcon={<Add />}>
                Add
              </Button>
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {formData.otherFeatures.map((feature) => (
                <Chip
                  key={feature}
                  label={feature}
                  onDelete={() => handleRemoveFeature(feature)}
                />
              ))}
            </Box>
          </Box>

          <Divider sx={{ my: 3 }} />

          {/* Availability */}
          <Typography variant="h6" gutterBottom>
            Availability
          </Typography>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Status *"
                value={formData.status}
                onChange={(e) => handleChange('status', e.target.value)}
                fullWidth
                required
              >
                <MenuItem value="available">Available</MenuItem>
                <MenuItem value="maintenance">Under Maintenance</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
              </TextField>
            </Grid>
          </Grid>

          <Divider sx={{ my: 3 }} />

          {/* Images */}
          <Typography variant="h6" gutterBottom>
            Car Images
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Upload images of your car or add URLs. At least one image is required.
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
              onChange={(images) => handleChange('images', images)}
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
                  size="small"
                />
                <Button variant="outlined" onClick={handleAddImageUrl} startIcon={<Add />}>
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
                        (e.target as HTMLImageElement).src =
                          'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=150&h=100&fit=crop';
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
                      onClick={() => handleRemoveImage(index)}
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </Box>
                ))}
              </Box>
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end', mt: 4 }}>
            <Button variant="outlined" onClick={() => navigate('/owner/dashboard')}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              startIcon={<Save />}
              disabled={isSaving}
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </Box>
        </Box>
      </Paper>
    </Container>
  );
};

export default EditCar;
