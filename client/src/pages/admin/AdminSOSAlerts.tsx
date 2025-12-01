import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Card,
  CardContent,
  Grid,
  Chip,
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  CircularProgress,
  Alert,
  Badge,
  Tabs,
  Tab,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import SosIcon from '@mui/icons-material/Sos';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import PhoneIcon from '@mui/icons-material/Phone';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { 
  getActiveSOSAlerts, 
  getSOSHistory, 
  resolveSOS, 
  updateSOSStatus,
  SOSAlert 
} from '../../services/sos.service';
import socketService from '../../services/socket.service';

const priorityColors: Record<string, 'error' | 'warning' | 'info' | 'default'> = {
  critical: 'error',
  high: 'warning',
  medium: 'info',
  low: 'default',
};

const statusColors: Record<string, 'error' | 'warning' | 'success' | 'info'> = {
  active: 'error',
  responding: 'warning',
  resolved: 'success',
  'false-alarm': 'info',
};

const typeLabels: Record<string, string> = {
  accident: '🚗 Accident',
  breakdown: '🔧 Breakdown',
  medical: '🏥 Medical',
  harassment: '⚠️ Harassment',
  theft: '🚨 Theft',
  other: '📞 Other',
};

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div role="tabpanel" hidden={value !== index} {...other}>
      {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
    </div>
  );
}

const AdminSOSAlerts: React.FC = () => {
  const [tabValue, setTabValue] = useState(0);
  const [activeAlerts, setActiveAlerts] = useState<SOSAlert[]>([]);
  const [historyAlerts, setHistoryAlerts] = useState<SOSAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(0);
  const [historyLimit] = useState(10);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  
  // Resolve dialog state
  const [resolveDialog, setResolveDialog] = useState<{
    open: boolean;
    alert: SOSAlert | null;
    status: 'resolved' | 'false-alarm';
    notes: string;
  }>({
    open: false,
    alert: null,
    status: 'resolved',
    notes: '',
  });
  const [resolving, setResolving] = useState(false);

  // Fetch active alerts
  const fetchActiveAlerts = useCallback(async () => {
    try {
      const response = await getActiveSOSAlerts();
      setActiveAlerts(response.data);
    } catch (err: any) {
      console.error('Failed to fetch active alerts:', err);
    }
  }, []);

  // Fetch history
  const fetchHistory = useCallback(async () => {
    try {
      const response = await getSOSHistory({
        page: historyPage + 1,
        limit: historyLimit,
        status: statusFilter || undefined,
      });
      setHistoryAlerts(response.data);
      setHistoryTotal(response.total);
    } catch (err: any) {
      console.error('Failed to fetch SOS history:', err);
    }
  }, [historyPage, historyLimit, statusFilter]);

  // Initial load
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchActiveAlerts(), fetchHistory()]);
      setLoading(false);
    };
    loadData();
  }, [fetchActiveAlerts, fetchHistory]);

  // Listen for real-time SOS alerts
  useEffect(() => {
    socketService.joinRoom('admin-room');

    const unsubNewSOS = socketService.on('sos_alert', (data) => {
      // Add new alert to active list
      setActiveAlerts((prev) => {
        const exists = prev.find((a) => a._id === data.sosId);
        if (exists) return prev;
        return [{ ...data, _id: data.sosId, status: 'active' } as any, ...prev];
      });
    });

    return () => {
      socketService.leaveRoom('admin-room');
      unsubNewSOS();
    };
  }, []);

  // Handle status update
  const handleUpdateStatus = async (alertId: string, status: string) => {
    try {
      await updateSOSStatus(alertId, { status: status as any });
      fetchActiveAlerts();
      fetchHistory();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update status');
    }
  };

  // Handle resolve
  const handleResolve = async () => {
    if (!resolveDialog.alert) return;
    
    setResolving(true);
    try {
      await resolveSOS(resolveDialog.alert._id, {
        status: resolveDialog.status,
        resolutionNotes: resolveDialog.notes || undefined,
      });
      setResolveDialog({ open: false, alert: null, status: 'resolved', notes: '' });
      fetchActiveAlerts();
      fetchHistory();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to resolve alert');
    } finally {
      setResolving(false);
    }
  };

  const openResolveDialog = (alert: SOSAlert, status: 'resolved' | 'false-alarm') => {
    setResolveDialog({
      open: true,
      alert,
      status,
      notes: '',
    });
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <SosIcon color="error" sx={{ fontSize: 32, mr: 1 }} />
        <Typography variant="h5" fontWeight={600}>
          Emergency SOS Alerts
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        <IconButton onClick={() => { fetchActiveAlerts(); fetchHistory(); }} title="Refresh">
          <RefreshIcon />
        </IconButton>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card sx={{ bgcolor: 'error.light', color: 'error.contrastText' }}>
            <CardContent>
              <Typography variant="h3" fontWeight={700}>
                {activeAlerts.filter((a) => a.status === 'active').length}
              </Typography>
              <Typography variant="body2">Active Alerts</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card sx={{ bgcolor: 'warning.light', color: 'warning.contrastText' }}>
            <CardContent>
              <Typography variant="h3" fontWeight={700}>
                {activeAlerts.filter((a) => a.status === 'responding').length}
              </Typography>
              <Typography variant="body2">Responding</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card sx={{ bgcolor: 'error.main', color: 'error.contrastText' }}>
            <CardContent>
              <Typography variant="h3" fontWeight={700}>
                {activeAlerts.filter((a) => a.priority === 'critical').length}
              </Typography>
              <Typography variant="body2">Critical Priority</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card>
            <CardContent>
              <Typography variant="h3" fontWeight={700}>
                {historyTotal}
              </Typography>
              <Typography variant="body2" color="text.secondary">Total Alerts (All Time)</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Tabs */}
      <Paper sx={{ width: '100%' }}>
        <Tabs
          value={tabValue}
          onChange={(_, newValue) => setTabValue(newValue)}
          indicatorColor="primary"
          textColor="primary"
        >
          <Tab
            label={
              <Badge badgeContent={activeAlerts.length} color="error">
                <Box sx={{ pr: 2 }}>Active Alerts</Box>
              </Badge>
            }
          />
          <Tab label="Alert History" />
        </Tabs>

        {/* Active Alerts Tab */}
        <TabPanel value={tabValue} index={0}>
          {activeAlerts.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <Typography color="text.secondary">No active SOS alerts</Typography>
            </Box>
          ) : (
            <Grid container spacing={2}>
              {activeAlerts.map((alert) => (
                <Grid size={{ xs: 12, md: 6 }} key={alert._id}>
                  <Card 
                    sx={{ 
                      border: alert.priority === 'critical' ? '2px solid' : '1px solid',
                      borderColor: alert.priority === 'critical' ? 'error.main' : 'divider',
                      animation: alert.status === 'active' ? 'alertPulse 2s infinite' : 'none',
                      '@keyframes alertPulse': {
                        '0%': { boxShadow: '0 0 0 0 rgba(211, 47, 47, 0.4)' },
                        '70%': { boxShadow: '0 0 0 10px rgba(211, 47, 47, 0)' },
                        '100%': { boxShadow: '0 0 0 0 rgba(211, 47, 47, 0)' },
                      },
                    }}
                  >
                    <CardContent>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                        <Box>
                          <Typography variant="h6" fontWeight={600}>
                            {typeLabels[alert.type] || alert.type}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(alert.createdAt).toLocaleString()}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Chip 
                            label={alert.priority.toUpperCase()} 
                            color={priorityColors[alert.priority]} 
                            size="small" 
                          />
                          <Chip 
                            label={alert.status.toUpperCase()} 
                            color={statusColors[alert.status]} 
                            size="small" 
                          />
                        </Box>
                      </Box>

                      {/* Passenger Info */}
                      <Box sx={{ mb: 2, p: 1.5, bgcolor: 'grey.50', borderRadius: 1 }}>
                        <Typography variant="subtitle2" gutterBottom>Passenger</Typography>
                        <Typography variant="body2">
                          {alert.passengerId?.profile?.firstName} {alert.passengerId?.profile?.lastName}
                        </Typography>
                        {alert.passengerId?.phone && (
                          <Button
                            size="small"
                            startIcon={<PhoneIcon />}
                            href={`tel:${alert.passengerId.phone}`}
                            sx={{ mt: 0.5 }}
                          >
                            {alert.passengerId.phone}
                          </Button>
                        )}
                      </Box>

                      {/* Location */}
                      <Box sx={{ mb: 2 }}>
                        <Button
                          variant="outlined"
                          size="small"
                          startIcon={<LocationOnIcon />}
                          href={`https://maps.google.com/?q=${alert.location.lat},${alert.location.lng}`}
                          target="_blank"
                          fullWidth
                        >
                          View Location on Map
                        </Button>
                        {alert.location.address && (
                          <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                            {alert.location.address}
                          </Typography>
                        )}
                      </Box>

                      {alert.description && (
                        <Alert severity="info" sx={{ mb: 2 }}>
                          <Typography variant="body2">{alert.description}</Typography>
                        </Alert>
                      )}

                      {/* Actions */}
                      <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
                        {alert.status === 'active' && (
                          <Button
                            variant="contained"
                            color="warning"
                            size="small"
                            onClick={() => handleUpdateStatus(alert._id, 'responding')}
                          >
                            Mark Responding
                          </Button>
                        )}
                        <Tooltip title="Mark as Resolved">
                          <IconButton 
                            color="success" 
                            onClick={() => openResolveDialog(alert, 'resolved')}
                          >
                            <CheckCircleIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Mark as False Alarm">
                          <IconButton 
                            color="error" 
                            onClick={() => openResolveDialog(alert, 'false-alarm')}
                          >
                            <CancelIcon />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}
        </TabPanel>

        {/* History Tab */}
        <TabPanel value={tabValue} index={1}>
          <Box sx={{ mb: 2 }}>
            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Filter by Status</InputLabel>
              <Select
                value={statusFilter}
                label="Filter by Status"
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setHistoryPage(0);
                }}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="resolved">Resolved</MenuItem>
                <MenuItem value="false-alarm">False Alarm</MenuItem>
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="responding">Responding</MenuItem>
              </Select>
            </FormControl>
          </Box>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Date/Time</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Passenger</TableCell>
                  <TableCell>Priority</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Resolution</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {historyAlerts.map((alert) => (
                  <TableRow key={alert._id} hover>
                    <TableCell>
                      <Typography variant="body2">
                        {new Date(alert.createdAt).toLocaleDateString()}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(alert.createdAt).toLocaleTimeString()}
                      </Typography>
                    </TableCell>
                    <TableCell>{typeLabels[alert.type] || alert.type}</TableCell>
                    <TableCell>
                      {alert.passengerId?.profile?.firstName} {alert.passengerId?.profile?.lastName}
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={alert.priority} 
                        color={priorityColors[alert.priority]} 
                        size="small" 
                      />
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={alert.status} 
                        color={statusColors[alert.status]} 
                        size="small" 
                      />
                    </TableCell>
                    <TableCell>
                      {alert.resolvedAt && (
                        <>
                          <Typography variant="caption" display="block">
                            {new Date(alert.resolvedAt).toLocaleString()}
                          </Typography>
                          {alert.resolutionNotes && (
                            <Typography variant="caption" color="text.secondary">
                              {alert.resolutionNotes.substring(0, 50)}...
                            </Typography>
                          )}
                        </>
                      )}
                    </TableCell>
                    <TableCell>
                      <IconButton
                        size="small"
                        href={`https://maps.google.com/?q=${alert.location.lat},${alert.location.lng}`}
                        target="_blank"
                      >
                        <LocationOnIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={historyTotal}
            page={historyPage}
            onPageChange={(_, page) => setHistoryPage(page)}
            rowsPerPage={historyLimit}
            rowsPerPageOptions={[10]}
          />
        </TabPanel>
      </Paper>

      {/* Resolve Dialog */}
      <Dialog open={resolveDialog.open} onClose={() => setResolveDialog((prev) => ({ ...prev, open: false }))}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {resolveDialog.status === 'resolved' ? (
            <CheckCircleIcon color="success" />
          ) : (
            <WarningAmberIcon color="warning" />
          )}
          {resolveDialog.status === 'resolved' ? 'Resolve Alert' : 'Mark as False Alarm'}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            {resolveDialog.status === 'resolved'
              ? 'Confirm that this emergency has been resolved and the passenger is safe.'
              : 'Mark this alert as a false alarm. The passenger will be notified.'}
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Resolution Notes"
            placeholder="Add any notes about how this was resolved..."
            value={resolveDialog.notes}
            onChange={(e) => setResolveDialog((prev) => ({ ...prev, notes: e.target.value }))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setResolveDialog((prev) => ({ ...prev, open: false }))} disabled={resolving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={resolveDialog.status === 'resolved' ? 'success' : 'warning'}
            onClick={handleResolve}
            disabled={resolving}
          >
            {resolving ? <CircularProgress size={20} /> : 'Confirm'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default AdminSOSAlerts;
