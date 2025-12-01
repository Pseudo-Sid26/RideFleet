import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends Document {
  email: string;
  phone: string;
  password: string;
  role: 'passenger' | 'owner' | 'admin';
  profile: {
    firstName: string;
    lastName: string;
    avatar?: string;
    dateOfBirth?: Date;
    gender?: string;
    address?: {
      street: string;
      city: string;
      state: string;
      pincode: string;
    };
  };
  verification: {
    emailVerified: boolean;
    phoneVerified: boolean;
    emailVerificationToken?: string;
    phoneVerificationToken?: string;
    kycStatus?: 'pending' | 'verified' | 'rejected';
    documents?: {
      aadhar?: string;
      pan?: string;
      drivingLicense?: string;
    };
    kycVerificationLog?: Array<{
      action: 'approved' | 'rejected' | 'resubmission_requested';
      by: mongoose.Types.ObjectId;
      date: Date;
      reason?: string;
      notes?: string;
      documents?: string[];
    }>;
  };
  wallet: {
    balance: number;
    transactions: Array<{
      amount: number;
      type: 'credit' | 'debit';
      description: string;
      date: Date;
    }>;
  };
  ratings: {
    average: number;
    count: number;
  };
  favorites: mongoose.Types.ObjectId[];
  savedAddresses: Array<{
    _id?: mongoose.Types.ObjectId;
    label: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    coordinates: [number, number];
    isDefault?: boolean;
  }>;
  referral: {
    code: string;
    referredBy?: mongoose.Types.ObjectId;
    totalReferrals: number;
    totalEarnings: number;
  };
  emergencyContacts: Array<{
    name: string;
    phone: string;
    relationship: string;
  }>;
  loyalty: {
    points: number;
    totalEarned: number;
    totalRedeemed: number;
    tier: 'bronze' | 'silver' | 'gold' | 'platinum';
    history: Array<{
      type: 'earned' | 'redeemed' | 'expired';
      points: number;
      description: string;
      bookingId?: mongoose.Types.ObjectId;
      date: Date;
    }>;
  };
  bankDetails?: {
    accountHolder: string;
    accountNumber: string;
    ifscCode: string;
    bankName: string;
    upiId?: string;
  };
  businessDetails?: {
    businessName?: string;
    gstin?: string;
    pan?: string;
    businessAddress?: string;
    businessType?: 'individual' | 'company' | 'partnership';
  };
  refreshToken?: string;
  passwordResetToken?: string;
  passwordResetExpire?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(enteredPassword: string): Promise<boolean>;
}

const UserSchema: Schema = new Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
      match: [/^[0-9]{10}$/, 'Please provide a valid 10-digit phone number']
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      validate: {
        validator: function(v: string) {
          // Password must contain at least one uppercase, one lowercase, one number
          return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(v);
        },
        message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number'
      },
      select: false
    },
    role: {
      type: String,
      enum: ['passenger', 'owner', 'admin'],
      default: 'passenger'
    },
    profile: {
      firstName: {
        type: String,
        required: [true, 'First name is required'],
        trim: true
      },
      lastName: {
        type: String,
        required: [true, 'Last name is required'],
        trim: true
      },
      avatar: String,
      dateOfBirth: Date,
      gender: {
        type: String,
        enum: ['male', 'female', 'other']
      },
      address: {
        street: String,
        city: String,
        state: String,
        pincode: String
      }
    },
    verification: {
      emailVerified: {
        type: Boolean,
        default: false
      },
      phoneVerified: {
        type: Boolean,
        default: false
      },
      emailVerificationToken: String,
      phoneVerificationToken: String,
      kycStatus: {
        type: String,
        enum: ['pending', 'verified', 'rejected'],
        default: 'pending'
      },
      documents: {
        aadhar: String,
        pan: String,
        drivingLicense: String
      },
      kycVerificationLog: [{
        action: {
          type: String,
          enum: ['approved', 'rejected', 'resubmission_requested']
        },
        by: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User'
        },
        date: {
          type: Date,
          default: Date.now
        },
        reason: String,
        notes: String,
        documents: [String]
      }]
    },
    wallet: {
      balance: {
        type: Number,
        default: 0
      },
      transactions: [
        {
          amount: Number,
          type: {
            type: String,
            enum: ['credit', 'debit']
          },
          description: String,
          date: {
            type: Date,
            default: Date.now
          }
        }
      ]
    },
    ratings: {
      average: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
      },
      count: {
        type: Number,
        default: 0
      }
    },
    favorites: [{
      type: Schema.Types.ObjectId,
      ref: 'Car'
    }],
    savedAddresses: [{
      label: {
        type: String,
        required: true,
        enum: ['home', 'work', 'other']
      },
      address: {
        type: String,
        required: true
      },
      city: {
        type: String,
        required: true
      },
      state: {
        type: String,
        required: true
      },
      pincode: String,
      coordinates: {
        type: [Number],
        default: [0, 0]
      },
      isDefault: {
        type: Boolean,
        default: false
      }
    }],
    referral: {
      code: {
        type: String,
        unique: true,
        sparse: true
      },
      referredBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      totalReferrals: {
        type: Number,
        default: 0
      },
      totalEarnings: {
        type: Number,
        default: 0
      }
    },
    emergencyContacts: [{
      name: {
        type: String,
        required: true
      },
      phone: {
        type: String,
        required: true
      },
      relationship: {
        type: String,
        default: 'Other'
      }
    }],
    loyalty: {
      points: {
        type: Number,
        default: 0
      },
      totalEarned: {
        type: Number,
        default: 0
      },
      totalRedeemed: {
        type: Number,
        default: 0
      },
      tier: {
        type: String,
        enum: ['bronze', 'silver', 'gold', 'platinum'],
        default: 'bronze'
      },
      history: [{
        type: {
          type: String,
          enum: ['earned', 'redeemed', 'expired'],
          required: true
        },
        points: {
          type: Number,
          required: true
        },
        description: String,
        bookingId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Booking'
        },
        date: {
          type: Date,
          default: Date.now
        }
      }]
    },
    bankDetails: {
      accountHolder: String,
      accountNumber: String,
      ifscCode: String,
      bankName: String,
      upiId: String
    },
    businessDetails: {
      businessName: String,
      gstin: {
        type: String,
        validate: {
          validator: function(v: string) {
            // GSTIN format validation: 15 characters
            return !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(v);
          },
          message: 'Invalid GSTIN format'
        }
      },
      pan: {
        type: String,
        validate: {
          validator: function(v: string) {
            // PAN format validation: 10 characters
            return !v || /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(v);
          },
          message: 'Invalid PAN format'
        }
      },
      businessAddress: String,
      businessType: {
        type: String,
        enum: ['individual', 'company', 'partnership']
      }
    },
    refreshToken: String,
    passwordResetToken: String,
    passwordResetExpire: Date,
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Hash password before saving
UserSchema.pre<IUser>('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
UserSchema.methods.comparePassword = async function (enteredPassword: string): Promise<boolean> {
  return await bcrypt.compare(enteredPassword, this.password);
};

export default mongoose.model<IUser>('User', UserSchema);
