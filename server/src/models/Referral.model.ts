import mongoose, { Document, Schema } from 'mongoose';

export interface IReferral extends Document {
  referrerId: mongoose.Types.ObjectId;
  referredId: mongoose.Types.ObjectId;
  referralCode: string;
  status: 'pending' | 'completed' | 'expired';
  reward: {
    referrerAmount: number;
    referredAmount: number;
    referrerCredited: boolean;
    referredCredited: boolean;
    creditedAt?: Date;
  };
  completedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ReferralSchema: Schema = new Schema(
  {
    referrerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    referredId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    referralCode: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'expired'],
      default: 'pending',
    },
    reward: {
      referrerAmount: {
        type: Number,
        default: 100, // ₹100 reward for referrer
      },
      referredAmount: {
        type: Number,
        default: 50, // ₹50 reward for new user
      },
      referrerCredited: {
        type: Boolean,
        default: false,
      },
      referredCredited: {
        type: Boolean,
        default: false,
      },
      creditedAt: Date,
    },
    completedAt: Date,
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
ReferralSchema.index({ referrerId: 1, status: 1 });
ReferralSchema.index({ referralCode: 1 });
ReferralSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model<IReferral>('Referral', ReferralSchema);
