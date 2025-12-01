import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import SOS, { ISOS } from '../models/SOS.model';
import Booking from '../models/Booking.model';
import User from '../models/User.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';
import { smsService } from '../utils/sms';
import { emailService } from '../utils/email';
import { socketService } from '../config/socket';
import { logger } from '../utils/logger';

/**
 * @route   POST /api/sos
 * @desc    Trigger SOS alert
 * @access  Private (Passenger during active trip)
 */
export const triggerSOS = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { bookingId, location, type, description } = req.body;

    if (!bookingId || !location || !location.lat || !location.lng) {
      throw new AppError('Booking ID and location are required', 400);
    }

    // Get booking details
    const booking = await Booking.findById(bookingId)
      .populate('passengerId', 'email phone profile')
      .populate('ownerId', 'email phone profile')
      .populate('carId', 'make model registrationNumber');

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    // Verify the user is the passenger of this booking
    if (booking.passengerId._id.toString() !== req.user?.id) {
      throw new AppError('Only the passenger can trigger SOS for this booking', 403);
    }

    // Verify booking is in an active state
    if (!['confirmed', 'in-progress'].includes(booking.status)) {
      throw new AppError('SOS can only be triggered for active trips', 400);
    }

    // Check for existing active SOS for this booking
    const existingSOS = await SOS.findOne({
      bookingId,
      status: { $in: ['active', 'responding'] },
    });

    if (existingSOS) {
      throw new AppError('An active SOS alert already exists for this booking', 400);
    }

    // Create SOS alert
    const sos = await SOS.create({
      bookingId,
      passengerId: booking.passengerId._id,
      ownerId: booking.ownerId._id,
      driverId: booking.assignedDriverId,
      location,
      type: type || 'other',
      description,
      priority: type === 'accident' || type === 'medical' ? 'critical' : 'high',
    });

    // Get emergency contacts from passenger profile
    const passenger = await User.findById(booking.passengerId._id);
    const emergencyContacts = passenger?.emergencyContacts || [];

    // Send notifications
    const notifiedContacts: ISOS['notifiedContacts'] = [];

    // 1. Notify emergency contacts via SMS
    for (const contact of emergencyContacts) {
      if (contact.phone) {
        try {
          const message = `🚨 EMERGENCY ALERT: ${passenger?.profile?.firstName || 'Your contact'} has triggered an SOS alert during their trip. Location: https://maps.google.com/?q=${location.lat},${location.lng}. Please contact them immediately or call emergency services.`;
          await smsService.sendSMS(contact.phone, message);
          notifiedContacts.push({
            name: contact.name || 'Emergency Contact',
            phone: contact.phone,
            notifiedAt: new Date(),
            method: 'sms',
          });
        } catch (err) {
          logger.error(`Failed to send SOS SMS to ${contact.phone}:`, err);
        }
      }
    }

    // 2. Notify car owner
    const owner = booking.ownerId as any;
    if (owner?.phone) {
      try {
        const ownerMessage = `🚨 EMERGENCY: Passenger ${passenger?.profile?.firstName || ''} has triggered SOS for booking #${booking._id.toString().slice(-6)}. Type: ${type || 'Emergency'}. Location: https://maps.google.com/?q=${location.lat},${location.lng}. Please respond immediately.`;
        await smsService.sendSMS(owner.phone, ownerMessage);
        notifiedContacts.push({
          name: owner.profile?.firstName || 'Car Owner',
          phone: owner.phone,
          notifiedAt: new Date(),
          method: 'sms',
        });
      } catch (err) {
        logger.error('Failed to send SOS SMS to owner:', err);
      }
    }

    // 3. Notify admin via email and socket
    try {
      const admins = await User.find({ role: 'admin' }).select('email');
      const adminEmails = admins.map((a) => a.email).filter(Boolean);

      if (adminEmails.length > 0) {
        await emailService.sendCustomEmail({
          to: adminEmails.join(','),
          subject: `🚨 URGENT: SOS Alert - Booking #${booking._id.toString().slice(-6)}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #d32f2f;">🚨 Emergency SOS Alert</h2>
              <p>A passenger has triggered an emergency SOS alert.</p>
              
              <div style="background: #fff3e0; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <h3 style="margin: 0 0 10px 0;">Alert Details</h3>
                <p><strong>Type:</strong> ${type || 'Emergency'}</p>
                <p><strong>Priority:</strong> ${sos.priority.toUpperCase()}</p>
                <p><strong>Time:</strong> ${new Date().toLocaleString('en-IN')}</p>
                ${description ? `<p><strong>Description:</strong> ${description}</p>` : ''}
              </div>
              
              <div style="background: #e3f2fd; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <h3 style="margin: 0 0 10px 0;">Passenger Details</h3>
                <p><strong>Name:</strong> ${passenger?.profile?.firstName || ''} ${passenger?.profile?.lastName || ''}</p>
                <p><strong>Phone:</strong> ${passenger?.phone || 'N/A'}</p>
                <p><strong>Email:</strong> ${passenger?.email || 'N/A'}</p>
              </div>
              
              <div style="background: #e8f5e9; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <h3 style="margin: 0 0 10px 0;">Trip Details</h3>
                <p><strong>Booking ID:</strong> ${booking._id}</p>
                <p><strong>Car:</strong> ${(booking.carId as any)?.make} ${(booking.carId as any)?.model}</p>
                <p><strong>Registration:</strong> ${(booking.carId as any)?.registrationNumber}</p>
              </div>
              
              <div style="background: #ffebee; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <h3 style="margin: 0 0 10px 0;">📍 Location</h3>
                <p><a href="https://maps.google.com/?q=${location.lat},${location.lng}" style="color: #1976d2;">View on Google Maps</a></p>
                <p>Coordinates: ${location.lat}, ${location.lng}</p>
                ${location.address ? `<p>Address: ${location.address}</p>` : ''}
              </div>
              
              <p style="color: #d32f2f; font-weight: bold;">Please take immediate action!</p>
            </div>
          `,
        });
        sos.adminNotified = true;
      }
    } catch (err) {
      logger.error('Failed to send SOS email to admin:', err);
    }

    // Update SOS with notified contacts
    sos.notifiedContacts = notifiedContacts;
    await sos.save();

    // 4. Send real-time notification via Socket.io
    const io = socketService.getIO();
    if (io) {
      // Notify admin room
      io.to('admin-room').emit('sos_alert', {
        sosId: sos._id,
        bookingId,
        type: sos.type,
        priority: sos.priority,
        location,
        passenger: {
          name: `${passenger?.profile?.firstName || ''} ${passenger?.profile?.lastName || ''}`.trim(),
          phone: passenger?.phone,
        },
        createdAt: sos.createdAt,
      });

      // Notify owner
      io.to(`user-${booking.ownerId._id}`).emit('sos_alert', {
        sosId: sos._id,
        bookingId,
        message: 'Emergency SOS triggered by passenger',
        type: sos.type,
        location,
      });
    }

    logger.warn(`SOS Alert triggered - Booking: ${bookingId}, Type: ${type}, Location: ${location.lat},${location.lng}`);

    res.status(201).json({
      success: true,
      message: 'SOS alert sent successfully. Help is on the way.',
      data: {
        sosId: sos._id,
        status: sos.status,
        contactsNotified: notifiedContacts.length,
        adminNotified: sos.adminNotified,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/sos/:bookingId/status
 * @desc    Get SOS status for a booking
 * @access  Private
 */
export const getSOSStatus = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { bookingId } = req.params;

    const sos = await SOS.findOne({ bookingId })
      .sort({ createdAt: -1 })
      .populate('resolvedBy', 'profile.firstName profile.lastName');

    if (!sos) {
      res.status(200).json({
        success: true,
        data: null,
        message: 'No SOS alert found for this booking',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: sos,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   PUT /api/sos/:id/resolve
 * @desc    Resolve an SOS alert (Admin/Owner)
 * @access  Private (Admin or Owner)
 */
export const resolveSOS = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, resolutionNotes } = req.body;

    const sos = await SOS.findById(id);
    if (!sos) {
      throw new AppError('SOS alert not found', 404);
    }

    // Check authorization
    const isAdmin = req.user?.role === 'admin';
    const isOwner = sos.ownerId.toString() === req.user?.id;

    if (!isAdmin && !isOwner) {
      throw new AppError('Not authorized to resolve this SOS', 403);
    }

    if (sos.status === 'resolved' || sos.status === 'false-alarm') {
      throw new AppError('This SOS has already been resolved', 400);
    }

    sos.status = status || 'resolved';
    sos.resolvedAt = new Date();
    sos.resolvedBy = new mongoose.Types.ObjectId(req.user?.id);
    sos.resolutionNotes = resolutionNotes;

    await sos.save();

    // Notify passenger that SOS was resolved
    const io = socketService.getIO();
    if (io) {
      io.to(`user-${sos.passengerId}`).emit('sos_resolved', {
        sosId: sos._id,
        status: sos.status,
        message: status === 'false-alarm' 
          ? 'SOS alert marked as false alarm'
          : 'Your SOS alert has been resolved. Stay safe!',
      });
    }

    res.status(200).json({
      success: true,
      message: 'SOS alert resolved',
      data: sos,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/sos/active
 * @desc    Get all active SOS alerts (Admin only)
 * @access  Private (Admin)
 */
export const getActiveSOSAlerts = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const alerts = await SOS.find({ status: { $in: ['active', 'responding'] } })
      .populate('passengerId', 'email phone profile')
      .populate('ownerId', 'email phone profile')
      .populate('bookingId', 'tripDetails status')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: alerts.length,
      data: alerts,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/sos/history
 * @desc    Get SOS history (Admin only)
 * @access  Private (Admin)
 */
export const getSOSHistory = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const { page = 1, limit = 20, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const query: any = {};
    if (status) {
      query.status = status;
    }

    const [alerts, total] = await Promise.all([
      SOS.find(query)
        .populate('passengerId', 'email phone profile')
        .populate('ownerId', 'email phone profile')
        .populate('bookingId', 'tripDetails status')
        .populate('resolvedBy', 'profile.firstName profile.lastName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      SOS.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      count: alerts.length,
      total,
      pages: Math.ceil(total / Number(limit)),
      currentPage: Number(page),
      data: alerts,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   PUT /api/sos/:id/status
 * @desc    Update SOS status (Admin)
 * @access  Private (Admin)
 */
export const updateSOSStatus = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const { id } = req.params;
    const { status, notes } = req.body;

    const sos = await SOS.findById(id);
    if (!sos) {
      throw new AppError('SOS alert not found', 404);
    }

    sos.status = status;
    if (status === 'resolved' || status === 'false-alarm') {
      sos.resolvedAt = new Date();
      sos.resolvedBy = new mongoose.Types.ObjectId(req.user?.id);
    }
    if (notes) {
      sos.resolutionNotes = notes;
    }

    await sos.save();

    // Notify relevant parties
    const io = socketService.getIO();
    if (io) {
      io.to(`user-${sos.passengerId}`).emit('sos_status_update', {
        sosId: sos._id,
        status: sos.status,
      });
    }

    res.status(200).json({
      success: true,
      message: 'SOS status updated',
      data: sos,
    });
  } catch (error) {
    next(error);
  }
};
