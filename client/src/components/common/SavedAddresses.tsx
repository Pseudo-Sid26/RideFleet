import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Alert,
  Chip,
  FormControlLabel,
  Switch,
} from '@mui/material';
import {
  Home,
  Work,
  LocationOn,
  Add,
  Edit,
  Delete,
  Star,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import userService, { SavedAddress, AddAddressPayload } from '../../services/user.service';

interface SavedAddressesProps {
  onSelectAddress?: (address: SavedAddress) => void;
  selectionMode?: boolean;
}

const SavedAddresses: React.FC<SavedAddressesProps> = ({
  onSelectAddress,
  selectionMode = false,
}) => {
  useTranslation(); // i18n context
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [addressToDelete, setAddressToDelete] = useState<SavedAddress | null>(null);

  const [formData, setFormData] = useState<AddAddressPayload>({
    label: 'home',
    address: '',
    city: '',
    state: '',
    pincode: '',
    isDefault: false,
  });

  useEffect(() => {
    fetchAddresses();
  }, []);

  const fetchAddresses = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await userService.getSavedAddresses();
      setAddresses(response.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch addresses');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (address?: SavedAddress) => {
    if (address) {
      setEditingAddress(address);
      setFormData({
        label: address.label,
        address: address.address,
        city: address.city,
        state: address.state,
        pincode: address.pincode || '',
        isDefault: address.isDefault || false,
      });
    } else {
      setEditingAddress(null);
      setFormData({
        label: 'home',
        address: '',
        city: '',
        state: '',
        pincode: '',
        isDefault: false,
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingAddress(null);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      if (editingAddress) {
        await userService.updateSavedAddress(editingAddress._id, formData);
      } else {
        await userService.addSavedAddress(formData);
      }
      handleCloseDialog();
      fetchAddresses();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save address');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!addressToDelete) return;
    try {
      await userService.deleteSavedAddress(addressToDelete._id);
      setDeleteDialogOpen(false);
      setAddressToDelete(null);
      fetchAddresses();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete address');
    }
  };

  const getAddressIcon = (label: string) => {
    switch (label) {
      case 'home':
        return <Home color="primary" />;
      case 'work':
        return <Work color="secondary" />;
      default:
        return <LocationOn color="action" />;
    }
  };

  const handleSelectAddress = (address: SavedAddress) => {
    if (onSelectAddress) {
      onSelectAddress(address);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
        <CircularProgress size={24} />
      </Box>
    );
  }

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="subtitle1" fontWeight="bold">
          Saved Addresses
        </Typography>
        {addresses.length < 5 && (
          <Button
            size="small"
            startIcon={<Add />}
            onClick={() => handleOpenDialog()}
          >
            Add Address
          </Button>
        )}
      </Box>

      {addresses.length === 0 ? (
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <LocationOn sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
          <Typography color="text.secondary">
            No saved addresses yet
          </Typography>
          <Button
            variant="outlined"
            startIcon={<Add />}
            onClick={() => handleOpenDialog()}
            sx={{ mt: 2 }}
          >
            Add Your First Address
          </Button>
        </Paper>
      ) : (
        <List>
          {addresses.map((address) => (
            <Paper key={address._id} sx={{ mb: 1 }}>
              <ListItem
                sx={{
                  cursor: selectionMode ? 'pointer' : 'default',
                  '&:hover': selectionMode ? { bgcolor: 'action.hover' } : {},
                }}
                onClick={() => selectionMode && handleSelectAddress(address)}
              >
                <ListItemIcon>{getAddressIcon(address.label)}</ListItemIcon>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="subtitle2" sx={{ textTransform: 'capitalize' }}>
                        {address.label}
                      </Typography>
                      {address.isDefault && (
                        <Chip
                          icon={<Star sx={{ fontSize: 14 }} />}
                          label="Default"
                          size="small"
                          color="primary"
                          variant="outlined"
                        />
                      )}
                    </Box>
                  }
                  secondary={
                    <>
                      <Typography variant="body2" component="span">
                        {address.address}
                      </Typography>
                      <br />
                      <Typography variant="caption" color="text.secondary">
                        {address.city}, {address.state} {address.pincode}
                      </Typography>
                    </>
                  }
                />
                {!selectionMode && (
                  <ListItemSecondaryAction>
                    <IconButton size="small" onClick={() => handleOpenDialog(address)}>
                      <Edit fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => {
                        setAddressToDelete(address);
                        setDeleteDialogOpen(true);
                      }}
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </ListItemSecondaryAction>
                )}
              </ListItem>
            </Paper>
          ))}
        </List>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingAddress ? 'Edit Address' : 'Add New Address'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <FormControl fullWidth>
              <InputLabel>Label</InputLabel>
              <Select
                value={formData.label}
                label="Label"
                onChange={(e) => setFormData({ ...formData, label: e.target.value as 'home' | 'work' | 'other' })}
              >
                <MenuItem value="home">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Home fontSize="small" /> Home
                  </Box>
                </MenuItem>
                <MenuItem value="work">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Work fontSize="small" /> Work
                  </Box>
                </MenuItem>
                <MenuItem value="other">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <LocationOn fontSize="small" /> Other
                  </Box>
                </MenuItem>
              </Select>
            </FormControl>

            <TextField
              fullWidth
              label="Address"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              multiline
              rows={2}
              placeholder="Enter full address"
            />

            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                fullWidth
                label="City"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              />
              <TextField
                fullWidth
                label="State"
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
              />
            </Box>

            <TextField
              fullWidth
              label="Pincode"
              value={formData.pincode}
              onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
            />

            <FormControlLabel
              control={
                <Switch
                  checked={formData.isDefault}
                  onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                />
              }
              label="Set as default address"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={submitting || !formData.address || !formData.city || !formData.state}
          >
            {submitting ? <CircularProgress size={20} /> : editingAddress ? 'Update' : 'Add'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Address</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete this {addressToDelete?.label} address?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDelete}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SavedAddresses;
