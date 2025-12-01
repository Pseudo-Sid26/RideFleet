import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  CircularProgress,
  Alert,
  IconButton,
  Divider,
  Chip,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Tooltip,
  Snackbar,
} from '@mui/material';
import {
  ContentCopy as CopyIcon,
  Share as ShareIcon,
  WhatsApp as WhatsAppIcon,
  Person as PersonIcon,
  CheckCircle as CompletedIcon,
  AccessTime as PendingIcon,
  AccountBalanceWallet as WalletIcon,
  CardGiftcard as GiftIcon,
  Link as LinkIcon,
} from '@mui/icons-material';
import { referralService, ReferralData, ReferralStats, WalletData } from '../../services/referral.service';
import { useAppSelector } from '../../hooks';

const ReferralSection: React.FC = () => {
  const { user } = useAppSelector((state) => state.auth);
  const [loading, setLoading] = useState(true);
  const [referralData, setReferralData] = useState<ReferralData | null>(null);
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({ open: false, message: '', severity: 'success' });

  const showSnackbar = (message: string, severity: 'success' | 'error') => {
    setSnackbar({ open: true, message, severity });
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const [codeRes, statsRes, walletRes] = await Promise.all([
        referralService.getReferralCode(),
        referralService.getReferralStats(),
        referralService.getWallet(),
      ]);
      
      if (codeRes.success) setReferralData(codeRes.data);
      if (statsRes.success) setStats(statsRes.data);
      if (walletRes.success) setWallet(walletRes.data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load referral data');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!referralData) return;
    
    try {
      await navigator.clipboard.writeText(referralData.referralCode);
      setCopied(true);
      showSnackbar('Referral code copied!', 'success');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      showSnackbar('Failed to copy', 'error');
    }
  };

  const handleCopyLink = async () => {
    if (!referralData) return;
    
    const success = await referralService.copyReferralLink(referralData.referralCode);
    if (success) {
      showSnackbar('Referral link copied!', 'success');
    } else {
      showSnackbar('Failed to copy link', 'error');
    }
  };

  const handleShareWhatsApp = () => {
    if (!referralData || !user) return;
    referralService.shareViaWhatsApp(referralData.referralCode, user.profile.firstName);
  };

  const handleNativeShare = async () => {
    if (!referralData || !user) return;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join RideFleet',
          text: referralService.getShareMessage(referralData.referralCode, user.profile.firstName),
          url: referralData.referralLink,
        });
      } catch (err) {
        // User cancelled or share failed
      }
    } else {
      handleCopyLink();
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" py={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error}
      </Alert>
    );
  }

  return (
    <Box>
      {/* Referral Code Card */}
      <Paper
        sx={{
          p: 3,
          mb: 3,
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
        }}
      >
        <Box display="flex" alignItems="center" gap={2} mb={2}>
          <GiftIcon fontSize="large" />
          <Box>
            <Typography variant="h6" fontWeight="bold">
              Invite Friends & Earn ₹100
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.9 }}>
              Your friend gets ₹50 too!
            </Typography>
          </Box>
        </Box>

        <Box
          sx={{
            bgcolor: 'rgba(255,255,255,0.2)',
            borderRadius: 2,
            p: 2,
            mb: 2,
          }}
        >
          <Typography variant="body2" sx={{ opacity: 0.8, mb: 1 }}>
            Your Referral Code
          </Typography>
          <Box display="flex" alignItems="center" gap={1}>
            <Typography
              variant="h4"
              fontWeight="bold"
              sx={{ letterSpacing: 4 }}
            >
              {referralData?.referralCode}
            </Typography>
            <Tooltip title={copied ? 'Copied!' : 'Copy Code'}>
              <IconButton
                onClick={handleCopyCode}
                sx={{ color: 'white' }}
                size="small"
              >
                <CopyIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        <Box display="flex" gap={2} flexWrap="wrap">
          <Button
            variant="contained"
            startIcon={<WhatsAppIcon />}
            onClick={handleShareWhatsApp}
            sx={{
              bgcolor: '#25D366',
              '&:hover': { bgcolor: '#128C7E' },
            }}
          >
            Share on WhatsApp
          </Button>
          <Button
            variant="outlined"
            startIcon={<LinkIcon />}
            onClick={handleCopyLink}
            sx={{
              color: 'white',
              borderColor: 'white',
              '&:hover': { borderColor: 'white', bgcolor: 'rgba(255,255,255,0.1)' },
            }}
          >
            Copy Link
          </Button>
          {'share' in navigator && (
            <Button
              variant="outlined"
              startIcon={<ShareIcon />}
              onClick={handleNativeShare}
              sx={{
                color: 'white',
                borderColor: 'white',
                '&:hover': { borderColor: 'white', bgcolor: 'rgba(255,255,255,0.1)' },
              }}
            >
              Share
            </Button>
          )}
        </Box>
      </Paper>

      {/* Stats Cards */}
      <Grid container spacing={2} mb={3}>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Typography variant="h4" color="primary" fontWeight="bold">
                {stats?.stats.totalReferrals || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Total Referrals
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Typography variant="h4" color="success.main" fontWeight="bold">
                {stats?.stats.completed || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Completed
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Typography variant="h4" color="warning.main" fontWeight="bold">
                {stats?.stats.pending || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Pending
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <Card>
            <CardContent sx={{ textAlign: 'center' }}>
              <Typography variant="h4" fontWeight="bold">
                ₹{stats?.stats.totalEarned || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Total Earned
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Wallet Balance */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Box display="flex" alignItems="center" gap={1}>
            <WalletIcon color="primary" />
            <Typography variant="h6">Wallet Balance</Typography>
          </Box>
          <Typography variant="h5" fontWeight="bold" color="primary">
            ₹{wallet?.balance || 0}
          </Typography>
        </Box>

        {wallet && wallet.transactions.length > 0 && (
          <>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Recent Transactions
            </Typography>
            <List dense>
              {wallet.transactions.slice(0, 5).map((transaction, index) => (
                <ListItem key={index} disableGutters>
                  <ListItemAvatar>
                    <Avatar
                      sx={{
                        bgcolor:
                          transaction.type === 'credit'
                            ? 'success.light'
                            : 'error.light',
                        width: 32,
                        height: 32,
                      }}
                    >
                      {transaction.type === 'credit' ? '+' : '-'}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={transaction.description}
                    secondary={new Date(transaction.date).toLocaleDateString()}
                  />
                  <Typography
                    variant="body2"
                    fontWeight="bold"
                    color={transaction.type === 'credit' ? 'success.main' : 'error.main'}
                  >
                    {transaction.type === 'credit' ? '+' : '-'}₹{transaction.amount}
                  </Typography>
                </ListItem>
              ))}
            </List>
          </>
        )}
      </Paper>

      {/* Referral History */}
      {stats && stats.referrals.length > 0 && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Referral History
          </Typography>
          <List>
            {stats.referrals.map((referral) => (
              <ListItem
                key={referral._id}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2,
                  mb: 1,
                }}
              >
                <ListItemAvatar>
                  <Avatar>
                    <PersonIcon />
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={
                    <Box display="flex" alignItems="center" gap={1}>
                      <Typography>
                        {referral.referredUser?.profile?.firstName || 'User'}{' '}
                        {referral.referredUser?.profile?.lastName || ''}
                      </Typography>
                      <Chip
                        icon={
                          referral.status === 'completed' ? (
                            <CompletedIcon fontSize="small" />
                          ) : (
                            <PendingIcon fontSize="small" />
                          )
                        }
                        label={referral.status}
                        size="small"
                        color={referral.status === 'completed' ? 'success' : 'warning'}
                      />
                    </Box>
                  }
                  secondary={`Joined ${new Date(referral.date).toLocaleDateString()}`}
                />
                <Box textAlign="right">
                  <Typography
                    variant="body2"
                    fontWeight="bold"
                    color={referral.credited ? 'success.main' : 'text.secondary'}
                  >
                    {referral.credited ? `+₹${referral.reward}` : 'Pending'}
                  </Typography>
                  {referral.completedAt && (
                    <Typography variant="caption" color="text.secondary">
                      Completed {new Date(referral.completedAt).toLocaleDateString()}
                    </Typography>
                  )}
                </Box>
              </ListItem>
            ))}
          </List>
        </Paper>
      )}

      {/* How it works */}
      <Paper sx={{ p: 3, mt: 3 }}>
        <Typography variant="h6" gutterBottom>
          How it Works
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Box textAlign="center" p={2}>
              <Avatar sx={{ bgcolor: 'primary.light', mx: 'auto', mb: 2, width: 48, height: 48 }}>
                1
              </Avatar>
              <Typography variant="subtitle1" fontWeight="bold">
                Share Your Code
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Share your unique referral code with friends and family
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Box textAlign="center" p={2}>
              <Avatar sx={{ bgcolor: 'secondary.light', mx: 'auto', mb: 2, width: 48, height: 48 }}>
                2
              </Avatar>
              <Typography variant="subtitle1" fontWeight="bold">
                Friend Signs Up
              </Typography>
              <Typography variant="body2" color="text.secondary">
                They sign up using your code and get ₹50 instantly
              </Typography>
            </Box>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Box textAlign="center" p={2}>
              <Avatar sx={{ bgcolor: 'success.light', mx: 'auto', mb: 2, width: 48, height: 48 }}>
                3
              </Avatar>
              <Typography variant="subtitle1" fontWeight="bold">
                You Earn ₹100
              </Typography>
              <Typography variant="body2" color="text.secondary">
                When they complete their first booking, you get ₹100
              </Typography>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ReferralSection;
