import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  userRole?: string;
}

interface NotificationPayload {
  type: 'booking_request' | 'booking_confirmed' | 'booking_rejected' | 'booking_cancelled' | 
        'payment_received' | 'trip_started' | 'trip_completed' | 'message' | 'system';
  title: string;
  message: string;
  data?: any;
  timestamp: Date;
}

class SocketService {
  private io: Server | null = null;
  private userSockets: Map<string, Set<string>> = new Map(); // userId -> Set of socketIds

  initialize(server: HttpServer): Server {
    this.io = new Server(server, {
      cors: {
        origin: process.env.CLIENT_URL || 'http://localhost:3000',
        methods: ['GET', 'POST'],
        credentials: true,
      },
      pingTimeout: 60000,
      pingInterval: 25000,
    });

    // Authentication middleware
    this.io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
        
        if (!token) {
          return next(new Error('Authentication required'));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as {
          id: string;
          role: string;
        };

        socket.userId = decoded.id;
        socket.userRole = decoded.role;
        next();
      } catch (error: any) {
        // Handle specific JWT errors
        if (error.name === 'TokenExpiredError') {
          logger.warn(`Socket auth failed - Token expired for socket ${socket.id}`);
          return next(new Error('TOKEN_EXPIRED'));
        } else if (error.name === 'JsonWebTokenError') {
          logger.warn(`Socket auth failed - Invalid token for socket ${socket.id}`);
          return next(new Error('INVALID_TOKEN'));
        }
        logger.error('Socket authentication failed:', error);
        next(new Error('Authentication failed'));
      }
    });

    this.io.on('connection', (socket: AuthenticatedSocket) => {
      this.handleConnection(socket);
    });

    logger.info('Socket.io initialized');
    return this.io;
  }

  private handleConnection(socket: AuthenticatedSocket): void {
    const userId = socket.userId!;
    
    // Add socket to user's socket set
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)!.add(socket.id);

    logger.info(`User ${userId} connected via socket ${socket.id}`);

    // Join user-specific room
    socket.join(`user:${userId}`);

    // Join role-specific room
    if (socket.userRole) {
      socket.join(`role:${socket.userRole}`);
    }

    // Handle disconnection
    socket.on('disconnect', () => {
      this.handleDisconnection(socket);
    });

    // Handle joining booking room (for real-time trip updates)
    socket.on('join:booking', (bookingId: string) => {
      socket.join(`booking:${bookingId}`);
      logger.info(`User ${userId} joined booking room: ${bookingId}`);
    });

    // Handle leaving booking room
    socket.on('leave:booking', (bookingId: string) => {
      socket.leave(`booking:${bookingId}`);
      logger.info(`User ${userId} left booking room: ${bookingId}`);
    });

    // Handle joining generic room (e.g., admin-room)
    socket.on('join:room', (roomName: string) => {
      // Only allow admin to join admin-room
      if (roomName === 'admin-room' && socket.userRole !== 'admin') {
        logger.warn(`User ${userId} attempted to join admin-room without admin role`);
        return;
      }
      socket.join(roomName);
      logger.info(`User ${userId} joined room: ${roomName}`);
    });

    // Handle leaving generic room
    socket.on('leave:room', (roomName: string) => {
      socket.leave(roomName);
      logger.info(`User ${userId} left room: ${roomName}`);
    });

    // Handle typing indicator (for chat feature)
    socket.on('typing:start', (data: { recipientId: string; bookingId?: string }) => {
      if (data.bookingId) {
        socket.to(`booking:${data.bookingId}`).emit('typing:indicator', {
          userId,
          isTyping: true,
        });
      } else {
        this.emitToUser(data.recipientId, 'typing:indicator', {
          userId,
          isTyping: true,
        });
      }
    });

    socket.on('typing:stop', (data: { recipientId: string; bookingId?: string }) => {
      if (data.bookingId) {
        socket.to(`booking:${data.bookingId}`).emit('typing:indicator', {
          userId,
          isTyping: false,
        });
      } else {
        this.emitToUser(data.recipientId, 'typing:indicator', {
          userId,
          isTyping: false,
        });
      }
    });

    // Send connection acknowledgment
    socket.emit('connected', {
      socketId: socket.id,
      userId,
      message: 'Successfully connected to notification service',
    });
  }

  private handleDisconnection(socket: AuthenticatedSocket): void {
    const userId = socket.userId!;
    
    // Remove socket from user's socket set
    const userSocketSet = this.userSockets.get(userId);
    if (userSocketSet) {
      userSocketSet.delete(socket.id);
      if (userSocketSet.size === 0) {
        this.userSockets.delete(userId);
      }
    }

    logger.info(`User ${userId} disconnected from socket ${socket.id}`);
  }

  // Emit to specific user (all their connected devices)
  emitToUser(userId: string, event: string, data: any): void {
    if (this.io) {
      this.io.to(`user:${userId}`).emit(event, data);
    }
  }

  // Emit to all users with a specific role
  emitToRole(role: string, event: string, data: any): void {
    if (this.io) {
      this.io.to(`role:${role}`).emit(event, data);
    }
  }

  // Emit to a specific booking room
  emitToBooking(bookingId: string, event: string, data: any): void {
    if (this.io) {
      this.io.to(`booking:${bookingId}`).emit(event, data);
    }
  }

  // Broadcast to all connected users
  broadcast(event: string, data: any): void {
    if (this.io) {
      this.io.emit(event, data);
    }
  }

  // Send notification to user
  sendNotification(userId: string, notification: NotificationPayload): void {
    this.emitToUser(userId, 'notification', {
      ...notification,
      timestamp: notification.timestamp || new Date(),
    });
  }

  // Notify owner of new booking request
  notifyNewBookingRequest(ownerId: string, bookingData: any): void {
    this.sendNotification(ownerId, {
      type: 'booking_request',
      title: 'New Booking Request',
      message: `You have a new booking request for ${bookingData.carName}`,
      data: bookingData,
      timestamp: new Date(),
    });
  }

  // Notify passenger of booking confirmation
  notifyBookingConfirmed(passengerId: string, bookingData: any): void {
    this.sendNotification(passengerId, {
      type: 'booking_confirmed',
      title: 'Booking Confirmed',
      message: `Your booking for ${bookingData.carName} has been confirmed!`,
      data: bookingData,
      timestamp: new Date(),
    });
  }

  // Notify passenger of booking rejection
  notifyBookingRejected(passengerId: string, bookingData: any, reason?: string): void {
    this.sendNotification(passengerId, {
      type: 'booking_rejected',
      title: 'Booking Declined',
      message: reason || `Your booking request for ${bookingData.carName} was declined.`,
      data: bookingData,
      timestamp: new Date(),
    });
  }

  // Notify about payment received
  notifyPaymentReceived(userId: string, paymentData: any): void {
    this.sendNotification(userId, {
      type: 'payment_received',
      title: 'Payment Received',
      message: `Payment of ₹${paymentData.amount} received successfully`,
      data: paymentData,
      timestamp: new Date(),
    });
  }

  // Notify about trip status changes
  notifyTripStatusChange(userIds: string[], status: string, tripData: any): void {
    const messages: Record<string, { title: string; message: string; type: NotificationPayload['type'] }> = {
      'in-progress': {
        type: 'trip_started',
        title: 'Trip Started',
        message: 'Your trip has started. Have a safe journey!',
      },
      'completed': {
        type: 'trip_completed',
        title: 'Trip Completed',
        message: 'Your trip has been completed. Thank you for using RideFleet!',
      },
    };

    const notification = messages[status];
    if (notification) {
      userIds.forEach(userId => {
        this.sendNotification(userId, {
          ...notification,
          data: tripData,
          timestamp: new Date(),
        });
      });
    }
  }

  // Check if user is online
  isUserOnline(userId: string): boolean {
    return this.userSockets.has(userId) && this.userSockets.get(userId)!.size > 0;
  }

  // Get online user count
  getOnlineUserCount(): number {
    return this.userSockets.size;
  }

  // Get IO instance
  getIO(): Server | null {
    return this.io;
  }
}

// Export singleton instance
export const socketService = new SocketService();
export default socketService;
