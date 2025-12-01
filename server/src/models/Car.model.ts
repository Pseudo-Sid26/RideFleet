import mongoose, { Document, Schema } from 'mongoose';

export interface ICar extends Document {
  ownerId: mongoose.Types.ObjectId;
  details: {
    make: string;
    model: string;
    year: number;
    registrationNumber: string;
    color: string;
    fuelType: 'petrol' | 'diesel' | 'cng' | 'electric';
    transmission: 'manual' | 'automatic';
  };
  category: {
    type: 'sedan' | 'suv' | 'muv' | 'tempo-traveller' | 'luxury';
    seatingCapacity: number;
    luggageCapacity: number;
  };
  permits: {
    hasAllIndiaPermit: boolean;
    statePermits: string[];
    validUpto: Date;
    touristPermit: boolean;
  };
  insurance: {
    provider: string;
    policyNumber: string;
    validUpto: Date;
    coverageAmount: number;
  };
  documents: {
    rcBook: string;
    insurance: string;
    permit: string;
    pollutionCertificate: string;
    fitnessCertificate?: string;
  };
  features: {
    ac: boolean;
    musicSystem: boolean;
    gps: boolean;
    wifi: boolean;
    childSeat: boolean;
    firstAid: boolean;
    other: string[];
  };
  pricing: {
    baseRatePerKm: number;
    driverChargePerDay: number;
    driverChargePerNight: number;
    minimumKm: number;
    minimumDays: number;
    extraKmCharge: number;
    extraHourCharge: number;
  };
  images: string[];
  availability: {
    status: 'available' | 'booked' | 'maintenance' | 'inactive' | 'pending-approval';
    blockedDates: Array<{
      from: Date;
      to: Date;
      reason: string;
    }>;
  };
  location: {
    city: string;
    state: string;
    coordinates: {
      type: string;
      coordinates: [number, number];
    };
  };
  ratings: {
    average: number;
    count: number;
    reviews: Array<{
      userId: mongoose.Types.ObjectId;
      rating: number;
      comment: string;
      date: Date;
    }>;
  };
  statistics: {
    totalTrips: number;
    totalKmCovered: number;
    totalEarnings: number;
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CarSchema: Schema = new Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    details: {
      make: {
        type: String,
        required: [true, 'Car make is required'],
        trim: true
      },
      model: {
        type: String,
        required: [true, 'Car model is required'],
        trim: true
      },
      year: {
        type: Number,
        required: [true, 'Manufacturing year is required'],
        min: [2000, 'Year must be 2000 or later'],
        max: [new Date().getFullYear() + 1, 'Invalid year']
      },
      registrationNumber: {
        type: String,
        required: [true, 'Registration number is required'],
        unique: true,
        uppercase: true,
        trim: true
      },
      color: {
        type: String,
        required: true,
        trim: true
      },
      fuelType: {
        type: String,
        enum: ['petrol', 'diesel', 'cng', 'electric'],
        required: true
      },
      transmission: {
        type: String,
        enum: ['manual', 'automatic'],
        required: true
      }
    },
    category: {
      type: {
        type: String,
        enum: ['sedan', 'suv', 'muv', 'tempo-traveller', 'luxury'],
        required: true
      },
      seatingCapacity: {
        type: Number,
        required: [true, 'Seating capacity is required'],
        min: [2, 'Minimum 2 seats required'],
        max: [20, 'Maximum 20 seats allowed']
      },
      luggageCapacity: {
        type: Number,
        required: true
      }
    },
    permits: {
      hasAllIndiaPermit: {
        type: Boolean,
        default: false
      },
      statePermits: [String],
      validUpto: Date,
      touristPermit: {
        type: Boolean,
        default: false
      }
    },
    insurance: {
      provider: {
        type: String,
        required: [true, 'Insurance provider is required']
      },
      policyNumber: {
        type: String,
        required: [true, 'Policy number is required']
      },
      validUpto: {
        type: Date,
        required: [true, 'Insurance validity date is required']
      },
      coverageAmount: {
        type: Number,
        required: true,
        min: [500000, 'Minimum coverage of ₹5 lakhs required']
      }
    },
    documents: {
      rcBook: {
        type: String,
        required: [true, 'RC Book is required']
      },
      insurance: {
        type: String,
        required: [true, 'Insurance document is required']
      },
      permit: {
        type: String,
        required: [true, 'Permit document is required']
      },
      pollutionCertificate: {
        type: String,
        required: [true, 'Pollution certificate is required']
      },
      fitnessCertificate: String
    },
    features: {
      ac: {
        type: Boolean,
        default: true
      },
      musicSystem: {
        type: Boolean,
        default: true
      },
      gps: {
        type: Boolean,
        default: false
      },
      wifi: {
        type: Boolean,
        default: false
      },
      childSeat: {
        type: Boolean,
        default: false
      },
      firstAid: {
        type: Boolean,
        default: false
      },
      other: [String]
    },
    pricing: {
      baseRatePerKm: {
        type: Number,
        required: [true, 'Base rate per km is required'],
        min: [8, 'Minimum rate is ₹8/km'],
        max: [50, 'Maximum rate is ₹50/km']
      },
      driverChargePerDay: {
        type: Number,
        required: [true, 'Driver charge per day is required'],
        min: [500, 'Minimum driver charge is ₹500/day'],
        max: [1500, 'Maximum driver charge is ₹1500/day']
      },
      driverChargePerNight: {
        type: Number,
        default: 500,
        min: [300, 'Minimum night charge is ₹300'],
        max: [1000, 'Maximum night charge is ₹1000']
      },
      minimumKm: {
        type: Number,
        required: true,
        default: 100
      },
      minimumDays: {
        type: Number,
        default: 1
      },
      extraKmCharge: {
        type: Number,
        default: 0
      },
      extraHourCharge: {
        type: Number,
        default: 0
      }
    },
    images: {
      type: [String],
      validate: {
        validator: function (v: string[]) {
          return v && v.length >= 3 && v.length <= 10;
        },
        message: 'Minimum 3 and maximum 10 images required'
      }
    },
    availability: {
      status: {
        type: String,
        enum: ['available', 'booked', 'maintenance', 'inactive', 'pending-approval'],
        default: 'pending-approval'
      },
      blockedDates: [
        {
          from: Date,
          to: Date,
          reason: String
        }
      ]
    },
    location: {
      city: {
        type: String,
        required: [true, 'City is required']
      },
      state: {
        type: String,
        required: [true, 'State is required']
      },
      coordinates: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point'
        },
        coordinates: {
          type: [Number],
          default: [0, 0]
        }
      }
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
      },
      reviews: [
        {
          userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
          },
          rating: {
            type: Number,
            min: 1,
            max: 5
          },
          comment: String,
          date: {
            type: Date,
            default: Date.now
          }
        }
      ]
    },
    statistics: {
      totalTrips: {
        type: Number,
        default: 0
      },
      totalKmCovered: {
        type: Number,
        default: 0
      },
      totalEarnings: {
        type: Number,
        default: 0
      }
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Index for geospatial queries
CarSchema.index({ 'location.coordinates': '2dsphere' });

// Index for search optimization
CarSchema.index({ 'availability.status': 1, 'location.city': 1, 'category.type': 1 });

export default mongoose.model<ICar>('Car', CarSchema);
