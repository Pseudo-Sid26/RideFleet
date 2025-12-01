import mongoose, { Document, Schema } from 'mongoose';

export interface IBooking extends Document {
  bookingNumber: string;
  passengerId: mongoose.Types.ObjectId;
  carId: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  tripDetails: {
    type: 'one-way' | 'round-trip' | 'multi-day' | 'hourly';
    pickupLocation: {
      address: string;
      city: string;
      state: string;
      coordinates: [number, number];
      landmark?: string;
    };
    dropLocation: {
      address: string;
      city: string;
      state: string;
      coordinates: [number, number];
      landmark?: string;
    };
    intermediateStops?: Array<{
      address: string;
      arrivalTime?: Date;
    }>;
    pickupDateTime: Date;
    returnDateTime?: Date;
    estimatedDistance: number;
    estimatedDuration: number;
    actualDistance?: number;
    actualDuration?: number;
  };
  passengers: {
    count: number;
    names?: string[];
    contactPerson: {
      name: string;
      phone: string;
    };
  };
  pricing: {
    baseAmount: number;
    driverCharges: number;
    fuelCharges: number;
    tollCharges: number;
    parkingCharges: number;
    nightCharges: number;
    statePermitCharges: number;
    gst: number;
    platformFee: number;
    discount: number;
    discountAmount: number;
    loyaltyDiscount?: number;
    totalAmount: number;
    advanceAmount: number;
    remainingAmount: number;
    balanceAmount?: number;
    ownerPayout: number;
    commissionAmount: number;
  };
  payment: {
    status: 'pending' | 'partial' | 'completed' | 'refunded';
    method: 'card' | 'upi' | 'netbanking' | 'wallet' | 'cash';
    transactions: Array<{
      amount: number;
      method: string;
      transactionId: string;
      status: 'success' | 'failed' | 'pending';
      type?: 'advance' | 'remaining' | 'refund';
      date: Date;
    }>;
  };
  driver: {
    name: string;
    phone: string;
    licenseNumber: string;
    photo?: string;
  };
  assignedDriverId?: mongoose.Types.ObjectId;
  status: 'requested' | 'confirmed' | 'in-progress' | 'completed' | 'cancelled';
  timeline: Array<{
    status: string;
    timestamp: Date;
    note?: string;
  }>;
  cancellation?: {
    cancelledBy: 'passenger' | 'owner' | 'admin';
    reason: string;
    refundAmount: number;
    penaltyAmount: number;
    date: Date;
  };
  tracking?: {
    liveLocation: {
      type: string;
      coordinates: [number, number];
    };
    lastUpdated: Date;
    speed: number;
    heading: number;
    driverStatus: 'not-started' | 'heading-to-pickup' | 'at-pickup' | 'on-trip' | 'at-destination';
    routeHistory: Array<{
      coordinates: [number, number];
      timestamp: Date;
      speed?: number;
    }>;
    distanceCovered: number;
    etaToDestination?: number;
  };
  ratings?: {
    byPassenger?: {
      carRating: number;
      driverRating: number;
      overallRating: number;
      comment: string;
      date: Date;
    };
    byOwner?: {
      passengerRating: number;
      comment: string;
      date: Date;
    };
  };
  coupon?: {
    code: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    discountAmount: number;
  };
  reminders?: {
    sent24h?: boolean;
    sent24hAt?: Date;
    sent1h?: boolean;
    sent1hAt?: Date;
  };
  payout?: {
    processed: boolean;
    amount: number;
    processedAt?: Date;
    transactionId?: string;
  };
  loyalty?: {
    pointsAwarded: boolean;
    pointsEarned: number;
  };
  shareTokens?: Array<{
    token: string;
    createdAt: Date;
    expiresAt: Date;
  }>;
  modificationHistory?: Array<{
    modifiedAt: Date;
    modifiedBy: mongoose.Types.ObjectId;
    changes: string[];
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema: Schema = new Schema(
  {
    bookingNumber: {
      type: String,
      unique: true,
      required: true
    },
    passengerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    carId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Car',
      required: true
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    tripDetails: {
      type: {
        type: String,
        enum: ['one-way', 'round-trip', 'multi-day', 'hourly'],
        required: true
      },
      pickupLocation: {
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
        coordinates: {
          type: [Number],
          required: true
        },
        landmark: String
      },
      dropLocation: {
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
        coordinates: {
          type: [Number],
          required: true
        },
        landmark: String
      },
      intermediateStops: [
        {
          address: String,
          arrivalTime: Date
        }
      ],
      pickupDateTime: {
        type: Date,
        required: true
      },
      returnDateTime: Date,
      estimatedDistance: {
        type: Number,
        required: true
      },
      estimatedDuration: {
        type: Number,
        required: true
      },
      actualDistance: Number,
      actualDuration: Number
    },
    passengers: {
      count: {
        type: Number,
        required: true,
        min: 1
      },
      names: [String],
      contactPerson: {
        name: {
          type: String,
          required: true
        },
        phone: {
          type: String,
          required: true
        }
      }
    },
    pricing: {
      baseAmount: {
        type: Number,
        required: true
      },
      driverCharges: {
        type: Number,
        default: 0
      },
      fuelCharges: {
        type: Number,
        default: 0
      },
      tollCharges: {
        type: Number,
        default: 0
      },
      parkingCharges: {
        type: Number,
        default: 0
      },
      nightCharges: {
        type: Number,
        default: 0
      },
      statePermitCharges: {
        type: Number,
        default: 0
      },
      gst: {
        type: Number,
        required: true
      },
      platformFee: {
        type: Number,
        required: true
      },
      discount: {
        type: Number,
        default: 0
      },
      discountAmount: {
        type: Number,
        default: 0
      },
      totalAmount: {
        type: Number,
        required: true
      },
      advanceAmount: {
        type: Number,
        required: true
      },
      remainingAmount: {
        type: Number,
        required: true
      },
      ownerPayout: {
        type: Number,
        required: true
      },
      commissionAmount: {
        type: Number,
        required: true
      }
    },
    payment: {
      status: {
        type: String,
        enum: ['pending', 'partial', 'completed', 'refunded'],
        default: 'pending'
      },
      method: {
        type: String,
        enum: ['card', 'upi', 'netbanking', 'wallet', 'cash']
      },
      transactions: [
        {
          amount: Number,
          method: String,
          transactionId: String,
          status: {
            type: String,
            enum: ['success', 'failed', 'pending']
          },
          type: {
            type: String,
            enum: ['advance', 'remaining', 'refund']
          },
          date: {
            type: Date,
            default: Date.now
          }
        }
      ]
    },
    driver: {
      name: {
        type: String,
        required: true
      },
      phone: {
        type: String,
        required: true
      },
      licenseNumber: {
        type: String,
        required: true
      },
      photo: String
    },
    assignedDriverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Driver'
    },
    status: {
      type: String,
      enum: ['requested', 'confirmed', 'in-progress', 'completed', 'cancelled'],
      default: 'requested'
    },
    timeline: [
      {
        status: String,
        timestamp: {
          type: Date,
          default: Date.now
        },
        note: String
      }
    ],
    cancellation: {
      cancelledBy: {
        type: String,
        enum: ['passenger', 'owner', 'admin']
      },
      reason: String,
      refundAmount: Number,
      penaltyAmount: Number,
      date: Date
    },
    tracking: {
      liveLocation: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point'
        },
        coordinates: {
          type: [Number],
          default: [0, 0]
        }
      },
      lastUpdated: Date,
      speed: {
        type: Number,
        default: 0
      },
      heading: {
        type: Number,
        default: 0
      },
      driverStatus: {
        type: String,
        enum: ['not-started', 'heading-to-pickup', 'at-pickup', 'on-trip', 'at-destination'],
        default: 'not-started'
      },
      routeHistory: [{
        coordinates: {
          type: [Number],
          required: true
        },
        timestamp: {
          type: Date,
          default: Date.now
        },
        speed: Number
      }],
      distanceCovered: {
        type: Number,
        default: 0
      },
      etaToDestination: Number
    },
    ratings: {
      byPassenger: {
        carRating: {
          type: Number,
          min: 1,
          max: 5
        },
        driverRating: {
          type: Number,
          min: 1,
          max: 5
        },
        overallRating: {
          type: Number,
          min: 1,
          max: 5
        },
        comment: String,
        date: Date
      },
      byOwner: {
        passengerRating: {
          type: Number,
          min: 1,
          max: 5
        },
        comment: String,
        date: Date
      }
    },
    coupon: {
      code: String,
      discountType: {
        type: String,
        enum: ['percentage', 'fixed']
      },
      discountValue: Number,
      discountAmount: Number
    },
    reminders: {
      sent24h: {
        type: Boolean,
        default: false
      },
      sent24hAt: Date,
      sent1h: {
        type: Boolean,
        default: false
      },
      sent1hAt: Date
    },
    payout: {
      processed: {
        type: Boolean,
        default: false
      },
      amount: {
        type: Number,
        default: 0
      },
      processedAt: Date,
      transactionId: String
    },
    loyalty: {
      pointsAwarded: {
        type: Boolean,
        default: false
      },
      pointsEarned: {
        type: Number,
        default: 0
      }
    },
    shareTokens: [{
      token: {
        type: String,
        required: true
      },
      createdAt: {
        type: Date,
        default: Date.now
      },
      expiresAt: {
        type: Date,
        required: true
      }
    }],
    modificationHistory: [{
      modifiedAt: {
        type: Date,
        default: Date.now
      },
      modifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      changes: [String]
    }]
  },
  {
    timestamps: true
  }
);

// Generate unique booking number before saving
BookingSchema.pre<IBooking>('save', async function (next) {
  if (!this.bookingNumber) {
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    this.bookingNumber = `RF${timestamp}${random}`;
  }

  // Add initial status to timeline
  if (this.isNew) {
    this.timeline = this.timeline || [];
    this.timeline.push({
      status: this.status,
      timestamp: new Date(),
      note: 'Booking created'
    });
  }

  next();
});

// Index for efficient queries
BookingSchema.index({ passengerId: 1, createdAt: -1 });
BookingSchema.index({ ownerId: 1, createdAt: -1 });
BookingSchema.index({ carId: 1, createdAt: -1 });
BookingSchema.index({ status: 1 });

export default mongoose.model<IBooking>('Booking', BookingSchema);
