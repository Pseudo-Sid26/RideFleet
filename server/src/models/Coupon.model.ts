import mongoose, { Schema, Document } from 'mongoose';

export interface ICoupon extends Document {
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minBookingAmount: number;
  maxDiscount?: number;
  usageLimit: number;
  usedCount: number;
  usagePerUser: number;
  validFrom: Date;
  validUntil: Date;
  isActive: boolean;
  applicableTo: {
    carTypes?: string[];
    tripTypes?: string[];
    cities?: string[];
  };
  usedBy: Array<{
    userId: mongoose.Types.ObjectId;
    usedAt: Date;
    bookingId: mongoose.Types.ObjectId;
  }>;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CouponSchema: Schema = new Schema(
  {
    code: {
      type: String,
      required: [true, 'Coupon code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [4, 'Code must be at least 4 characters'],
      maxlength: [20, 'Code cannot exceed 20 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      maxlength: [200, 'Description cannot exceed 200 characters'],
    },
    discountType: {
      type: String,
      enum: ['percentage', 'fixed'],
      required: true,
      default: 'percentage',
    },
    discountValue: {
      type: Number,
      required: [true, 'Discount value is required'],
      min: [1, 'Discount must be at least 1'],
    },
    minBookingAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxDiscount: {
      type: Number,
      min: 0,
    },
    usageLimit: {
      type: Number,
      default: 100,
      min: 1,
    },
    usedCount: {
      type: Number,
      default: 0,
    },
    usagePerUser: {
      type: Number,
      default: 1,
      min: 1,
    },
    validFrom: {
      type: Date,
      required: [true, 'Valid from date is required'],
    },
    validUntil: {
      type: Date,
      required: [true, 'Valid until date is required'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    applicableTo: {
      carTypes: [String],
      tripTypes: [String],
      cities: [String],
    },
    usedBy: [
      {
        userId: {
          type: Schema.Types.ObjectId,
          ref: 'User',
        },
        usedAt: {
          type: Date,
          default: Date.now,
        },
        bookingId: {
          type: Schema.Types.ObjectId,
          ref: 'Booking',
        },
      },
    ],
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster lookups (code index created automatically by unique: true)
CouponSchema.index({ validFrom: 1, validUntil: 1 });
CouponSchema.index({ isActive: 1 });

// Virtual to check if coupon is valid
CouponSchema.virtual('isValid').get(function (this: ICoupon) {
  const now = new Date();
  return (
    this.isActive &&
    this.validFrom <= now &&
    this.validUntil >= now &&
    this.usedCount < this.usageLimit
  );
});

// Method to check if user can use this coupon
CouponSchema.methods.canBeUsedBy = function (userId: string): boolean {
  const userUsage = this.usedBy.filter(
    (u: any) => u.userId.toString() === userId
  ).length;
  return userUsage < this.usagePerUser;
};

// Method to calculate discount
CouponSchema.methods.calculateDiscount = function (bookingAmount: number): number {
  if (bookingAmount < this.minBookingAmount) {
    return 0;
  }

  let discount = 0;
  if (this.discountType === 'percentage') {
    discount = (bookingAmount * this.discountValue) / 100;
    if (this.maxDiscount && discount > this.maxDiscount) {
      discount = this.maxDiscount;
    }
  } else {
    discount = this.discountValue;
  }

  return Math.min(discount, bookingAmount);
};

export default mongoose.model<ICoupon>('Coupon', CouponSchema);
