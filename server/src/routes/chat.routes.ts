import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.middleware';
import {
  getMyChats,
  getChatById,
  createSupportChat,
  getOrCreateBookingChat,
  sendMessage,
  markAsRead,
  updateChatStatus,
  getUnreadCount,
  getAllSupportChats,
} from '../controllers/chat.controller';

const router = Router();

// All routes require authentication
router.use(protect);

// User routes
router.get('/', getMyChats);
router.get('/unread', getUnreadCount);
router.get('/:chatId', getChatById);
router.post('/support', createSupportChat);
router.get('/booking/:bookingId', getOrCreateBookingChat);
router.post('/:chatId/messages', sendMessage);
router.put('/:chatId/read', markAsRead);
router.put('/:chatId/status', updateChatStatus);

// Admin routes
router.get('/admin/support', authorize('admin'), getAllSupportChats);

export default router;
