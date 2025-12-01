import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Container,
  Paper,
  Typography,
  Card,
  CardContent,
  List,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Badge,
  Chip,
  TextField,
  InputAdornment,
  CircularProgress,
  Divider,
  IconButton,
  Tabs,
  Tab,
  Button,
  Menu,
  MenuItem,
  Alert,
  Stack,
} from '@mui/material';
import {
  Search as SearchIcon,
  SupportAgent as SupportIcon,
  Person as PersonIcon,
  AccessTime as TimeIcon,
  CheckCircle as ResolvedIcon,
  Cancel as ClosedIcon,
  MoreVert as MoreIcon,
  Refresh as RefreshIcon,
  Send as SendIcon,
  ArrowBack as BackIcon,
} from '@mui/icons-material';
import { chatService, IChat, IMessage } from '../../services/chat.service';
import { socketService } from '../../services/socket.service';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { format, formatDistanceToNow } from 'date-fns';

const AdminSupportChats: React.FC = () => {
  const [chats, setChats] = useState<IChat[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChat, setSelectedChat] = useState<IChat | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [statusMenuAnchor, setStatusMenuAnchor] = useState<null | HTMLElement>(null);
  const [stats, setStats] = useState({ active: 0, resolved: 0, closed: 0 });

  const { user } = useSelector((state: RootState) => state.auth);

  const fetchChats = useCallback(async () => {
    try {
      setLoading(true);
      const status = activeTab === 0 ? undefined : activeTab === 1 ? 'active' : activeTab === 2 ? 'resolved' : 'closed';
      const response = await chatService.getAdminSupportChats(status);
      setChats(response.data || []);
      
      // Calculate stats
      const allChats = await chatService.getAdminSupportChats();
      const allData = allChats.data || [];
      setStats({
        active: allData.filter((c: IChat) => c.status === 'active').length,
        resolved: allData.filter((c: IChat) => c.status === 'resolved').length,
        closed: allData.filter((c: IChat) => c.status === 'closed').length,
      });
    } catch (error) {
      console.error('Error fetching support chats:', error);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchChats();

    // Listen for new support chats
    const handleNewChat = () => {
      fetchChats();
    };

    const handleNewMessage = (data: { chatId: string }) => {
      if (selectedChat && data.chatId === selectedChat._id) {
        loadChatDetails(data.chatId);
      }
      fetchChats();
    };

    socketService.on('chat:new', handleNewChat);
    socketService.on('chat:message', handleNewMessage);

    return () => {
      socketService.off('chat:new', handleNewChat);
      socketService.off('chat:message', handleNewMessage);
    };
  }, [fetchChats, selectedChat]);

  const loadChatDetails = async (chatId: string) => {
    try {
      const chat = await chatService.getChatById(chatId);
      setSelectedChat(chat);
    } catch (error) {
      console.error('Error loading chat:', error);
    }
  };

  const handleChatClick = async (chat: IChat) => {
    await loadChatDetails(chat._id);
    chatService.markAsRead(chat._id);
    fetchChats();
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedChat) return;

    try {
      setSendingMessage(true);
      await chatService.sendMessage(selectedChat._id, {
        content: newMessage.trim(),
        messageType: 'text',
      });
      setNewMessage('');
      await loadChatDetails(selectedChat._id);
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSendingMessage(false);
    }
  };

  const handleStatusChange = async (newStatus: 'active' | 'resolved' | 'closed') => {
    if (!selectedChat) return;

    try {
      await chatService.updateChatStatus(selectedChat._id, newStatus);
      await loadChatDetails(selectedChat._id);
      fetchChats();
      setStatusMenuAnchor(null);
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'primary';
      case 'resolved':
        return 'success';
      case 'closed':
      default:
        return 'default';
    }
  };

  const getStatusIcon = (status: string): React.ReactElement => {
    switch (status) {
      case 'active':
        return <TimeIcon fontSize="small" />;
      case 'resolved':
        return <ResolvedIcon fontSize="small" />;
      case 'closed':
        return <ClosedIcon fontSize="small" />;
      default:
        return <TimeIcon fontSize="small" />;
    }
  };

  const getUserFromChat = (chat: IChat) => {
    // Find the non-admin participant
    return chat.participants.find((p) => p.role !== 'admin');
  };

  const filteredChats = chats.filter((chat) => {
    if (!searchQuery) return true;
    const chatUser = getUserFromChat(chat);
    return (
      chat.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      chatUser?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      chatUser?.email?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4" fontWeight="bold">
            Support Tickets
          </Typography>
          <Typography color="text.secondary">
            Manage customer support conversations
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          onClick={fetchChats}
          disabled={loading}
        >
          Refresh
        </Button>
      </Box>

      {/* Stats Cards */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <Card sx={{ flex: 1 }}>
          <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'primary.main' }}>
              <TimeIcon />
            </Avatar>
            <Box>
              <Typography variant="h4" fontWeight="bold">
                {stats.active}
              </Typography>
              <Typography color="text.secondary">Active Tickets</Typography>
            </Box>
          </CardContent>
        </Card>
        <Card sx={{ flex: 1 }}>
          <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'success.main' }}>
              <ResolvedIcon />
            </Avatar>
            <Box>
              <Typography variant="h4" fontWeight="bold">
                {stats.resolved}
              </Typography>
              <Typography color="text.secondary">Resolved</Typography>
            </Box>
          </CardContent>
        </Card>
        <Card sx={{ flex: 1 }}>
          <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'grey.500' }}>
              <ClosedIcon />
            </Avatar>
            <Box>
              <Typography variant="h4" fontWeight="bold">
                {stats.closed}
              </Typography>
              <Typography color="text.secondary">Closed</Typography>
            </Box>
          </CardContent>
        </Card>
      </Stack>

      {/* Main Content */}
      <Paper elevation={2} sx={{ height: 'calc(100vh - 350px)', minHeight: 500, display: 'flex' }}>
        {/* Chat List */}
        <Box
          sx={{
            width: selectedChat ? 380 : '100%',
            maxWidth: 450,
            display: 'flex',
            flexDirection: 'column',
            borderRight: 1,
            borderColor: 'divider',
          }}
        >
          {/* Search */}
          <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search by subject, user name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon color="action" />
                  </InputAdornment>
                ),
              }}
            />
          </Box>

          {/* Tabs */}
          <Tabs
            value={activeTab}
            onChange={(_, v) => setActiveTab(v)}
            variant="fullWidth"
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label="All" />
            <Tab
              label={
                <Badge badgeContent={stats.active} color="primary" max={99}>
                  Active
                </Badge>
              }
            />
            <Tab label="Resolved" />
            <Tab label="Closed" />
          </Tabs>

          {/* Chat List */}
          <Box sx={{ flex: 1, overflowY: 'auto' }}>
            {loading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : filteredChats.length === 0 ? (
              <Box textAlign="center" p={4}>
                <SupportIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                <Typography color="text.secondary">No support tickets found</Typography>
              </Box>
            ) : (
              <List sx={{ p: 0 }}>
                {filteredChats.map((chat) => {
                  const chatUser = getUserFromChat(chat);
                  const isSelected = selectedChat?._id === chat._id;
                  const unreadCount = chat.unreadCount?.[user?.id || ''] || 0;

                  return (
                    <React.Fragment key={chat._id}>
                      <ListItemButton
                        selected={isSelected}
                        onClick={() => handleChatClick(chat)}
                        sx={{
                          py: 1.5,
                          '&.Mui-selected': {
                            bgcolor: 'primary.light',
                          },
                        }}
                      >
                        <ListItemAvatar>
                          <Badge badgeContent={unreadCount} color="error" overlap="circular">
                            <Avatar src={chatUser?.profileImage}>
                              {chatUser?.name?.[0] || <PersonIcon />}
                            </Avatar>
                          </Badge>
                        </ListItemAvatar>
                        <ListItemText
                          primary={
                            <Box display="flex" justifyContent="space-between" alignItems="center">
                              <Typography
                                variant="subtitle2"
                                fontWeight={unreadCount > 0 ? 'bold' : 'normal'}
                                noWrap
                                sx={{ maxWidth: 180 }}
                              >
                                {chat.subject || 'No Subject'}
                              </Typography>
                              <Chip
                                label={chat.status}
                                size="small"
                                color={getStatusColor(chat.status)}
                                icon={getStatusIcon(chat.status)}
                                sx={{ height: 20, fontSize: '0.65rem' }}
                              />
                            </Box>
                          }
                          secondary={
                            <Box>
                              <Typography variant="body2" color="text.secondary" noWrap>
                                {chatUser?.name} • {chatUser?.email}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {chat.lastMessage?.createdAt
                                  ? formatDistanceToNow(new Date(chat.lastMessage.createdAt), { addSuffix: true })
                                  : 'No messages'}
                              </Typography>
                            </Box>
                          }
                        />
                      </ListItemButton>
                      <Divider />
                    </React.Fragment>
                  );
                })}
              </List>
            )}
          </Box>
        </Box>

        {/* Chat Window */}
        {selectedChat ? (
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            {/* Chat Header */}
            <Box
              sx={{
                p: 2,
                borderBottom: 1,
                borderColor: 'divider',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Box display="flex" alignItems="center" gap={2}>
                <IconButton onClick={() => setSelectedChat(null)} sx={{ display: { sm: 'none' } }}>
                  <BackIcon />
                </IconButton>
                <Avatar src={getUserFromChat(selectedChat)?.profileImage}>
                  {getUserFromChat(selectedChat)?.name?.[0] || <PersonIcon />}
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" fontWeight="bold">
                    {selectedChat.subject}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {getUserFromChat(selectedChat)?.name} • {getUserFromChat(selectedChat)?.email}
                  </Typography>
                </Box>
              </Box>
              <Box display="flex" alignItems="center" gap={1}>
                <Chip
                  label={selectedChat.status}
                  color={getStatusColor(selectedChat.status)}
                  icon={getStatusIcon(selectedChat.status)}
                />
                <IconButton onClick={(e) => setStatusMenuAnchor(e.currentTarget)}>
                  <MoreIcon />
                </IconButton>
                <Menu
                  anchorEl={statusMenuAnchor}
                  open={Boolean(statusMenuAnchor)}
                  onClose={() => setStatusMenuAnchor(null)}
                >
                  <MenuItem onClick={() => handleStatusChange('active')}>
                    <TimeIcon sx={{ mr: 1 }} /> Mark as Active
                  </MenuItem>
                  <MenuItem onClick={() => handleStatusChange('resolved')}>
                    <ResolvedIcon sx={{ mr: 1, color: 'success.main' }} /> Mark as Resolved
                  </MenuItem>
                  <MenuItem onClick={() => handleStatusChange('closed')}>
                    <ClosedIcon sx={{ mr: 1 }} /> Close Ticket
                  </MenuItem>
                </Menu>
              </Box>
            </Box>

            {/* Messages */}
            <Box sx={{ flex: 1, overflowY: 'auto', p: 2, bgcolor: 'grey.50' }}>
              {selectedChat.messages?.map((message: IMessage, index: number) => {
                const isAdmin = message.sender?.role === 'admin' || message.sender?._id === user?.id;
                return (
                  <Box
                    key={message._id || index}
                    sx={{
                      display: 'flex',
                      justifyContent: isAdmin ? 'flex-end' : 'flex-start',
                      mb: 2,
                    }}
                  >
                    <Box
                      sx={{
                        maxWidth: '70%',
                        bgcolor: isAdmin ? 'primary.main' : 'white',
                        color: isAdmin ? 'white' : 'text.primary',
                        p: 1.5,
                        borderRadius: 2,
                        boxShadow: 1,
                      }}
                    >
                      {!isAdmin && (
                        <Typography variant="caption" color={isAdmin ? 'inherit' : 'text.secondary'}>
                          {message.sender?.name || 'User'}
                        </Typography>
                      )}
                      <Typography variant="body2">{message.content}</Typography>
                      <Typography
                        variant="caption"
                        sx={{ display: 'block', textAlign: 'right', mt: 0.5, opacity: 0.7 }}
                      >
                        {format(new Date(message.createdAt), 'MMM d, h:mm a')}
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Box>

            {/* Message Input */}
            {selectedChat.status !== 'closed' ? (
              <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider', display: 'flex', gap: 1 }}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Type your reply..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                  multiline
                  maxRows={3}
                />
                <Button
                  variant="contained"
                  onClick={handleSendMessage}
                  disabled={!newMessage.trim() || sendingMessage}
                  sx={{ minWidth: 100 }}
                >
                  {sendingMessage ? <CircularProgress size={20} /> : <SendIcon />}
                </Button>
              </Box>
            ) : (
              <Alert severity="info" sx={{ m: 2 }}>
                This ticket is closed. Reopen it to continue the conversation.
              </Alert>
            )}
          </Box>
        ) : (
          <Box
            sx={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'grey.50',
            }}
          >
            <Box textAlign="center">
              <SupportIcon sx={{ fontSize: 80, color: 'text.disabled', mb: 2 }} />
              <Typography variant="h6" color="text.secondary">
                Select a ticket to view
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Choose a support ticket from the list to start responding
              </Typography>
            </Box>
          </Box>
        )}
      </Paper>
    </Container>
  );
};

export default AdminSupportChats;
