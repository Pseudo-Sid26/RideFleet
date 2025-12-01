import { Response } from 'express';
import Chat, { IMessage } from '../models/Chat.model';
import User from '../models/User.model';
import Booking from '../models/Booking.model';
import { socketService } from '../config/socket';
import { logger } from '../utils/logger';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/auth.middleware';

// Helper to validate ObjectId
const isValidObjectId = (id: string): boolean => {
  return mongoose.Types.ObjectId.isValid(id);
};

// Get all chats for the current user
export const getMyChats = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { type, status } = req.query;

    const query: any = {
      participants: userId,
    };

    if (type) {
      query.chatType = type;
    }

    if (status) {
      query.status = status;
    }

    const chats = await Chat.find(query)
      .populate('participants', 'profile.firstName profile.lastName email phone profile.avatar role')
      .populate('booking', 'car startDate endDate status')
      .sort({ 'lastMessage.createdAt': -1 })
      .lean();

    // Add unread count for current user
    const chatsWithUnread = chats.map((chat: any) => ({
      ...chat,
      myUnreadCount: chat.unreadCount?.get?.(userId.toString()) || chat.unreadCount?.[userId.toString()] || 0,
    }));

    res.json({
      success: true,
      data: chatsWithUnread,
    });
  } catch (error) {
    logger.error('Error fetching chats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch chats',
    });
  }
};

// Get a specific chat by ID
export const getChatById = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { chatId } = req.params;

    // Validate chatId
    if (!isValidObjectId(chatId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid chat ID format',
      });
    }

    const chat = await Chat.findOne({
      _id: chatId,
      participants: userId,
    })
      .populate('participants', 'profile.firstName profile.lastName email phone profile.avatar role')
      .populate('booking', 'car startDate endDate status totalAmount')
      .populate('messages.sender', 'profile.firstName profile.lastName profile.avatar role');

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    // Mark messages as read
    let updated = false;
    chat.messages.forEach((msg: any) => {
      if (!msg.readBy.some((id: any) => id.toString() === userId.toString())) {
        msg.readBy.push(userId);
        updated = true;
      }
    });

    // Reset unread count
    chat.unreadCount.set(userId.toString(), 0);
    
    if (updated) {
      await chat.save();
    }

    return res.json({
      success: true,
      data: chat,
    });
  } catch (error) {
    logger.error('Error fetching chat:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch chat',
    });
  }
};

// Create a new support chat
export const createSupportChat = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { subject, initialMessage } = req.body;

    if (!subject || !initialMessage) {
      return res.status(400).json({
        success: false,
        message: 'Subject and initial message are required',
      });
    }

    // Find admin users for support
    const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
    
    if (admins.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No support agents available',
      });
    }

    // Get current user for name
    const currentUser = await User.findById(userId).select('profile.firstName profile.lastName');

    // Create chat with user and first admin
    const chat = new Chat({
      participants: [userId, admins[0]._id],
      chatType: 'support',
      subject,
      status: 'active',
      messages: [{
        sender: userId,
        content: initialMessage,
        messageType: 'text',
        readBy: [userId],
        createdAt: new Date(),
      }],
      unreadCount: new Map([[admins[0]._id.toString(), 1]]),
    });

    await chat.save();

    // Populate for response
    await chat.populate('participants', 'profile.firstName profile.lastName email phone profile.avatar role');

    // Notify admin via socket
    const userName = currentUser ? `${currentUser.profile.firstName || ''} ${currentUser.profile.lastName || ''}`.trim() || 'User' : 'User';
    socketService.emitToRole('admin', 'chat:new', {
      chatId: chat._id,
      subject,
      from: userName,
    });

    return res.status(201).json({
      success: true,
      message: 'Support chat created',
      data: chat,
    });
  } catch (error) {
    logger.error('Error creating support chat:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create support chat',
    });
  }
};

// Create or get booking chat
export const getOrCreateBookingChat = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { bookingId } = req.params;

    // Validate bookingId
    if (!isValidObjectId(bookingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid booking ID format',
      });
    }

    // Verify booking exists and user is participant
    const booking = await Booking.findById(bookingId)
      .populate('carId', 'owner') as any;

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    const isOwner = booking.carId?.owner?.toString() === userId.toString() || booking.ownerId?.toString() === userId.toString();
    const isRenter = booking.passengerId?.toString() === userId.toString();

    if (!isOwner && !isRenter) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this booking chat',
      });
    }

    // Check if chat already exists
    let chat = await Chat.findOne({
      booking: bookingId,
      chatType: 'booking',
    })
      .populate('participants', 'profile.firstName profile.lastName email phone profile.avatar role')
      .populate('booking', 'carId tripDetails.pickupDateTime status pricing.totalAmount');

    if (!chat) {
      // Create new booking chat between passenger and owner
      chat = new Chat({
        participants: [booking.passengerId, booking.ownerId],
        chatType: 'booking',
        booking: bookingId,
        status: 'active',
        messages: [],
        unreadCount: new Map(),
      });

      await chat.save();
      await chat.populate('participants', 'profile.firstName profile.lastName email phone profile.avatar role');
      await chat.populate('booking', 'carId tripDetails.pickupDateTime status pricing.totalAmount');
    }

    return res.json({
      success: true,
      data: chat,
    });
  } catch (error) {
    logger.error('Error getting/creating booking chat:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to access booking chat',
    });
  }
};

// Send a message
export const sendMessage = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { chatId } = req.params;
    const { content, messageType = 'text', fileUrl, fileName } = req.body;

    // Validate chatId
    if (!isValidObjectId(chatId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid chat ID format',
      });
    }

    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Message content is required',
      });
    }

    // Sanitize content length
    if (content.length > 5000) {
      return res.status(400).json({
        success: false,
        message: 'Message content is too long (max 5000 characters)',
      });
    }

    const chat = await Chat.findOne({
      _id: chatId,
      participants: userId,
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    if (chat.status === 'closed') {
      return res.status(400).json({
        success: false,
        message: 'This chat has been closed',
      });
    }

    // Get current user info
    const currentUser = await User.findById(userId).select('profile.firstName profile.lastName profile.avatar role');
    const userName = currentUser ? `${currentUser.profile.firstName || ''} ${currentUser.profile.lastName || ''}`.trim() || 'Unknown' : 'Unknown';

    // Create message
    const message: IMessage = {
      _id: new mongoose.Types.ObjectId(),
      sender: new mongoose.Types.ObjectId(userId),
      content,
      messageType,
      fileUrl,
      fileName,
      readBy: [new mongoose.Types.ObjectId(userId)],
      createdAt: new Date(),
    };

    // Add message and update unread counts
    chat.messages.push(message);
    
    chat.participants.forEach((participantId) => {
      if (participantId.toString() !== userId.toString()) {
        const currentCount = chat.unreadCount.get(participantId.toString()) || 0;
        chat.unreadCount.set(participantId.toString(), currentCount + 1);
      }
    });

    await chat.save();

    // Populate sender info
    const populatedMessage = {
      ...message,
      _id: message._id?.toString(),
      sender: {
        _id: userId,
        name: userName,
        profileImage: currentUser?.profile?.avatar,
        role: currentUser?.role || 'user',
      },
    };

    // Emit to all participants via socket
    chat.participants.forEach((participantId) => {
      if (participantId.toString() !== userId.toString()) {
        socketService.emitToUser(participantId.toString(), 'chat:message', {
          chatId: chat._id,
          message: populatedMessage,
        });
      }
    });

    return res.json({
      success: true,
      message: 'Message sent',
      data: populatedMessage,
    });
  } catch (error) {
    logger.error('Error sending message:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send message',
    });
  }
};

// Mark messages as read
export const markAsRead = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { chatId } = req.params;

    // Validate chatId
    if (!isValidObjectId(chatId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid chat ID format',
      });
    }

    const chat = await Chat.findOne({
      _id: chatId,
      participants: userId,
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    // Mark all messages as read
    chat.messages.forEach((msg) => {
      if (!msg.readBy.some((id) => id.toString() === userId.toString())) {
        msg.readBy.push(new mongoose.Types.ObjectId(userId));
      }
    });

    // Reset unread count
    chat.unreadCount.set(userId.toString(), 0);
    await chat.save();

    // Notify other participants about read status
    chat.participants.forEach((participantId) => {
      if (participantId.toString() !== userId.toString()) {
        socketService.emitToUser(participantId.toString(), 'chat:read', {
          chatId: chat._id,
          readBy: userId,
        });
      }
    });

    return res.json({
      success: true,
      message: 'Messages marked as read',
    });
  } catch (error) {
    logger.error('Error marking messages as read:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to mark messages as read',
    });
  }
};

// Close/resolve chat (for support chats)
export const updateChatStatus = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { chatId } = req.params;
    const { status } = req.body;

    if (!['active', 'resolved', 'closed'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status',
      });
    }

    const chat = await Chat.findOne({
      _id: chatId,
      participants: userId,
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    // Only admins can close, users can resolve
    if (status === 'closed' && userRole !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can close chats',
      });
    }

    // Get current user for name
    const currentUser = await User.findById(userId).select('profile.firstName profile.lastName');
    const userName = currentUser ? `${currentUser.profile.firstName || ''} ${currentUser.profile.lastName || ''}`.trim() || 'User' : 'User';

    // Add system message
    const systemMessage: IMessage = {
      _id: new mongoose.Types.ObjectId(),
      sender: new mongoose.Types.ObjectId(userId),
      content: `Chat ${status === 'resolved' ? 'marked as resolved' : 'closed'} by ${userName}`,
      messageType: 'system',
      readBy: [new mongoose.Types.ObjectId(userId)],
      createdAt: new Date(),
    };

    chat.messages.push(systemMessage);
    chat.status = status;
    await chat.save();

    // Notify participants
    chat.participants.forEach((participantId) => {
      socketService.emitToUser(participantId.toString(), 'chat:statusUpdate', {
        chatId: chat._id,
        status,
      });
    });

    return res.json({
      success: true,
      message: `Chat ${status}`,
      data: chat,
    });
  } catch (error) {
    logger.error('Error updating chat status:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update chat status',
    });
  }
};

// Get unread count for all chats
export const getUnreadCount = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;

    const chats = await Chat.find({
      participants: userId,
      status: { $ne: 'closed' },
    }).select('unreadCount');

    let totalUnread = 0;
    chats.forEach((chat) => {
      totalUnread += chat.unreadCount.get(userId.toString()) || 0;
    });

    res.json({
      success: true,
      data: {
        totalUnread,
        chatCount: chats.length,
      },
    });
  } catch (error) {
    logger.error('Error getting unread count:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get unread count',
    });
  }
};

// Admin: Get all support chats
export const getAllSupportChats = async (req: AuthRequest, res: Response) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;

    const query: any = {
      chatType: 'support',
    };

    if (status) {
      query.status = status;
    }

    const total = await Chat.countDocuments(query);
    const chats = await Chat.find(query)
      .populate('participants', 'profile.firstName profile.lastName email phone profile.avatar role')
      .sort({ 'lastMessage.createdAt': -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .lean();

    res.json({
      success: true,
      data: chats,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    logger.error('Error fetching support chats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch support chats',
    });
  }
};
