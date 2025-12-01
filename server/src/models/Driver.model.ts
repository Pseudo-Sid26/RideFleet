import mongoose, { Document, Schema } from 'mongoose';

export interface IDriver extends Document {
  ownerId: mongoose.Types.ObjectId;
  personalInfo: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    address?: string;
    dateOfBirth?: Date;
    photo?: string;
  };
  license: {
    number: string;
    type: 'LMV' | 'HMV' | 'HGMV' | 'PSV';
    validUpto: Date;
    frontImage?: string;
    backImage?: string;
    verified: boolean;
  };
  documents: {
    aadharNumber?: string;
    aadharImage?: string;
    panNumber?: string;
    panImage?: string;
    policeClearance?: string;
    verified: boolean;
  };
  experience: {
    totalYears: number;
    vehicleTypes: string[];
    previousEmployers?: string[];
  };
  availability: {
    status: 'available' | 'on-trip' | 'off-duty' | 'inactive';
    currentTripId?: mongoose.Types.ObjectId;
    lastTripEndTime?: Date;
  };
  ratings: {
    average: number;
    count: number;
    reviews: Array<{
      passengerId: mongoose.Types.ObjectId;
      bookingId: mongoose.Types.ObjectId;
      rating: number;
      comment?: string;
      date: Date;
    }>;
  };
  stats: {
    totalTrips: number;
    totalDistance: number;
    totalEarnings: number;
    completionRate: number;
  };
  assignedCars: mongoose.Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DriverSchema: Schema = new Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    personalInfo: {
      firstName: {
        type: String,
        required: [true, 'First name is required'],
        trim: true,
      },
      lastName: {
        type: String,
        required: [true, 'Last name is required'],
        trim: true,
      },
      phone: {
        type: String,
        required: [true, 'Phone number is required'],
        trim: true,
      },
      email: {
        type: String,
        trim: true,
        lowercase: true,
      },
      address: String,
      dateOfBirth: Date,
      photo: String,
    },
    license: {
      number: {
        type: String,
        required: [true, 'License number is required'],
        trim: true,
      },
      type: {
        type: String,
        enum: ['LMV', 'HMV', 'HGMV', 'PSV'],
        required: true,
      },
      validUpto: {
        type: Date,
        required: [true, 'License expiry date is required'],
      },
      frontImage: String,
      backImage: String,
      verified: {
        type: Boolean,
        default: false,
      },
    },
    documents: {
      aadharNumber: String,
      aadharImage: String,
      panNumber: String,
      panImage: String,
      policeClearance: String,
      verified: {
        type: Boolean,
        default: false,
      },
    },
    experience: {
      totalYears: {
        type: Number,
        default: 0,
        min: 0,
      },
      vehicleTypes: [{
        type: String,
        enum: ['sedan', 'suv', 'muv', 'tempo-traveller', 'bus', 'luxury'],
      }],
      previousEmployers: [String],
    },
    availability: {
      status: {
        type: String,
        enum: ['available', 'on-trip', 'off-duty', 'inactive'],
        default: 'available',
      },
      currentTripId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Booking',
      },
      lastTripEndTime: Date,
    },
    ratings: {
      average: {
        type: Number,
        default: 0,
        min: 0,
        max: 5,
      },
      count: {
        type: Number,
        default: 0,
      },
      reviews: [{
        passengerId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        bookingId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Booking',
        },
        rating: {
          type: Number,
          min: 1,
          max: 5,
        },
        comment: String,
        date: {
          type: Date,
          default: Date.now,
        },
      }],
    },
    stats: {
      totalTrips: {
        type: Number,
        default: 0,
      },
      totalDistance: {
        type: Number,
        default: 0,
      },
      totalEarnings: {
        type: Number,
        default: 0,
      },
      completionRate: {
        type: Number,
        default: 100,
        min: 0,
        max: 100,
      },
    },
    assignedCars: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Car',
    }],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient queries
DriverSchema.index({ ownerId: 1, isActive: 1 });
DriverSchema.index({ 'personalInfo.phone': 1 });
DriverSchema.index({ 'license.number': 1 });
DriverSchema.index({ 'availability.status': 1 });

// Virtual for full name
DriverSchema.virtual('fullName').get(function (this: IDriver) {
  return `${this.personalInfo.firstName} ${this.personalInfo.lastName}`;
});

// Method to check if license is valid
DriverSchema.methods.isLicenseValid = function (): boolean {
  return new Date() < new Date(this.license.validUpto);
};

// Method to update stats after a trip
DriverSchema.methods.updateStatsAfterTrip = async function (
  distance: number,
  earnings: number,
  completed: boolean
): Promise<void> {
  this.stats.totalTrips += 1;
  this.stats.totalDistance += distance;
  this.stats.totalEarnings += earnings;
  
  // Recalculate completion rate
  if (!completed) {
    const totalCompleted = Math.round(
      (this.stats.completionRate / 100) * (this.stats.totalTrips - 1)
    );
    this.stats.completionRate = Math.round(
      (totalCompleted / this.stats.totalTrips) * 100
    );
  }
  
  await this.save();
};

export default mongoose.model<IDriver>('Driver', DriverSchema);
