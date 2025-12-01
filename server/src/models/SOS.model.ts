import mongoose, { Document, Schema } from 'mongoose';

export interface ISOS extends Document {
  bookingId: mongoose.Types.ObjectId;
  passengerId: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  driverId?: mongoose.Types.ObjectId;
  location: {
    lat: number;
    lng: number;
    address?: string;
  };
  status: 'active' | 'responding' | 'resolved' | 'false-alarm';
  priority: 'low' | 'medium' | 'high' | 'critical';
  type: 'accident' | 'breakdown' | 'medical' | 'harassment' | 'theft' | 'other';
  description?: string;
  notifiedContacts: Array<{
    name: string;
    phone: string;
    notifiedAt: Date;
    method: 'sms' | 'call' | 'app';
  }>;
  adminNotified: boolean;
  resolvedAt?: Date;
  resolvedBy?: mongoose.Types.ObjectId;
  resolutionNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SOSSchema: Schema = new Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
    passengerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Driver',
    },
    location: {
      lat: {
        type: Number,
        required: true,
      },
      lng: {
        type: Number,
        required: true,
      },
      address: String,
    },
    status: {
      type: String,
      enum: ['active', 'responding', 'resolved', 'false-alarm'],
      default: 'active',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'high',
    },
    type: {
      type: String,
      enum: ['accident', 'breakdown', 'medical', 'harassment', 'theft', 'other'],
      default: 'other',
    },
    description: String,
    notifiedContacts: [
      {
        name: String,
        phone: String,
        notifiedAt: Date,
        method: {
          type: String,
          enum: ['sms', 'call', 'app'],
        },
      },
    ],
    adminNotified: {
      type: Boolean,
      default: false,
    },
    resolvedAt: Date,
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    resolutionNotes: String,
  },
  {
    timestamps: true,
  }
);

// Indexes for quick lookup
SOSSchema.index({ bookingId: 1 });
SOSSchema.index({ passengerId: 1 });
SOSSchema.index({ status: 1 });
SOSSchema.index({ createdAt: -1 });

export default mongoose.model<ISOS>('SOS', SOSSchema);
