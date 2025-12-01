import React, { useEffect, useState } from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  CircularProgress,
  Alert,
  TextField,
  MenuItem,
  InputAdornment,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Avatar,
} from '@mui/material';
import { Search, Block, CheckCircle } from '@mui/icons-material';
import { RootState } from '../../store';
import { useAppDispatch, useAppSelector } from '../../hooks';
import {
  fetchUsers,
  updateUserStatus,
  clearError,
  clearSuccessMessage,
} from '../../features/admin/adminSlice';

const AdminUsers: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user: currentUser } = useAppSelector((state: RootState) => state.auth);
  const { users, usersPagination, isLoading, isSaving, error, successMessage } = useAppSelector(
    (state: RootState) => state.admin
  );

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusDialog, setStatusDialog] = useState<{ open: boolean; user: any; action: 'activate' | 'deactivate' }>({
    open: false,
    user: null,
    action: 'deactivate',
  });
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      dispatch(
        fetchUsers({
          page: page + 1,
          limit: rowsPerPage,
          search: search || undefined,
          role: roleFilter || undefined,
        })
      );
    }
  }, [currentUser?.role, dispatch, page, rowsPerPage, search, roleFilter]);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => dispatch(clearSuccessMessage()), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage, dispatch]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    dispatch(fetchUsers({ page: 1, limit: rowsPerPage, search, role: roleFilter || undefined }));
  };

  const handleStatusChange = async () => {
    if (!statusDialog.user) return;
    const isActive = statusDialog.action === 'activate';
    await dispatch(updateUserStatus({ id: statusDialog.user._id || statusDialog.user.id, isActive, reason }));
    setStatusDialog({ open: false, user: null, action: 'deactivate' });
    setReason('');
    dispatch(fetchUsers({ page: page + 1, limit: rowsPerPage, search, role: roleFilter || undefined }));
  };

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  if (currentUser?.role !== 'admin') {
    return (
      <Container maxWidth="sm" sx={{ mt: 8 }}>
        <Alert severity="error">You do not have permission to access this page.</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom fontWeight="bold">
        User Management
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        View and manage all platform users
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => dispatch(clearError())}>
          {error}
        </Alert>
      )}
      {successMessage && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => dispatch(clearSuccessMessage())}>
          {successMessage}
        </Alert>
      )}

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box component="form" onSubmit={handleSearch} sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            placeholder="Search by name, email or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            size="small"
            sx={{ minWidth: 250 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            label="Role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            size="small"
            sx={{ minWidth: 120 }}
          >
            <MenuItem value="">All Roles</MenuItem>
            <MenuItem value="passenger">Passenger</MenuItem>
            <MenuItem value="owner">Owner</MenuItem>
            <MenuItem value="admin">Admin</MenuItem>
          </TextField>
          <Button type="submit" variant="contained">
            Search
          </Button>
        </Box>
      </Paper>

      {/* Users Table */}
      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>User</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Phone</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Verified</TableCell>
                <TableCell>Joined</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <CircularProgress size={24} />
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && users.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No users found
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {!isLoading &&
                users.map((user: any) => (
                  <TableRow key={user._id || user.id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Avatar src={user.profile?.avatar} sx={{ width: 32, height: 32 }}>
                          {user.profile?.firstName?.[0] || 'U'}
                        </Avatar>
                        {`${user.profile?.firstName || ''} ${user.profile?.lastName || ''}`}
                      </Box>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.phone || 'N/A'}</TableCell>
                    <TableCell>
                      <Chip
                        label={user.role}
                        color={user.role === 'admin' ? 'error' : user.role === 'owner' ? 'primary' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={user.verification?.email || user.verification?.emailVerified ? 'Verified' : 'Unverified'}
                        color={user.verification?.email || user.verification?.emailVerified ? 'success' : 'warning'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{formatDate(user.createdAt)}</TableCell>
                    <TableCell align="center">
                      <IconButton
                        size="small"
                        color={user.isActive === false ? 'success' : 'error'}
                        onClick={() =>
                          setStatusDialog({
                            open: true,
                            user,
                            action: user.isActive === false ? 'activate' : 'deactivate',
                          })
                        }
                        title={user.isActive === false ? 'Activate User' : 'Deactivate User'}
                      >
                        {user.isActive === false ? <CheckCircle /> : <Block />}
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={usersPagination.total}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 20, 50]}
        />
      </Paper>

      {/* Status Change Dialog */}
      <Dialog open={statusDialog.open} onClose={() => setStatusDialog({ open: false, user: null, action: 'deactivate' })} maxWidth="sm" fullWidth>
        <DialogTitle>
          {statusDialog.action === 'activate' ? 'Activate User' : 'Deactivate User'}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Are you sure you want to {statusDialog.action} user{' '}
            <strong>
              {statusDialog.user?.profile?.firstName} {statusDialog.user?.profile?.lastName}
            </strong>
            ?
          </Typography>
          <TextField
            label="Reason"
            placeholder="Enter reason for this action"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            multiline
            rows={2}
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStatusDialog({ open: false, user: null, action: 'deactivate' })}>Cancel</Button>
          <Button
            variant="contained"
            color={statusDialog.action === 'activate' ? 'success' : 'error'}
            onClick={handleStatusChange}
            disabled={isSaving}
          >
            {isSaving ? 'Processing...' : statusDialog.action === 'activate' ? 'Activate' : 'Deactivate'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminUsers;
