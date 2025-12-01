import mongoose, { Document, Schema } from 'mongoose';

// Interface for individual messages
export interface IMessage {
  _id?: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId;
  content: string;
  messageType: 'text' | 'image' | 'file' | 'system';
  fileUrl?: string;
  fileName?: string;
  readBy: mongoose.Types.ObjectId[];
  createdAt: Date;
}

// Interface for chat conversation
export interface IChat extends Document {
  participants: mongoose.Types.ObjectId[];
  chatType: 'booking' | 'support' | 'direct';
  booking?: mongoose.Types.ObjectId;
  subject?: string;
  status: 'active' | 'resolved' | 'closed';
  messages: IMessage[];
  lastMessage?: {
    content: string;
    sender: mongoose.Types.ObjectId;
    createdAt: Date;
  };
  unreadCount: Map<string, number>;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>({
  sender: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  content: {
    type: String,
    required: true,
    maxlength: 5000,
  },
  messageType: {
    type: String,
    enum: ['text', 'image', 'file', 'system'],
    default: 'text',
  },
  fileUrl: String,
  fileName: String,
  readBy: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const ChatSchema = new Schema<IChat>(
  {
    participants: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    }],
    chatType: {
      type: String,
      enum: ['booking', 'support', 'direct'],
      required: true,
    },
    booking: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
    },
    subject: {
      type: String,
      maxlength: 200,
    },
    status: {
      type: String,
      enum: ['active', 'resolved', 'closed'],
      default: 'active',
    },
    messages: [MessageSchema],
    lastMessage: {
      content: String,
      sender: {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
      createdAt: Date,
    },
    unreadCount: {
      type: Map,
      of: Number,
      default: new Map(),
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
ChatSchema.index({ participants: 1 });
ChatSchema.index({ booking: 1 });
ChatSchema.index({ chatType: 1, status: 1 });
ChatSchema.index({ 'lastMessage.createdAt': -1 });

// Pre-save middleware to update lastMessage
ChatSchema.pre('save', function(next) {
  if (this.messages && this.messages.length > 0) {
    const lastMsg = this.messages[this.messages.length - 1];
    this.lastMessage = {
      content: lastMsg.content,
      sender: lastMsg.sender,
      createdAt: lastMsg.createdAt,
    };
  }
  next();
});

export default mongoose.model<IChat>('Chat', ChatSchema);
