import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Grid,
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  CircularProgress,
  IconButton,
  Avatar,
  InputAdornment,
  Alert,
} from '@mui/material';
import {
  Close as CloseIcon,
  CloudUpload as UploadIcon,
  DirectionsCar as CarIcon,
} from '@mui/icons-material';
import { driverService, IDriver, CreateDriverData } from '../../services/driver.service';
import carService from '../../services/car.service';
import { uploadSingleImage } from '../../services/upload.service';

interface DriverFormDialogProps {
  open: boolean;
  onClose: () => void;
  driver?: IDriver | null;
  onSuccess: () => void;
}

const vehicleTypes = ['Sedan', 'SUV', 'Hatchback', 'Luxury', 'MUV', 'Tempo Traveller', 'Bus'];
const licenseTypes = ['LMV', 'HMV', 'Transport', 'Commercial'];

const DriverFormDialog: React.FC<DriverFormDialogProps> = ({
  open,
  onClose,
  driver,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [ownerCars, setOwnerCars] = useState<Array<{
    _id: string;
    details: { make: string; model: string; registrationNumber: string };
  }>>([]);

  const [formData, setFormData] = useState<CreateDriverData>({
    personalInfo: {
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      dateOfBirth: '',
      address: '',
      photo: '',
    },
    license: {
      number: '',
      type: 'LMV',
      issuedBy: '',
      validUpto: '',
      documents: [],
    },
    documents: {
      aadharCard: '',
      panCard: '',
      policeClearance: '',
    },
    experience: {
      years: 0,
      vehicleTypes: [],
    },
    assignedCars: [],
  });

  useEffect(() => {
    if (driver) {
      setFormData({
        personalInfo: {
          firstName: driver.personalInfo.firstName,
          lastName: driver.personalInfo.lastName,
          phone: driver.personalInfo.phone,
          email: driver.personalInfo.email || '',
          dateOfBirth: driver.personalInfo.dateOfBirth || '',
          address: driver.personalInfo.address || '',
          photo: driver.personalInfo.photo || '',
        },
        license: {
          number: driver.license.number,
          type: driver.license.type,
          issuedBy: driver.license.issuedBy,
          validUpto: driver.license.validUpto,
          documents: driver.license.documents || [],
        },
        documents: driver.documents || {},
        experience: driver.experience || { years: 0, vehicleTypes: [] },
        assignedCars: driver.assignedCars?.map((c) => c._id) || [],
      });
    } else {
      // Reset form
      setFormData({
        personalInfo: {
          firstName: '',
          lastName: '',
          phone: '',
          email: '',
          dateOfBirth: '',
          address: '',
          photo: '',
        },
        license: {
          number: '',
          type: 'LMV',
          issuedBy: '',
          validUpto: '',
          documents: [],
        },
        documents: {},
        experience: {
          years: 0,
          vehicleTypes: [],
        },
        assignedCars: [],
      });
    }
  }, [driver, open]);

  useEffect(() => {
    // Fetch owner's cars for assignment
    const fetchCars = async () => {
      try {
        const response = await carService.getOwnerCars();
        if (response.data) {
          setOwnerCars(response.data as any);
        }
      } catch (err) {
        console.error('Error fetching cars:', err);
      }
    };
    if (open) {
      fetchCars();
    }
  }, [open]);

  const handleChange = (field: string, value: any) => {
    const fields = field.split('.');
    if (fields.length === 2) {
      setFormData((prev) => ({
        ...prev,
        [fields[0]]: {
          ...(prev as any)[fields[0]],
          [fields[1]]: value,
        },
      }));
    } else {
      setFormData((prev) => ({ ...prev, [field]: value }));
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const response = await uploadSingleImage(file);
      if (response.url) {
        handleChange('personalInfo.photo', response.url);
      }
    } catch (err) {
      setError('Failed to upload photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async () => {
    setError('');

    // Validation
    if (!formData.personalInfo.firstName || !formData.personalInfo.lastName) {
      setError('First name and last name are required');
      return;
    }
    if (!formData.personalInfo.phone || formData.personalInfo.phone.length < 10) {
      setError('Valid phone number is required');
      return;
    }
    if (!formData.license.number) {
      setError('License number is required');
      return;
    }
    if (!formData.license.validUpto) {
      setError('License validity date is required');
      return;
    }

    setLoading(true);
    try {
      if (driver) {
        await driverService.updateDriver(driver._id, formData);
      } else {
        await driverService.createDriver(formData);
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save driver');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">
            {driver ? 'Edit Driver' : 'Add New Driver'}
          </Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Grid container spacing={3}>
            {/* Photo Upload */}
            <Grid size={12}>
              <Box display="flex" alignItems="center" gap={2}>
                <Avatar
                  src={formData.personalInfo.photo}
                  sx={{ width: 80, height: 80 }}
                >
                  {formData.personalInfo.firstName?.[0]}
                </Avatar>
                <Button
                  variant="outlined"
                  component="label"
                  startIcon={uploadingPhoto ? <CircularProgress size={20} /> : <UploadIcon />}
                  disabled={uploadingPhoto}
                >
                  Upload Photo
                  <input
                    type="file"
                    hidden
                    accept="image/*"
                    onChange={handlePhotoUpload}
                  />
                </Button>
              </Box>
            </Grid>

            {/* Personal Information */}
            <Grid size={12}>
              <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                Personal Information
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="First Name"
                value={formData.personalInfo.firstName}
                onChange={(e) => handleChange('personalInfo.firstName', e.target.value)}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Last Name"
                value={formData.personalInfo.lastName}
                onChange={(e) => handleChange('personalInfo.lastName', e.target.value)}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Phone Number"
                value={formData.personalInfo.phone}
                onChange={(e) => handleChange('personalInfo.phone', e.target.value)}
                required
                InputProps={{
                  startAdornment: <InputAdornment position="start">+91</InputAdornment>,
                }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Email (Optional)"
                type="email"
                value={formData.personalInfo.email}
                onChange={(e) => handleChange('personalInfo.email', e.target.value)}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Date of Birth"
                type="date"
                value={formData.personalInfo.dateOfBirth ? formData.personalInfo.dateOfBirth.split('T')[0] : ''}
                onChange={(e) => handleChange('personalInfo.dateOfBirth', e.target.value ? new Date(e.target.value).toISOString() : '')}
                InputLabelProps={{ shrink: true }}
                inputProps={{ max: new Date().toISOString().split('T')[0] }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Address"
                value={formData.personalInfo.address}
                onChange={(e) => handleChange('personalInfo.address', e.target.value)}
                multiline
                rows={2}
              />
            </Grid>

            {/* License Information */}
            <Grid size={12}>
              <Typography variant="subtitle1" fontWeight="bold" gutterBottom sx={{ mt: 2 }}>
                License Information
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="License Number"
                value={formData.license.number}
                onChange={(e) => handleChange('license.number', e.target.value.toUpperCase())}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel>License Type</InputLabel>
                <Select
                  value={formData.license.type}
                  label="License Type"
                  onChange={(e) => handleChange('license.type', e.target.value)}
                >
                  {licenseTypes.map((type) => (
                    <MenuItem key={type} value={type}>
                      {type}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Issued By (RTO)"
                value={formData.license.issuedBy}
                onChange={(e) => handleChange('license.issuedBy', e.target.value)}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                required
                label="Valid Upto"
                type="date"
                value={formData.license.validUpto ? formData.license.validUpto.split('T')[0] : ''}
                onChange={(e) => handleChange('license.validUpto', e.target.value ? new Date(e.target.value).toISOString() : '')}
                InputLabelProps={{ shrink: true }}
                inputProps={{ min: new Date().toISOString().split('T')[0] }}
              />
            </Grid>

            {/* Experience */}
            <Grid size={12}>
              <Typography variant="subtitle1" fontWeight="bold" gutterBottom sx={{ mt: 2 }}>
                Experience
              </Typography>
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                label="Years of Experience"
                type="number"
                value={formData.experience?.years || 0}
                onChange={(e) => handleChange('experience.years', parseInt(e.target.value) || 0)}
                InputProps={{ inputProps: { min: 0, max: 50 } }}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 8 }}>
              <FormControl fullWidth>
                <InputLabel>Vehicle Types Experienced</InputLabel>
                <Select
                  multiple
                  value={formData.experience?.vehicleTypes || []}
                  label="Vehicle Types Experienced"
                  onChange={(e) => handleChange('experience.vehicleTypes', e.target.value)}
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {(selected as string[]).map((value) => (
                        <Chip key={value} label={value} size="small" />
                      ))}
                    </Box>
                  )}
                >
                  {vehicleTypes.map((type) => (
                    <MenuItem key={type} value={type}>
                      {type}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Assign Cars */}
            <Grid size={12}>
              <Typography variant="subtitle1" fontWeight="bold" gutterBottom sx={{ mt: 2 }}>
                Assign Vehicles
              </Typography>
            </Grid>

            <Grid size={12}>
              <FormControl fullWidth>
                <InputLabel>Assigned Cars</InputLabel>
                <Select
                  multiple
                  value={formData.assignedCars || []}
                  label="Assigned Cars"
                  onChange={(e) => handleChange('assignedCars', e.target.value)}
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {(selected as string[]).map((carId) => {
                        const car = ownerCars.find((c) => c._id === carId);
                        return car ? (
                          <Chip
                            key={carId}
                            icon={<CarIcon fontSize="small" />}
                            label={`${car.details.make} ${car.details.model} - ${car.details.registrationNumber}`}
                            size="small"
                          />
                        ) : null;
                      })}
                    </Box>
                  )}
                >
                  {ownerCars.map((car) => (
                    <MenuItem key={car._id} value={car._id}>
                      {car.details.make} {car.details.model} - {car.details.registrationNumber}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
        </Grid>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? <CircularProgress size={24} /> : driver ? 'Update Driver' : 'Add Driver'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DriverFormDialog;
