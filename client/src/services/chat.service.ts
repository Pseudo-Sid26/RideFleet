import api from './api';

export interface IMessage {
  _id: string;
  sender: {
    _id: string;
    name: string;
    profileImage?: string;
    role: string;
  };
  content: string;
  messageType: 'text' | 'image' | 'file' | 'system';
  fileUrl?: string;
  fileName?: string;
  readBy: string[];
  createdAt: string;
}

export interface IChat {
  _id: string;
  participants: {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    profileImage?: string;
    role: string;
  }[];
  chatType: 'booking' | 'support' | 'direct';
  booking?: {
    _id: string;
    car: any;
    startDate: string;
    endDate: string;
    status: string;
    totalAmount?: number;
  };
  subject?: string;
  status: 'active' | 'resolved' | 'closed';
  messages: IMessage[];
  lastMessage?: {
    content: string;
    sender: string;
    createdAt: string;
  };
  unreadCount?: Record<string, number>;
  myUnreadCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupportChatData {
  subject: string;
  initialMessage: string;
}

export const chatService = {
  // Get all chats for current user
  getMyChats: async (type?: string, status?: string): Promise<IChat[]> => {
    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (status) params.append('status', status);
    
    const response = await api.get(`/chats?${params.toString()}`);
    return response.data.data;
  },

  // Get chat by ID
  getChatById: async (chatId: string): Promise<IChat> => {
    const response = await api.get(`/chats/${chatId}`);
    return response.data.data;
  },

  // Create support chat
  createSupportChat: async (data: CreateSupportChatData): Promise<IChat> => {
    const response = await api.post('/chats/support', data);
    return response.data.data;
  },

  // Get or create booking chat
  getOrCreateBookingChat: async (bookingId: string): Promise<IChat> => {
    const response = await api.get(`/chats/booking/${bookingId}`);
    return response.data.data;
  },

  // Send message
  sendMessage: async (
    chatId: string,
    data: { content: string; messageType?: 'text' | 'image' | 'file'; fileUrl?: string; fileName?: string }
  ): Promise<IMessage> => {
    const response = await api.post(`/chats/${chatId}/messages`, {
      content: data.content,
      messageType: data.messageType || 'text',
      fileUrl: data.fileUrl,
      fileName: data.fileName,
    });
    return response.data.data;
  },

  // Mark messages as read
  markAsRead: async (chatId: string): Promise<void> => {
    await api.put(`/chats/${chatId}/read`);
  },

  // Update chat status
  updateChatStatus: async (chatId: string, status: 'active' | 'resolved' | 'closed'): Promise<IChat> => {
    const response = await api.put(`/chats/${chatId}/status`, { status });
    return response.data.data;
  },

  // Get unread count
  getUnreadCount: async (): Promise<{ totalUnread: number; chatCount: number }> => {
    const response = await api.get('/chats/unread');
    return response.data.data;
  },

  // Admin: Get all support chats
  getAdminSupportChats: async (
    status?: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{ data: IChat[]; pagination: any }> => {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    params.append('page', page.toString());
    params.append('limit', limit.toString());

    const response = await api.get(`/chats/admin/support?${params.toString()}`);
    return {
      data: response.data.data,
      pagination: response.data.pagination,
    };
  },
};

export default chatService;
