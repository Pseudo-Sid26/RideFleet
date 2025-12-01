import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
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
  Fab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Search as SearchIcon,
  Chat as ChatIcon,
  SupportAgent as SupportIcon,
  DirectionsCar as CarIcon,
  Add as AddIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import { chatService, IChat } from '../../services/chat.service';
import ChatWindow from './ChatWindow';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { socketService } from '../../services/socket.service';

interface ChatListProps {
  onChatSelect?: (chatId: string) => void;
  showChatWindow?: boolean;
  filterType?: 'all' | 'support' | 'booking';
}

const ChatList: React.FC<ChatListProps> = ({
  onChatSelect,
  showChatWindow = true,
  filterType = 'all',
}) => {
  const [chats, setChats] = useState<IChat[]>([]);
  const [filteredChats, setFilteredChats] = useState<IChat[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [newChatDialogOpen, setNewChatDialogOpen] = useState(false);
  const [newChatSubject, setNewChatSubject] = useState('');
  const [newChatMessage, setNewChatMessage] = useState('');
  const [creatingChat, setCreatingChat] = useState(false);

  const { user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    fetchChats();

    // Subscribe to new messages
    const handleNewMessage = (data: { chatId: string }) => {
      fetchChats(); // Refresh list to update unread counts
    };

    const handleNewChat = () => {
      fetchChats();
    };

    socketService.on('chat:message', handleNewMessage);
    socketService.on('chat:new', handleNewChat);

    return () => {
      socketService.off('chat:message', handleNewMessage);
      socketService.off('chat:new', handleNewChat);
    };
  }, []);

  useEffect(() => {
    filterChats();
  }, [chats, searchQuery, activeTab, filterType]);

  const fetchChats = async () => {
    try {
      setLoading(true);
      const type = filterType !== 'all' ? filterType : undefined;
      const chatData = await chatService.getMyChats(type);
      setChats(chatData);
    } catch (error) {
      console.error('Error fetching chats:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterChats = () => {
    let filtered = [...chats];

    // Filter by tab (status)
    if (activeTab === 1) {
      filtered = filtered.filter((c) => c.status === 'active');
    } else if (activeTab === 2) {
      filtered = filtered.filter((c) => c.status === 'resolved' || c.status === 'closed');
    }

    // Filter by search
    if (searchQuery) {
      filtered = filtered.filter((c) => {
        const currentUserId = user?.id;
        const otherParticipant = c.participants.find((p) => p._id !== currentUserId);
        return (
          otherParticipant?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.lastMessage?.content.toLowerCase().includes(searchQuery.toLowerCase())
        );
      });
    }

    setFilteredChats(filtered);
  };

  const handleChatClick = (chatId: string) => {
    setSelectedChatId(chatId);
    if (onChatSelect) {
      onChatSelect(chatId);
    }
    // Mark as read
    chatService.markAsRead(chatId);
    fetchChats(); // Refresh to update unread count
  };

  const handleCreateSupportChat = async () => {
    if (!newChatSubject.trim() || !newChatMessage.trim()) return;

    try {
      setCreatingChat(true);
      const newChat = await chatService.createSupportChat({
        subject: newChatSubject,
        initialMessage: newChatMessage,
      });
      setNewChatDialogOpen(false);
      setNewChatSubject('');
      setNewChatMessage('');
      fetchChats();
      setSelectedChatId(newChat._id);
    } catch (error) {
      console.error('Error creating support chat:', error);
    } finally {
      setCreatingChat(false);
    }
  };

  const getOtherParticipant = (chat: IChat) => {
    const currentUserId = user?.id;
    return chat.participants.find((p) => p._id !== currentUserId);
  };

  const formatTime = (dateString?: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const getChatIcon = (chatType: string) => {
    switch (chatType) {
      case 'support':
        return <SupportIcon />;
      case 'booking':
        return <CarIcon />;
      default:
        return <ChatIcon />;
    }
  };

  return (
    <Box display="flex" height="100%" minHeight={500}>
      {/* Chat List */}
      <Paper
        sx={{
          width: showChatWindow && selectedChatId ? 350 : '100%',
          maxWidth: 400,
          display: 'flex',
          flexDirection: 'column',
          borderRight: 1,
          borderColor: 'divider',
        }}
      >
        {/* Header */}
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Typography variant="h6" gutterBottom>
            Messages
          </Typography>
          <TextField
            fullWidth
            size="small"
            placeholder="Search conversations..."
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
          <Tab label="Active" />
          <Tab label="Resolved" />
        </Tabs>

        {/* Chat List */}
        <Box sx={{ flex: 1, overflowY: 'auto' }}>
          {loading ? (
            <Box display="flex" justifyContent="center" p={4}>
              <CircularProgress />
            </Box>
          ) : filteredChats.length === 0 ? (
            <Box textAlign="center" p={4}>
              <ChatIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
              <Typography color="text.secondary">No conversations yet</Typography>
            </Box>
          ) : (
            <List sx={{ p: 0 }}>
              {filteredChats.map((chat) => {
                const otherParticipant = getOtherParticipant(chat);
                const isSelected = selectedChatId === chat._id;

                return (
                  <React.Fragment key={chat._id}>
                    <ListItemButton
                      selected={isSelected}
                      onClick={() => handleChatClick(chat._id)}
                      sx={{
                        py: 1.5,
                        '&.Mui-selected': {
                          bgcolor: 'primary.light',
                          '&:hover': {
                            bgcolor: 'primary.light',
                          },
                        },
                      }}
                    >
                      <ListItemAvatar>
                        <Badge
                          badgeContent={chat.myUnreadCount || 0}
                          color="error"
                          overlap="circular"
                        >
                          <Avatar src={otherParticipant?.profileImage}>
                            {chat.chatType === 'support'
                              ? getChatIcon('support')
                              : otherParticipant?.name?.[0]}
                          </Avatar>
                        </Badge>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography
                              variant="subtitle2"
                              fontWeight={chat.myUnreadCount ? 'bold' : 'normal'}
                              noWrap
                              sx={{ maxWidth: 150 }}
                            >
                              {chat.chatType === 'support'
                                ? chat.subject
                                : otherParticipant?.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatTime(chat.lastMessage?.createdAt)}
                            </Typography>
                          </Box>
                        }
                        secondary={
                          <Box display="flex" justifyContent="space-between" alignItems="center">
                            <Typography
                              variant="body2"
                              color="text.secondary"
                              noWrap
                              sx={{ maxWidth: 180 }}
                            >
                              {chat.lastMessage?.content || 'No messages yet'}
                            </Typography>
                            <Chip
                              label={chat.chatType}
                              size="small"
                              variant="outlined"
                              sx={{ ml: 1, height: 20, fontSize: '0.65rem' }}
                            />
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

        {/* New Chat FAB */}
        {filterType !== 'booking' && (
          <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
            <Button
              fullWidth
              variant="contained"
              startIcon={<SupportIcon />}
              onClick={() => setNewChatDialogOpen(true)}
            >
              Contact Support
            </Button>
          </Box>
        )}
      </Paper>

      {/* Chat Window */}
      {showChatWindow && selectedChatId && (
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <ChatWindow
            chatId={selectedChatId}
            onClose={() => setSelectedChatId(null)}
            embedded
          />
        </Box>
      )}

      {/* Empty State when no chat selected */}
      {showChatWindow && !selectedChatId && (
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
            <ChatIcon sx={{ fontSize: 80, color: 'text.disabled', mb: 2 }} />
            <Typography variant="h6" color="text.secondary">
              Select a conversation
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Choose from your existing conversations or start a new one
            </Typography>
          </Box>
        </Box>
      )}

      {/* New Support Chat Dialog */}
      <Dialog
        open={newChatDialogOpen}
        onClose={() => setNewChatDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            Contact Support
            <IconButton onClick={() => setNewChatDialogOpen(false)} size="small">
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Describe your issue and our support team will get back to you as soon as possible.
          </Typography>
          <TextField
            fullWidth
            label="Subject"
            value={newChatSubject}
            onChange={(e) => setNewChatSubject(e.target.value)}
            sx={{ mb: 2 }}
            placeholder="e.g., Booking issue, Payment problem, etc."
          />
          <TextField
            fullWidth
            label="Message"
            value={newChatMessage}
            onChange={(e) => setNewChatMessage(e.target.value)}
            multiline
            rows={4}
            placeholder="Please describe your issue in detail..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewChatDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleCreateSupportChat}
            disabled={!newChatSubject.trim() || !newChatMessage.trim() || creatingChat}
          >
            {creatingChat ? <CircularProgress size={24} /> : 'Start Chat'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ChatList;
