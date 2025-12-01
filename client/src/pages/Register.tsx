import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Typography,
  TextField,
  Button,
  Link,
  Alert,
  Paper,
  InputAdornment,
  IconButton,
  FormControl,
  FormLabel,
  RadioGroup,
  FormControlLabel,
  Radio,
  Checkbox,
} from '@mui/material';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { Visibility, VisibilityOff, CardGiftcard as GiftIcon, CheckCircle } from '@mui/icons-material';
import { register as registerUser, clearError } from '../features/auth/authSlice';
import { RootState } from '../store';
import { RegisterFormData } from '../types';
import { referralService } from '../services/referral.service';

const schema = yup.object().shape({
  firstName: yup.string().required('First name is required'),
  lastName: yup.string().required('Last name is required'),
  email: yup
    .string()
    .email('Invalid email address')
    .required('Email is required'),
  phone: yup
    .string()
    .matches(/^[0-9]{10}$/, 'Phone number must be 10 digits')
    .required('Phone number is required'),
  password: yup
    .string()
    .min(6, 'Password must be at least 6 characters')
    .required('Password is required'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'Passwords must match')
    .required('Please confirm your password'),
  role: yup
    .string()
    .oneOf(['passenger', 'owner'], 'Please select a role')
    .required('Role is required'),
  agreeToTerms: yup
    .boolean()
    .oneOf([true], 'You must accept the terms and conditions')
    .required(),
});

const Register: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const { isLoading, error, isAuthenticated } = useSelector(
    (state: RootState) => state.auth
  );
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [referralCode, setReferralCode] = useState(searchParams.get('ref') || '');
  const [referralValid, setReferralValid] = useState<boolean | null>(null);
  const [referrerName, setReferrerName] = useState('');
  const [validatingReferral, setValidatingReferral] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: yupResolver(schema),
    defaultValues: {
      role: 'passenger',
      agreeToTerms: false,
    },
  });

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    return () => {
      dispatch(clearError());
    };
  }, [dispatch]);

  // Validate referral code from URL
  useEffect(() => {
    const refCode = searchParams.get('ref');
    if (refCode) {
      validateReferralCode(refCode);
    }
  }, [searchParams]);

  const validateReferralCode = async (code: string) => {
    if (!code || code.length < 4) {
      setReferralValid(null);
      return;
    }
    
    setValidatingReferral(true);
    try {
      const response = await referralService.validateCode(code);
      if (response.valid && response.data) {
        setReferralValid(true);
        setReferrerName(response.data.referrerName);
      } else {
        setReferralValid(false);
        setReferrerName('');
      }
    } catch {
      setReferralValid(false);
    } finally {
      setValidatingReferral(false);
    }
  };

  const onSubmit = async (data: RegisterFormData) => {
    const { confirmPassword, agreeToTerms, ...registerData } = data;
    // Include referral code if valid
    const payload = {
      ...registerData,
      referralCode: referralValid ? referralCode : undefined,
    };
    dispatch(registerUser(payload) as any);
  };

  return (
    <Container component="main" maxWidth="md">
      <Box
        sx={{
          marginTop: 4,
          marginBottom: 4,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <Paper elevation={3} sx={{ p: 4, width: '100%' }}>
          <Typography component="h1" variant="h4" align="center" gutterBottom>
            Create Account
          </Typography>
          <Typography variant="body2" align="center" color="text.secondary" sx={{ mb: 3 }}>
            Join RideFleet today
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 2 }}>
              <TextField
                required
                fullWidth
                label="First Name"
                autoComplete="given-name"
                autoFocus
                {...register('firstName')}
                error={!!errors.firstName}
                helperText={errors.firstName?.message}
              />
              <TextField
                required
                fullWidth
                label="Last Name"
                autoComplete="family-name"
                {...register('lastName')}
                error={!!errors.lastName}
                helperText={errors.lastName?.message}
              />
              <Box sx={{ gridColumn: { sm: 'span 2' } }}>
                <TextField
                  required
                  fullWidth
                  label="Email Address"
                  autoComplete="email"
                  {...register('email')}
                  error={!!errors.email}
                  helperText={errors.email?.message}
                />
              </Box>
              <Box sx={{ gridColumn: { sm: 'span 2' } }}>
                <TextField
                  required
                  fullWidth
                  label="Phone Number"
                  autoComplete="tel"
                  placeholder="10-digit mobile number"
                  {...register('phone')}
                  error={!!errors.phone}
                  helperText={errors.phone?.message}
                />
              </Box>
              <TextField
                required
                fullWidth
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('password')}
                error={!!errors.password}
                helperText={errors.password?.message}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(!showPassword)}
                        edge="end"
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
              <TextField
                required
                fullWidth
                label="Confirm Password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('confirmPassword')}
                error={!!errors.confirmPassword}
                helperText={errors.confirmPassword?.message}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        edge="end"
                      >
                        {showConfirmPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
              <Box sx={{ gridColumn: { sm: 'span 2' } }}>
                <FormControl component="fieldset" error={!!errors.role}>
                  <FormLabel component="legend">I am a:</FormLabel>
                  <Controller
                    name="role"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup row {...field}>
                        <FormControlLabel
                          value="passenger"
                          control={<Radio />}
                          label="Passenger (Looking to book a car)"
                        />
                        <FormControlLabel
                          value="owner"
                          control={<Radio />}
                          label="Car Owner (Want to list my car)"
                        />
                      </RadioGroup>
                    )}
                  />
                  {errors.role && (
                    <Typography variant="caption" color="error">
                      {errors.role.message}
                    </Typography>
                  )}
                </FormControl>
              </Box>
              <Box sx={{ gridColumn: { sm: 'span 2' } }}>
                <Controller
                  name="agreeToTerms"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Checkbox {...field} color="primary" />}
                      label={
                        <Typography variant="body2">
                          I agree to the{' '}
                          <Link href="/terms" target="_blank">
                            Terms and Conditions
                          </Link>{' '}
                          and{' '}
                          <Link href="/privacy" target="_blank">
                            Privacy Policy
                          </Link>
                        </Typography>
                      }
                    />
                  )}
                />
                {errors.agreeToTerms && (
                  <Typography variant="caption" color="error" display="block">
                    {errors.agreeToTerms.message}
                  </Typography>
                )}
              </Box>

              {/* Referral Code Field */}
              <Box sx={{ gridColumn: { sm: 'span 2' } }}>
                <TextField
                  fullWidth
                  label="Referral Code (Optional)"
                  placeholder="Enter referral code to get ₹50 bonus"
                  value={referralCode}
                  onChange={(e) => {
                    setReferralCode(e.target.value.toUpperCase());
                    if (e.target.value.length >= 4) {
                      validateReferralCode(e.target.value);
                    } else {
                      setReferralValid(null);
                    }
                  }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <GiftIcon color={referralValid ? 'success' : 'action'} />
                      </InputAdornment>
                    ),
                    endAdornment: referralValid !== null && (
                      <InputAdornment position="end">
                        {validatingReferral ? (
                          <Typography variant="caption">Checking...</Typography>
                        ) : referralValid ? (
                          <CheckCircle color="success" />
                        ) : (
                          <Typography variant="caption" color="error">Invalid</Typography>
                        )}
                      </InputAdornment>
                    ),
                  }}
                  helperText={
                    referralValid && referrerName
                      ? `Referred by ${referrerName} - You'll get ₹50 bonus!`
                      : 'Enter a friend\'s referral code to get ₹50 wallet bonus'
                  }
                  color={referralValid === true ? 'success' : referralValid === false ? 'error' : undefined}
                />
              </Box>
            </Box>

            <Button
              type="submit"
              fullWidth
              variant="contained"
              sx={{ mt: 3, mb: 2, py: 1.5 }}
              disabled={isLoading}
            >
              {isLoading ? 'Creating Account...' : 'Sign Up'}
            </Button>

            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Already have an account?{' '}
                <Link component={RouterLink} to="/login" variant="body2">
                  Sign In
                </Link>
              </Typography>
            </Box>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default Register;
