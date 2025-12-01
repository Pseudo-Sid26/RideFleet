import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

export interface Notification {
  type: 'booking_request' | 'booking_confirmed' | 'booking_rejected' | 'booking_cancelled' |
        'payment_received' | 'trip_started' | 'trip_completed' | 'message' | 'system';
  title: string;
  message: string;
  data?: any;
  timestamp: Date;
}

class SocketService {
  private socket: Socket | null = null;
  private listeners: Map<string, Set<(data: any) => void>> = new Map();

  connect(token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.socket?.connected) {
        resolve();
        return;
      }

      this.socket = io(SOCKET_URL, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        timeout: 10000,
      });

      this.socket.on('connect', () => {
        console.log('Socket connected:', this.socket?.id);
        resolve();
      });

      this.socket.on('connect_error', (error) => {
        console.error('Socket connection error:', error.message);
        
        // Handle token expiration - don't reject, just log
        // The app will handle re-authentication
        if (error.message === 'TOKEN_EXPIRED' || error.message === 'INVALID_TOKEN') {
          console.warn('Socket auth failed due to token issue. User may need to re-login.');
          // Emit event for app to handle
          this.emit('auth_error', { type: error.message });
          // Don't keep retrying with bad token
          this.socket?.disconnect();
        }
        reject(error);
      });

      this.socket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
      });

      this.socket.on('connected', (data) => {
        console.log('Socket acknowledgment:', data);
      });

      // Handle incoming notifications
      this.socket.on('notification', (notification: Notification) => {
        this.emit('notification', notification);
      });

      // Handle location updates for trip tracking
      this.socket.on('location_update', (data) => {
        this.emit('location_update', data);
      });

      // Handle driver status updates
      this.socket.on('driver_status_update', (data) => {
        this.emit('driver_status_update', data);
      });

      // Handle typing indicators
      this.socket.on('typing:indicator', (data) => {
        this.emit('typing:indicator', data);
      });

      // Handle chat messages
      this.socket.on('chat:message', (data) => {
        this.emit('chat:message', data);
      });

      // Handle new chat notifications
      this.socket.on('chat:new', (data) => {
        this.emit('chat:new', data);
      });

      // Handle chat read status
      this.socket.on('chat:read', (data) => {
        this.emit('chat:read', data);
      });

      // Handle chat status updates
      this.socket.on('chat:statusUpdate', (data) => {
        this.emit('chat:statusUpdate', data);
      });
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.listeners.clear();
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  // Subscribe to events
  on(event: string, callback: (data: any) => void): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    // Return unsubscribe function
    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  // Unsubscribe from events
  off(event: string, callback: (data: any) => void): void {
    this.listeners.get(event)?.delete(callback);
  }

  // Emit to local listeners
  private emit(event: string, data: any): void {
    this.listeners.get(event)?.forEach((callback) => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in listener for ${event}:`, error);
      }
    });
  }

  // Join a booking room for real-time updates
  joinBookingRoom(bookingId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('join:booking', bookingId);
    }
  }

  // Leave a booking room
  leaveBookingRoom(bookingId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('leave:booking', bookingId);
    }
  }

  // Join a generic room (e.g., admin-room)
  joinRoom(roomName: string): void {
    if (this.socket?.connected) {
      this.socket.emit('join:room', roomName);
    }
  }

  // Leave a generic room
  leaveRoom(roomName: string): void {
    if (this.socket?.connected) {
      this.socket.emit('leave:room', roomName);
    }
  }

  // Send typing start indicator
  startTyping(recipientId: string, bookingId?: string): void {
    if (this.socket?.connected) {
      this.socket.emit('typing:start', { recipientId, bookingId });
    }
  }

  // Send typing stop indicator
  stopTyping(recipientId: string, bookingId?: string): void {
    if (this.socket?.connected) {
      this.socket.emit('typing:stop', { recipientId, bookingId });
    }
  }

  // Get socket instance
  getSocket(): Socket | null {
    return this.socket;
  }
}

// Export singleton instance
export const socketService = new SocketService();
export default socketService;
