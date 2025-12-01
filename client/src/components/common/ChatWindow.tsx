import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  IconButton,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Divider,
  Badge,
  Chip,
  CircularProgress,
  InputAdornment,
  Tooltip,
} from '@mui/material';
import {
  Send as SendIcon,
  AttachFile as AttachIcon,
  Image as ImageIcon,
  Close as CloseIcon,
  CheckCircle as ResolvedIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import { chatService, IChat, IMessage } from '../../services/chat.service';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { socketService } from '../../services/socket.service';

interface ChatWindowProps {
  chatId: string;
  onClose?: () => void;
  embedded?: boolean;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ chatId, onClose, embedded = false }) => {
  const [chat, setChat] = useState<IChat | null>(null);
  const [messages, setMessages] = useState<IMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const { user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    fetchChat();
    
    // Subscribe to socket events
    const handleNewMessage = (data: { chatId: string; message: IMessage }) => {
      if (data.chatId === chatId) {
        setMessages((prev) => [...prev, data.message]);
        scrollToBottom();
        // Mark as read since chat is open
        chatService.markAsRead(chatId);
      }
    };

    const handleTypingIndicator = (data: { userId: string; isTyping: boolean }) => {
      const currentUserId = user?.id;
      if (data.isTyping && data.userId !== currentUserId) {
        const participant = chat?.participants.find(p => p._id === data.userId);
        setTyping(participant?.name || 'Someone');
      } else {
        setTyping(null);
      }
    };

    const handleStatusUpdate = (data: { chatId: string; status: string }) => {
      if (data.chatId === chatId) {
        setChat((prev) => prev ? { ...prev, status: data.status as any } : null);
      }
    };

    socketService.on('chat:message', handleNewMessage);
    socketService.on('typing:indicator', handleTypingIndicator);
    socketService.on('chat:statusUpdate', handleStatusUpdate);

    return () => {
      socketService.off('chat:message', handleNewMessage);
      socketService.off('typing:indicator', handleTypingIndicator);
      socketService.off('chat:statusUpdate', handleStatusUpdate);
    };
  }, [chatId, user?.id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchChat = async () => {
    try {
      setLoading(true);
      const chatData = await chatService.getChatById(chatId);
      setChat(chatData);
      setMessages(chatData.messages || []);
    } catch (error) {
      console.error('Error fetching chat:', error);
    } finally {
      setLoading(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || sending) return;

    try {
      setSending(true);
      const message = await chatService.sendMessage(chatId, {
        content: newMessage.trim(),
        messageType: 'text',
      });
      setMessages((prev) => [...prev, message]);
      setNewMessage('');
      
      // Stop typing indicator
      const recipientId = getOtherParticipant()?._id;
      if (recipientId) {
        socketService.stopTyping(recipientId);
      }
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleTyping = () => {
    const recipient = getOtherParticipant();
    if (!recipient) return;

    socketService.startTyping(recipient._id);

    // Clear previous timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      socketService.stopTyping(recipient._id);
    }, 2000);
  };

  const handleResolve = async () => {
    try {
      await chatService.updateChatStatus(chatId, 'resolved');
      setChat((prev) => prev ? { ...prev, status: 'resolved' } : null);
    } catch (error) {
      console.error('Error resolving chat:', error);
    }
  };

  const getOtherParticipant = () => {
    const currentUserId = user?.id;
    return chat?.participants.find((p) => p._id !== currentUserId);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    
    if (isToday) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height={400}>
        <CircularProgress />
      </Box>
    );
  }

  if (!chat) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height={400}>
        <Typography color="text.secondary">Chat not found</Typography>
      </Box>
    );
  }

  const otherParticipant = getOtherParticipant();

  return (
    <Paper
      elevation={embedded ? 0 : 3}
      sx={{
        height: embedded ? '100%' : 500,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <Box
        sx={{
          p: 2,
          borderBottom: 1,
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          bgcolor: 'primary.main',
          color: 'white',
        }}
      >
        <Box display="flex" alignItems="center" gap={1}>
          <Avatar src={otherParticipant?.profileImage}>
            {otherParticipant?.name?.[0]}
          </Avatar>
          <Box>
            <Typography variant="subtitle1" fontWeight="bold">
              {chat.chatType === 'support' ? chat.subject : otherParticipant?.name}
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.8 }}>
              {chat.chatType === 'support' && `Support Chat • ${chat.status}`}
              {chat.chatType === 'booking' && 'Booking Chat'}
            </Typography>
          </Box>
        </Box>
        <Box>
          {chat.status === 'active' && chat.chatType === 'support' && (
            <Tooltip title="Mark as Resolved">
              <IconButton size="small" sx={{ color: 'white' }} onClick={handleResolve}>
                <ResolvedIcon />
              </IconButton>
            </Tooltip>
          )}
          {chat.status !== 'active' && (
            <Chip
              label={chat.status}
              size="small"
              color={chat.status === 'resolved' ? 'success' : 'default'}
              sx={{ mr: 1 }}
            />
          )}
          {onClose && (
            <IconButton size="small" sx={{ color: 'white' }} onClick={onClose}>
              <CloseIcon />
            </IconButton>
          )}
        </Box>
      </Box>

      {/* Messages */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          p: 2,
          bgcolor: 'grey.50',
        }}
      >
        <List sx={{ p: 0 }}>
          {messages.map((message, index) => {
            const currentUserId = user?.id;
            const isOwn = message.sender._id === currentUserId;
            const isSystem = message.messageType === 'system';

            if (isSystem) {
              return (
                <Box
                  key={message._id || index}
                  display="flex"
                  justifyContent="center"
                  my={1}
                >
                  <Chip
                    icon={<InfoIcon />}
                    label={message.content}
                    size="small"
                    variant="outlined"
                  />
                </Box>
              );
            }

            return (
              <ListItem
                key={message._id || index}
                sx={{
                  flexDirection: isOwn ? 'row-reverse' : 'row',
                  alignItems: 'flex-end',
                  px: 0,
                }}
              >
                {!isOwn && (
                  <ListItemAvatar sx={{ minWidth: 40 }}>
                    <Avatar
                      src={message.sender.profileImage}
                      sx={{ width: 32, height: 32 }}
                    >
                      {message.sender.name?.[0]}
                    </Avatar>
                  </ListItemAvatar>
                )}
                <Box
                  sx={{
                    maxWidth: '70%',
                    bgcolor: isOwn ? 'primary.main' : 'white',
                    color: isOwn ? 'white' : 'text.primary',
                    borderRadius: 2,
                    px: 2,
                    py: 1,
                    boxShadow: 1,
                    ml: isOwn ? 0 : 1,
                    mr: isOwn ? 1 : 0,
                  }}
                >
                  {!isOwn && (
                    <Typography variant="caption" color={isOwn ? 'inherit' : 'primary'} fontWeight="bold">
                      {message.sender.name}
                    </Typography>
                  )}
                  <Typography variant="body2">{message.content}</Typography>
                  <Typography
                    variant="caption"
                    sx={{ opacity: 0.7, display: 'block', textAlign: 'right', mt: 0.5 }}
                  >
                    {formatTime(message.createdAt)}
                  </Typography>
                </Box>
              </ListItem>
            );
          })}
        </List>

        {/* Typing indicator */}
        {typing && (
          <Box display="flex" alignItems="center" gap={1} px={2} py={1}>
            <Typography variant="caption" color="text.secondary" fontStyle="italic">
              {typing} is typing...
            </Typography>
          </Box>
        )}

        <div ref={messagesEndRef} />
      </Box>

      {/* Input */}
      {chat.status !== 'closed' && (
        <Box
          sx={{
            p: 2,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: 'white',
          }}
        >
          <TextField
            fullWidth
            multiline
            maxRows={3}
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              handleTyping();
            }}
            onKeyPress={handleKeyPress}
            disabled={sending}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    color="primary"
                    onClick={handleSendMessage}
                    disabled={!newMessage.trim() || sending}
                  >
                    {sending ? <CircularProgress size={24} /> : <SendIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 3,
              },
            }}
          />
        </Box>
      )}

      {chat.status === 'closed' && (
        <Box sx={{ p: 2, textAlign: 'center', bgcolor: 'grey.100' }}>
          <Typography color="text.secondary">This chat has been closed</Typography>
        </Box>
      )}
    </Paper>
  );
};

export default ChatWindow;
