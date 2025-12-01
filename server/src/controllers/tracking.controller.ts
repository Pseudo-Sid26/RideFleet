import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.model';
import { socketService } from '../config/socket';
import { logger } from '../utils/logger';

interface AuthRequest extends Request {
  user?: {
    id: string;
    role: string;
  };
}

// Helper to validate ObjectId
const isValidObjectId = (id: string): boolean => {
  return mongoose.Types.ObjectId.isValid(id);
};

// @desc    Update driver location (called by owner/driver app)
// @route   PUT /api/tracking/:bookingId/location
// @access  Private (Owner only)
export const updateLocation = async (req: AuthRequest, res: Response): Promise<Response> => {
  try {
    const { bookingId } = req.params;
    const { latitude, longitude, speed, heading } = req.body;

    // Validate bookingId
    if (!isValidObjectId(bookingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid booking ID format',
      });
    }

    if (!latitude || !longitude) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required',
      });
    }

    // Validate coordinate ranges
    if (typeof latitude !== 'number' || latitude < -90 || latitude > 90) {
      return res.status(400).json({
        success: false,
        message: 'Invalid latitude value (must be between -90 and 90)',
      });
    }

    if (typeof longitude !== 'number' || longitude < -180 || longitude > 180) {
      return res.status(400).json({
        success: false,
        message: 'Invalid longitude value (must be between -180 and 180)',
      });
    }

    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Verify the user is the owner of this booking
    if (booking.ownerId.toString() !== req.user?.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this booking',
      });
    }

    // Only allow updates for in-progress bookings
    if (booking.status !== 'in-progress') {
      return res.status(400).json({
        success: false,
        message: 'Can only update location for in-progress trips',
      });
    }

    // Initialize tracking if not exists
    if (!booking.tracking) {
      booking.tracking = {
        liveLocation: {
          type: 'Point',
          coordinates: [0, 0],
        },
        lastUpdated: new Date(),
        speed: 0,
        heading: 0,
        driverStatus: 'not-started',
        routeHistory: [],
        distanceCovered: 0,
      };
    }

    // Calculate distance from last point (simple haversine)
    const lastCoords = booking.tracking.liveLocation.coordinates;
    const distanceIncrement = calculateDistance(
      lastCoords[1], lastCoords[0],
      latitude, longitude
    );

    // Update tracking data
    booking.tracking.liveLocation = {
      type: 'Point',
      coordinates: [longitude, latitude], // GeoJSON format: [lng, lat]
    };
    booking.tracking.lastUpdated = new Date();
    booking.tracking.speed = speed || 0;
    booking.tracking.heading = heading || 0;
    booking.tracking.distanceCovered = (booking.tracking.distanceCovered || 0) + distanceIncrement;

    // Add to route history (limit to last 100 points to avoid bloat)
    booking.tracking.routeHistory = booking.tracking.routeHistory || [];
    booking.tracking.routeHistory.push({
      coordinates: [longitude, latitude],
      timestamp: new Date(),
      speed: speed || 0,
    });

    // Keep only last 100 route points
    if (booking.tracking.routeHistory.length > 100) {
      booking.tracking.routeHistory = booking.tracking.routeHistory.slice(-100);
    }

    await booking.save();

    // Emit real-time location update via Socket.io
    const io = socketService.getIO();
    if (io) {
      io.to(`booking:${bookingId}`).emit('location_update', {
      bookingId,
      location: {
        latitude,
        longitude,
        speed: speed || 0,
        heading: heading || 0,
      },
      timestamp: new Date(),
      driverStatus: booking.tracking.driverStatus,
      distanceCovered: booking.tracking.distanceCovered,
    });

      // Also notify the passenger directly
      io.to(`user:${booking.passengerId}`).emit('location_update', {
        bookingId,
        location: {
          latitude,
          longitude,
          speed: speed || 0,
          heading: heading || 0,
        },
        timestamp: new Date(),
        driverStatus: booking.tracking.driverStatus,
        distanceCovered: booking.tracking.distanceCovered,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Location updated successfully',
      data: {
        location: booking.tracking.liveLocation,
        lastUpdated: booking.tracking.lastUpdated,
        distanceCovered: booking.tracking.distanceCovered,
      },
    });
  } catch (error) {
    logger.error('Update location error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error updating location',
    });
  }
};

// @desc    Update driver status (heading-to-pickup, at-pickup, on-trip, etc.)
// @route   PUT /api/tracking/:bookingId/status
// @access  Private (Owner only)
export const updateDriverStatus = async (req: AuthRequest, res: Response): Promise<Response> => {
  try {
    const { bookingId } = req.params;
    const { driverStatus, latitude, longitude } = req.body;

    // Validate bookingId
    if (!isValidObjectId(bookingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid booking ID format',
      });
    }

    const validStatuses = ['not-started', 'heading-to-pickup', 'at-pickup', 'on-trip', 'at-destination'];
    if (!driverStatus || !validStatuses.includes(driverStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid driver status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Verify the user is the owner
    if (booking.ownerId.toString() !== req.user?.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized',
      });
    }

    // Initialize tracking if needed
    if (!booking.tracking) {
      booking.tracking = {
        liveLocation: {
          type: 'Point',
          coordinates: latitude && longitude ? [longitude, latitude] : [0, 0],
        },
        lastUpdated: new Date(),
        speed: 0,
        heading: 0,
        driverStatus: 'not-started',
        routeHistory: [],
        distanceCovered: 0,
      };
    }

    booking.tracking.driverStatus = driverStatus;
    booking.tracking.lastUpdated = new Date();

    if (latitude && longitude) {
      booking.tracking.liveLocation = {
        type: 'Point',
        coordinates: [longitude, latitude],
      };
    }

    // Add timeline entry for status changes
    const statusMessages: Record<string, string> = {
      'heading-to-pickup': 'Driver is heading to pickup location',
      'at-pickup': 'Driver has arrived at pickup location',
      'on-trip': 'Trip has started',
      'at-destination': 'Arrived at destination',
    };

    if (statusMessages[driverStatus]) {
      booking.timeline.push({
        status: driverStatus,
        timestamp: new Date(),
        note: statusMessages[driverStatus],
      });
    }

    await booking.save();

    // Emit status update via Socket.io
    const io = socketService.getIO();
    const notification = {
      type: 'driver_status_update',
      title: 'Trip Update',
      message: statusMessages[driverStatus] || `Driver status: ${driverStatus}`,
      data: {
        bookingId,
        driverStatus,
        timestamp: new Date(),
      },
    };

    if (io) {
      io.to(`user:${booking.passengerId}`).emit('notification', notification);
      io.to(`booking:${bookingId}`).emit('driver_status_update', {
        bookingId,
        driverStatus,
        timestamp: new Date(),
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Driver status updated',
      data: {
        driverStatus: booking.tracking.driverStatus,
        lastUpdated: booking.tracking.lastUpdated,
      },
    });
  } catch (error) {
    logger.error('Update driver status error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error updating driver status',
    });
  }
};

// @desc    Get tracking data for a booking
// @route   GET /api/tracking/:bookingId
// @access  Private (Passenger or Owner)
export const getTrackingData = async (req: AuthRequest, res: Response): Promise<Response> => {
  try {
    const { bookingId } = req.params;

    // Validate bookingId
    if (!isValidObjectId(bookingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid booking ID format',
      });
    }

    const booking = await Booking.findById(bookingId)
      .populate('carId', 'details.make details.model details.registrationNumber images')
      .populate('ownerId', 'profile.firstName profile.lastName phone');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Verify user has access (passenger or owner)
    const userId = req.user?.id;
    if (
      booking.passengerId.toString() !== userId &&
      booking.ownerId.toString() !== userId &&
      req.user?.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this tracking data',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        tripDetails: {
          pickupLocation: booking.tripDetails.pickupLocation,
          dropLocation: booking.tripDetails.dropLocation,
          estimatedDistance: booking.tripDetails.estimatedDistance,
          estimatedDuration: booking.tripDetails.estimatedDuration,
        },
        driver: booking.driver,
        car: booking.carId,
        tracking: booking.tracking || {
          liveLocation: { coordinates: [0, 0] },
          driverStatus: 'not-started',
          speed: 0,
          distanceCovered: 0,
        },
        timeline: booking.timeline,
      },
    });
  } catch (error) {
    logger.error('Get tracking data error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error fetching tracking data',
    });
  }
};

// @desc    Get route history for a booking
// @route   GET /api/tracking/:bookingId/history
// @access  Private (Passenger or Owner)
export const getRouteHistory = async (req: AuthRequest, res: Response): Promise<Response> => {
  try {
    const { bookingId } = req.params;

    const booking = await Booking.findById(bookingId).select('tracking passengerId ownerId');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Verify user has access
    const userId = req.user?.id;
    if (
      booking.passengerId.toString() !== userId &&
      booking.ownerId.toString() !== userId &&
      req.user?.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        routeHistory: booking.tracking?.routeHistory || [],
        distanceCovered: booking.tracking?.distanceCovered || 0,
      },
    });
  } catch (error) {
    logger.error('Get route history error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error fetching route history',
    });
  }
};

// @desc    Join tracking room (for real-time updates)
// @route   POST /api/tracking/:bookingId/subscribe
// @access  Private (Passenger or Owner)
export const subscribeToTracking = async (req: AuthRequest, res: Response): Promise<Response> => {
  try {
    const { bookingId } = req.params;
    const { socketId } = req.body;

    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Verify user has access
    const userId = req.user?.id;
    if (
      booking.passengerId.toString() !== userId &&
      booking.ownerId.toString() !== userId
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized',
      });
    }

    // The client should join the room via socket
    // This endpoint just validates and returns success
    return res.status(200).json({
      success: true,
      message: 'Subscribed to tracking updates',
      data: {
        room: `booking:${bookingId}`,
      },
    });
  } catch (error) {
    logger.error('Subscribe to tracking error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error subscribing to tracking',
    });
  }
};

// Helper function to calculate distance between two points (Haversine formula)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}
