import React, { useEffect, useState } from 'react';
import {
  Container,
  Typography,
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Alert,
  CircularProgress,
  Tabs,
  Tab,
  Tooltip,
  Switch,
  FormControlLabel,
} from '@mui/material';
import {
  Add,
  Edit,
  Delete,
  LocalOffer,
  ContentCopy,
} from '@mui/icons-material';
import { useAppSelector } from '../../hooks';
import { RootState } from '../../store';
import couponService, { Coupon, CreateCouponData } from '../../services/coupon.service';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index } = props;
  return (
    <div role="tabpanel" hidden={value !== index}>
      {value === index && <Box sx={{ pt: 2 }}>{children}</Box>}
    </div>
  );
}

const initialFormData: CreateCouponData = {
  code: '',
  description: '',
  discountType: 'percentage',
  discountValue: 10,
  minBookingAmount: 0,
  maxDiscount: undefined,
  usageLimit: 100,
  usagePerUser: 1,
  validFrom: new Date().toISOString().split('T')[0],
  validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
};

const AdminCoupons: React.FC = () => {
  const { user } = useAppSelector((state: RootState) => state.auth);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tabValue, setTabValue] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [formData, setFormData] = useState<CreateCouponData>(initialFormData);
  const [submitting, setSubmitting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [couponToDelete, setCouponToDelete] = useState<Coupon | null>(null);

  useEffect(() => {
    fetchCoupons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabValue]);

  const fetchCoupons = async () => {
    setLoading(true);
    setError(null);
    try {
      const status = tabValue === 0 ? 'active' : tabValue === 1 ? 'expired' : 'inactive';
      const result = await couponService.getAllCoupons(status);
      setCoupons(result.coupons);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch coupons');
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleOpenDialog = (coupon?: Coupon) => {
    if (coupon) {
      setEditingCoupon(coupon);
      setFormData({
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minBookingAmount: coupon.minBookingAmount,
        maxDiscount: coupon.maxDiscount,
        usageLimit: coupon.usageLimit,
        usagePerUser: coupon.usagePerUser,
        validFrom: new Date(coupon.validFrom).toISOString().split('T')[0],
        validUntil: new Date(coupon.validUntil).toISOString().split('T')[0],
        applicableTo: coupon.applicableTo,
      });
    } else {
      setEditingCoupon(null);
      setFormData(initialFormData);
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingCoupon(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      if (editingCoupon) {
        await couponService.updateCoupon(editingCoupon._id, formData);
      } else {
        await couponService.createCoupon(formData);
      }
      handleCloseDialog();
      fetchCoupons();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save coupon');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (coupon: Coupon) => {
    try {
      await couponService.toggleCouponStatus(coupon._id);
      fetchCoupons();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!couponToDelete) return;
    try {
      await couponService.deleteCoupon(couponToDelete._id);
      setDeleteDialogOpen(false);
      setCouponToDelete(null);
      fetchCoupons();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete coupon');
    }
  };

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  if (user?.role !== 'admin') {
    return (
      <Container maxWidth="sm" sx={{ mt: 8 }}>
        <Alert severity="error">You do not have permission to access this page.</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" gutterBottom>
            Coupon Management
          </Typography>
          <Typography color="text.secondary">
            Create and manage promotional coupons
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => handleOpenDialog()}
        >
          Create Coupon
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper sx={{ mb: 2 }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label="Active" />
          <Tab label="Expired" />
          <Tab label="Inactive" />
        </Tabs>
      </Paper>

      <TabPanel value={tabValue} index={0}>
        <CouponTable
          coupons={coupons}
          loading={loading}
          onEdit={handleOpenDialog}
          onDelete={(coupon) => {
            setCouponToDelete(coupon);
            setDeleteDialogOpen(true);
          }}
          onToggle={handleToggleStatus}
          copyToClipboard={copyToClipboard}
          formatDate={formatDate}
        />
      </TabPanel>
      <TabPanel value={tabValue} index={1}>
        <CouponTable
          coupons={coupons}
          loading={loading}
          onEdit={handleOpenDialog}
          onDelete={(coupon) => {
            setCouponToDelete(coupon);
            setDeleteDialogOpen(true);
          }}
          onToggle={handleToggleStatus}
          copyToClipboard={copyToClipboard}
          formatDate={formatDate}
        />
      </TabPanel>
      <TabPanel value={tabValue} index={2}>
        <CouponTable
          coupons={coupons}
          loading={loading}
          onEdit={handleOpenDialog}
          onDelete={(coupon) => {
            setCouponToDelete(coupon);
            setDeleteDialogOpen(true);
          }}
          onToggle={handleToggleStatus}
          copyToClipboard={copyToClipboard}
          formatDate={formatDate}
        />
      </TabPanel>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingCoupon ? 'Edit Coupon' : 'Create New Coupon'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Coupon Code"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                disabled={!!editingCoupon}
                placeholder="e.g., SAVE20"
                inputProps={{ maxLength: 20 }}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label="Description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="e.g., Get 20% off on your first booking"
                multiline
                rows={2}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <FormControl fullWidth>
                <InputLabel>Discount Type</InputLabel>
                <Select
                  value={formData.discountType}
                  label="Discount Type"
                  onChange={(e) => setFormData({ ...formData, discountType: e.target.value as 'percentage' | 'fixed' })}
                >
                  <MenuItem value="percentage">Percentage (%)</MenuItem>
                  <MenuItem value="fixed">Fixed Amount (₹)</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                label={formData.discountType === 'percentage' ? 'Discount (%)' : 'Discount (₹)'}
                type="number"
                value={formData.discountValue}
                onChange={(e) => setFormData({ ...formData, discountValue: Number(e.target.value) })}
                inputProps={{ min: 1, max: formData.discountType === 'percentage' ? 100 : undefined }}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                label="Min. Booking Amount (₹)"
                type="number"
                value={formData.minBookingAmount}
                onChange={(e) => setFormData({ ...formData, minBookingAmount: Number(e.target.value) })}
                inputProps={{ min: 0 }}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                label="Max Discount (₹)"
                type="number"
                value={formData.maxDiscount || ''}
                onChange={(e) => setFormData({ ...formData, maxDiscount: e.target.value ? Number(e.target.value) : undefined })}
                inputProps={{ min: 0 }}
                disabled={formData.discountType === 'fixed'}
                helperText={formData.discountType === 'fixed' ? 'Not applicable for fixed discount' : ''}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                label="Usage Limit"
                type="number"
                value={formData.usageLimit}
                onChange={(e) => setFormData({ ...formData, usageLimit: Number(e.target.value) })}
                inputProps={{ min: 1 }}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                label="Usage Per User"
                type="number"
                value={formData.usagePerUser}
                onChange={(e) => setFormData({ ...formData, usagePerUser: Number(e.target.value) })}
                inputProps={{ min: 1 }}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                label="Valid From"
                type="date"
                value={formData.validFrom}
                onChange={(e) => setFormData({ ...formData, validFrom: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                label="Valid Until"
                type="date"
                value={formData.validUntil}
                onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={submitting || !formData.code || !formData.description}
          >
            {submitting ? <CircularProgress size={20} /> : editingCoupon ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Coupon</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete the coupon <strong>{couponToDelete?.code}</strong>?
            This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDeleteConfirm}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

// Coupon Table Component
interface CouponTableProps {
  coupons: Coupon[];
  loading: boolean;
  onEdit: (coupon: Coupon) => void;
  onDelete: (coupon: Coupon) => void;
  onToggle: (coupon: Coupon) => void;
  copyToClipboard: (code: string) => void;
  formatDate: (date: string) => string;
}

const CouponTable: React.FC<CouponTableProps> = ({
  coupons,
  loading,
  onEdit,
  onDelete,
  onToggle,
  copyToClipboard,
  formatDate,
}) => {
  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (coupons.length === 0) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <LocalOffer sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
        <Typography variant="h6" color="text.secondary">
          No coupons found
        </Typography>
      </Paper>
    );
  }

  return (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Code</TableCell>
            <TableCell>Discount</TableCell>
            <TableCell>Usage</TableCell>
            <TableCell>Validity</TableCell>
            <TableCell>Status</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {coupons.map((coupon) => (
            <TableRow key={coupon._id}>
              <TableCell>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Chip
                    label={coupon.code}
                    color="primary"
                    size="small"
                    icon={<LocalOffer />}
                  />
                  <Tooltip title="Copy code">
                    <IconButton size="small" onClick={() => copyToClipboard(coupon.code)}>
                      <ContentCopy fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
                <Typography variant="caption" color="text.secondary" display="block">
                  {coupon.description}
                </Typography>
              </TableCell>
              <TableCell>
                <Typography fontWeight="bold" color="success.main">
                  {coupon.discountType === 'percentage'
                    ? `${coupon.discountValue}%`
                    : `₹${coupon.discountValue}`}
                </Typography>
                {coupon.maxDiscount && (
                  <Typography variant="caption" color="text.secondary" display="block">
                    Max: ₹{coupon.maxDiscount}
                  </Typography>
                )}
                {coupon.minBookingAmount > 0 && (
                  <Typography variant="caption" color="text.secondary" display="block">
                    Min: ₹{coupon.minBookingAmount}
                  </Typography>
                )}
              </TableCell>
              <TableCell>
                <Typography>
                  {coupon.usedCount} / {coupon.usageLimit}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {coupon.usagePerUser}x per user
                </Typography>
              </TableCell>
              <TableCell>
                <Typography variant="body2">
                  {formatDate(coupon.validFrom)}
                </Typography>
                <Typography variant="body2">
                  to {formatDate(coupon.validUntil)}
                </Typography>
              </TableCell>
              <TableCell>
                <FormControlLabel
                  control={
                    <Switch
                      checked={coupon.isActive}
                      onChange={() => onToggle(coupon)}
                      size="small"
                    />
                  }
                  label={coupon.isActive ? 'Active' : 'Inactive'}
                />
              </TableCell>
              <TableCell align="right">
                <IconButton size="small" onClick={() => onEdit(coupon)}>
                  <Edit fontSize="small" />
                </IconButton>
                <IconButton size="small" color="error" onClick={() => onDelete(coupon)}>
                  <Delete fontSize="small" />
                </IconButton>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default AdminCoupons;
