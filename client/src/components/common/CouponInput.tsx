import React, { useState, useEffect } from 'react';
import {
  Box,
  TextField,
  Button,
  Typography,
  Chip,
  Alert,
  CircularProgress,
  Collapse,
  IconButton,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Divider,
} from '@mui/material';
import {
  LocalOffer,
  CheckCircle,
  Close,
  ExpandMore,
  ExpandLess,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import couponService, { Coupon, CouponValidation } from '../../services/coupon.service';

interface CouponInputProps {
  bookingAmount: number;
  carType?: string;
  tripType?: string;
  city?: string;
  onCouponApplied: (discount: number, couponCode: string) => void;
  onCouponRemoved: () => void;
  appliedCoupon?: string;
}

const CouponInput: React.FC<CouponInputProps> = ({
  bookingAmount,
  carType,
  tripType,
  city,
  onCouponApplied,
  onCouponRemoved,
  appliedCoupon,
}) => {
  useTranslation(); // Hook present for i18n context
  const [couponCode, setCouponCode] = useState('');
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<CouponValidation | null>(null);
  const [availableCoupons, setAvailableCoupons] = useState<Coupon[]>([]);
  const [showAvailable, setShowAvailable] = useState(false);
  const [loadingCoupons, setLoadingCoupons] = useState(false);

  useEffect(() => {
    if (appliedCoupon) {
      setCouponCode(appliedCoupon);
    }
  }, [appliedCoupon]);

  const fetchAvailableCoupons = async () => {
    if (availableCoupons.length > 0) {
      setShowAvailable(!showAvailable);
      return;
    }

    setLoadingCoupons(true);
    try {
      const coupons = await couponService.getAvailableCoupons();
      setAvailableCoupons(coupons);
      setShowAvailable(true);
    } catch (err) {
      console.error('Failed to fetch coupons:', err);
    } finally {
      setLoadingCoupons(false);
    }
  };

  const handleValidate = async () => {
    if (!couponCode.trim()) {
      setError('Please enter a coupon code');
      return;
    }

    setValidating(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await couponService.validateCoupon(
        couponCode.trim(),
        bookingAmount,
        carType,
        tripType,
        city
      );
      setSuccess(result);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid coupon code');
      setSuccess(null);
    } finally {
      setValidating(false);
    }
  };

  const handleApply = () => {
    if (success) {
      onCouponApplied(success.calculatedDiscount, success.code);
    }
  };

  const handleRemove = () => {
    setCouponCode('');
    setSuccess(null);
    setError(null);
    onCouponRemoved();
  };

  const handleSelectCoupon = (code: string) => {
    setCouponCode(code);
    setShowAvailable(false);
    setError(null);
    setSuccess(null);
  };

  const formatDiscount = (coupon: Coupon) => {
    if (coupon.discountType === 'percentage') {
      return `${coupon.discountValue}% OFF${coupon.maxDiscount ? ` (up to ₹${coupon.maxDiscount})` : ''}`;
    }
    return `₹${coupon.discountValue} OFF`;
  };

  if (appliedCoupon && success) {
    return (
      <Paper sx={{ p: 2, bgcolor: 'success.light', borderRadius: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CheckCircle color="success" />
            <Box>
              <Typography variant="subtitle2" fontWeight="bold">
                {success.code}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {success.description}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="h6" color="success.dark" fontWeight="bold">
              -₹{success.calculatedDiscount}
            </Typography>
            <IconButton size="small" onClick={handleRemove}>
              <Close fontSize="small" />
            </IconButton>
          </Box>
        </Box>
      </Paper>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
        <TextField
          size="small"
          placeholder="Enter coupon code"
          value={couponCode}
          onChange={(e) => {
            setCouponCode(e.target.value.toUpperCase());
            setError(null);
            setSuccess(null);
          }}
          InputProps={{
            startAdornment: <LocalOffer sx={{ mr: 1, color: 'action.active' }} />,
          }}
          sx={{ flex: 1 }}
          disabled={validating}
        />
        <Button
          variant="outlined"
          onClick={handleValidate}
          disabled={validating || !couponCode.trim()}
        >
          {validating ? <CircularProgress size={20} /> : 'Validate'}
        </Button>
      </Box>

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 1 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Success - Show Apply Button */}
      {success && !appliedCoupon && (
        <Alert
          severity="success"
          sx={{ mb: 1 }}
          action={
            <Button color="inherit" size="small" onClick={handleApply}>
              Apply
            </Button>
          }
        >
          <Typography variant="body2">
            <strong>{success.code}</strong> - You save ₹{success.calculatedDiscount}!
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {success.description}
          </Typography>
        </Alert>
      )}

      {/* View Available Coupons */}
      <Box sx={{ mt: 1 }}>
        <Button
          size="small"
          startIcon={loadingCoupons ? <CircularProgress size={16} /> : <LocalOffer />}
          endIcon={showAvailable ? <ExpandLess /> : <ExpandMore />}
          onClick={fetchAvailableCoupons}
          disabled={loadingCoupons}
        >
          View Available Coupons
        </Button>

        <Collapse in={showAvailable}>
          <Paper variant="outlined" sx={{ mt: 1, maxHeight: 250, overflow: 'auto' }}>
            {availableCoupons.length === 0 ? (
              <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  No coupons available
                </Typography>
              </Box>
            ) : (
              <List dense>
                {availableCoupons.map((coupon, index) => (
                  <React.Fragment key={coupon._id}>
                    {index > 0 && <Divider />}
                    <ListItem
                      sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                      onClick={() => handleSelectCoupon(coupon.code)}
                    >
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Chip
                              label={coupon.code}
                              size="small"
                              color="primary"
                              variant="outlined"
                            />
                            <Typography variant="body2" color="success.main" fontWeight="bold">
                              {formatDiscount(coupon)}
                            </Typography>
                          </Box>
                        }
                        secondary={
                          <Box>
                            <Typography variant="caption" display="block">
                              {coupon.description}
                            </Typography>
                            {coupon.minBookingAmount > 0 && (
                              <Typography variant="caption" color="text.secondary">
                                Min. order: ₹{coupon.minBookingAmount}
                              </Typography>
                            )}
                          </Box>
                        }
                      />
                      <ListItemSecondaryAction>
                        <Button
                          size="small"
                          variant="text"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectCoupon(coupon.code);
                          }}
                        >
                          Use
                        </Button>
                      </ListItemSecondaryAction>
                    </ListItem>
                  </React.Fragment>
                ))}
              </List>
            )}
          </Paper>
        </Collapse>
      </Box>
    </Box>
  );
};

export default CouponInput;
