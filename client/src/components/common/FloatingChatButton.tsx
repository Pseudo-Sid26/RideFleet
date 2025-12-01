import React, { useState, useEffect } from 'react';
import {
  Fab,
  Badge,
  Tooltip,
  Popover,
  Box,
  Typography,
  IconButton,
  List,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Divider,
  Button,
  CircularProgress,
} from '@mui/material';
import {
  Chat as ChatIcon,
  Close as CloseIcon,
  OpenInNew as OpenIcon,
  SupportAgent as SupportIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { chatService, IChat } from '../../services/chat.service';
import { socketService } from '../../services/socket.service';

const FloatingChatButton: React.FC = () => {
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentChats, setRecentChats] = useState<IChat[]>([]);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (isAuthenticated) {
      fetchUnreadCount();

      // Subscribe to new messages
      const handleNewMessage = () => {
        fetchUnreadCount();
      };

      socketService.on('chat:message', handleNewMessage);

      return () => {
        socketService.off('chat:message', handleNewMessage);
      };
    }
  }, [isAuthenticated]);

  const fetchUnreadCount = async () => {
    try {
      const data = await chatService.getUnreadCount();
      setUnreadCount(data.totalUnread);
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  };

  const fetchRecentChats = async () => {
    try {
      setLoading(true);
      const chats = await chatService.getMyChats();
      setRecentChats(chats.slice(0, 5)); // Get top 5 recent chats
    } catch (error) {
      console.error('Error fetching chats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
    fetchRecentChats();
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleChatClick = (chatId: string) => {
    handleClose();
    navigate(`/support?chat=${chatId}`);
  };

  const handleOpenFullChat = () => {
    handleClose();
    navigate('/support');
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
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  // Don't show if not authenticated
  if (!isAuthenticated) return null;

  const open = Boolean(anchorEl);

  return (
    <>
      <Tooltip title="Messages & Support">
        <Fab
          color="primary"
          aria-label="chat"
          onClick={handleClick}
          sx={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 1000,
          }}
        >
          <Badge badgeContent={unreadCount} color="error" max={99}>
            <ChatIcon />
          </Badge>
        </Fab>
      </Tooltip>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'left',
        }}
        transformOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        sx={{
          '& .MuiPopover-paper': {
            width: 350,
            maxHeight: 450,
            borderRadius: 2,
            boxShadow: 4,
          },
        }}
      >
        {/* Header */}
        <Box
          sx={{
            p: 2,
            bgcolor: 'primary.main',
            color: 'white',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Typography variant="subtitle1" fontWeight="bold">
            Messages
          </Typography>
          <Box>
            <IconButton size="small" sx={{ color: 'white' }} onClick={handleOpenFullChat}>
              <OpenIcon />
            </IconButton>
            <IconButton size="small" sx={{ color: 'white' }} onClick={handleClose}>
              <CloseIcon />
            </IconButton>
          </Box>
        </Box>

        {/* Chat List */}
        <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
          {loading ? (
            <Box display="flex" justifyContent="center" p={3}>
              <CircularProgress size={24} />
            </Box>
          ) : recentChats.length === 0 ? (
            <Box textAlign="center" p={3}>
              <ChatIcon sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
              <Typography color="text.secondary" variant="body2">
                No conversations yet
              </Typography>
            </Box>
          ) : (
            <List sx={{ p: 0 }}>
              {recentChats.map((chat) => {
                const otherParticipant = getOtherParticipant(chat);

                return (
                  <React.Fragment key={chat._id}>
                    <ListItemButton onClick={() => handleChatClick(chat._id)}>
                      <ListItemAvatar>
                        <Badge
                          badgeContent={chat.myUnreadCount || 0}
                          color="error"
                          variant="dot"
                        >
                          <Avatar src={otherParticipant?.profileImage} sx={{ width: 36, height: 36 }}>
                            {chat.chatType === 'support'
                              ? <SupportIcon />
                              : otherParticipant?.name?.[0]}
                          </Avatar>
                        </Badge>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          <Typography variant="body2" fontWeight={chat.myUnreadCount ? 'bold' : 'normal'} noWrap>
                            {chat.chatType === 'support' ? chat.subject : otherParticipant?.name}
                          </Typography>
                        }
                        secondary={
                          <Typography variant="caption" color="text.secondary" noWrap>
                            {chat.lastMessage?.content || 'No messages'}
                          </Typography>
                        }
                      />
                      <Typography variant="caption" color="text.secondary">
                        {formatTime(chat.lastMessage?.createdAt)}
                      </Typography>
                    </ListItemButton>
                    <Divider />
                  </React.Fragment>
                );
              })}
            </List>
          )}
        </Box>

        {/* Footer */}
        <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
          <Button
            fullWidth
            variant="outlined"
            startIcon={<SupportIcon />}
            onClick={handleOpenFullChat}
          >
            Contact Support
          </Button>
        </Box>
      </Popover>
    </>
  );
};

export default FloatingChatButton;
