import nodemailer from 'nodemailer';
import { logger } from './logger';

// Email configuration interface
interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

// Create reusable transporter
let transporter: nodemailer.Transporter | null = null;

const getTransporter = (): nodemailer.Transporter | null => {
  if (transporter) return transporter;

  const emailConfig: EmailConfig = {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
  };

  // Check if email is configured
  if (!emailConfig.auth.user || !emailConfig.auth.pass) {
    logger.warn('Email service not configured. Set SMTP_USER and SMTP_PASS in environment variables.');
    return null;
  }

  transporter = nodemailer.createTransport(emailConfig);
  return transporter;
};

// Format currency
const formatCurrency = (amount: number): string => {
  return `₹${amount.toLocaleString('en-IN')}`;
};

// Format date
const formatDateTime = (date: Date): string => {
  return new Date(date).toLocaleString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// Base email template
const baseTemplate = (content: string, title: string): string => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f5f5f5; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; }
    .header h1 { color: #ffffff; margin: 0; font-size: 28px; }
    .header p { color: rgba(255,255,255,0.9); margin: 5px 0 0; }
    .content { padding: 30px; }
    .footer { background: #f8f9fa; padding: 20px; text-align: center; border-top: 1px solid #e9ecef; }
    .footer p { color: #6c757d; margin: 5px 0; font-size: 12px; }
    .btn { display: inline-block; padding: 12px 30px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff !important; text-decoration: none; border-radius: 5px; font-weight: bold; }
    .info-box { background: #f8f9fa; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .info-row { padding: 8px 0; border-bottom: 1px solid #e9ecef; }
    .info-row:last-child { border-bottom: none; }
    .info-label { color: #6c757d; display: inline-block; width: 140px; }
    .info-value { color: #333; font-weight: 500; }
    .amount-box { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0; }
    .amount-box h2 { margin: 0; font-size: 32px; }
    .amount-box p { margin: 5px 0 0; opacity: 0.9; }
    .success-box { background: #28a745; }
    .danger-box { background: #dc3545; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🚗 RideFleet</h1>
      <p>Your Journey, Your Way</p>
    </div>
    <div class="content">
      ${content}
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} RideFleet. All rights reserved.</p>
      <p>For support, contact us at support@ridefleet.com</p>
      <p>This is an automated email. Please do not reply.</p>
    </div>
  </div>
</body>
</html>
`;

// ============== EMAIL SERVICE CLASS ==============
class EmailService {
  // Send booking confirmation email to passenger
  async sendBookingConfirmationEmail(
    email: string,
    data: {
      passengerName: string;
      bookingNumber: string;
      carName: string;
      pickupDate: Date;
      pickupLocation: string;
      dropLocation: string;
      totalAmount: number;
      advanceAmount: number;
      status?: string;
    }
  ): Promise<boolean> {
    const transport = getTransporter();
    if (!transport) return false;

    const content = `
      <h2 style="color: #333; margin-bottom: 10px;">Booking ${data.status || 'Confirmed'}! 🎉</h2>
      <p style="color: #666;">Hi ${data.passengerName},</p>
      <p style="color: #666;">Great news! Your booking has been ${data.status?.toLowerCase() || 'confirmed'}.</p>
      
      <div class="amount-box">
        <p>Booking Number</p>
        <h2>${data.bookingNumber}</h2>
      </div>

      <div class="info-box">
        <h3 style="margin-top: 0; color: #333;">🚗 Trip Details</h3>
        <div class="info-row">
          <span class="info-label">Car</span>
          <span class="info-value">${data.carName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Pickup</span>
          <span class="info-value">${data.pickupLocation}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Drop</span>
          <span class="info-value">${data.dropLocation}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Date & Time</span>
          <span class="info-value">${formatDateTime(data.pickupDate)}</span>
        </div>
      </div>

      <div class="info-box">
        <h3 style="margin-top: 0; color: #333;">💰 Payment Summary</h3>
        <div class="info-row">
          <span class="info-label">Total Amount</span>
          <span class="info-value" style="font-size: 18px; color: #667eea;">${formatCurrency(data.totalAmount)}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Advance</span>
          <span class="info-value" style="color: #28a745;">${formatCurrency(data.advanceAmount)}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Remaining</span>
          <span class="info-value" style="color: #dc3545;">${formatCurrency(data.totalAmount - data.advanceAmount)}</span>
        </div>
      </div>

      <p style="color: #666;">The car owner will contact you before the trip. Have a safe journey!</p>
      
      <div style="text-align: center; margin-top: 30px;">
        <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/passenger/dashboard" class="btn">View Booking</a>
      </div>
    `;

    try {
      await transport.sendMail({
        from: `"RideFleet" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `✅ Booking Confirmed - ${data.bookingNumber}`,
        html: baseTemplate(content, 'Booking Confirmed - RideFleet'),
      });
      logger.info(`Booking confirmation email sent to ${email}`);
      return true;
    } catch (error) {
      logger.error('Failed to send booking confirmation email:', error);
      return false;
    }
  }

  // Send booking cancelled email
  async sendBookingCancelledEmail(
    email: string,
    data: {
      userName: string;
      bookingNumber: string;
      carName: string;
      pickupDate: Date;
      reason: string;
      refundAmount: number;
      cancelledBy: string;
    }
  ): Promise<boolean> {
    const transport = getTransporter();
    if (!transport) return false;

    const content = `
      <h2 style="color: #dc3545; margin-bottom: 10px;">Booking Cancelled ❌</h2>
      <p style="color: #666;">Hi ${data.userName},</p>
      <p style="color: #666;">Your booking has been cancelled.</p>
      
      <div style="background: #f8d7da; padding: 15px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; color: #721c24;"><strong>Cancelled by:</strong> ${data.cancelledBy}</p>
        <p style="margin: 5px 0 0; color: #721c24;"><strong>Reason:</strong> ${data.reason}</p>
      </div>

      <div class="info-box">
        <h3 style="margin-top: 0; color: #333;">📋 Booking Details</h3>
        <div class="info-row">
          <span class="info-label">Booking Number</span>
          <span class="info-value">${data.bookingNumber}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Car</span>
          <span class="info-value">${data.carName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Scheduled Date</span>
          <span class="info-value">${formatDateTime(data.pickupDate)}</span>
        </div>
      </div>

      ${data.refundAmount > 0 ? `
      <div class="amount-box success-box">
        <p>Refund Amount</p>
        <h2>${formatCurrency(data.refundAmount)}</h2>
        <p style="font-size: 12px;">Will be credited within 5-7 business days</p>
      </div>
      ` : ''}

      <p style="color: #666;">We're sorry for any inconvenience. Hope to serve you again soon!</p>
      
      <div style="text-align: center; margin-top: 30px;">
        <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/cars" class="btn">Book Another Ride</a>
      </div>
    `;

    try {
      await transport.sendMail({
        from: `"RideFleet" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `❌ Booking Cancelled - ${data.bookingNumber}`,
        html: baseTemplate(content, 'Booking Cancelled - RideFleet'),
      });
      logger.info(`Booking cancellation email sent to ${email}`);
      return true;
    } catch (error) {
      logger.error('Failed to send booking cancellation email:', error);
      return false;
    }
  }

  // Send trip started email
  async sendTripStartedEmail(
    email: string,
    data: {
      passengerName: string;
      bookingNumber: string;
      carName: string;
      driverName: string;
      driverPhone: string;
      pickupLocation: string;
      dropLocation: string;
    }
  ): Promise<boolean> {
    const transport = getTransporter();
    if (!transport) return false;

    const content = `
      <h2 style="color: #28a745; margin-bottom: 10px;">Your Trip Has Started! 🚗</h2>
      <p style="color: #666;">Hi ${data.passengerName},</p>
      <p style="color: #666;">Your trip is now in progress. Have a safe journey!</p>
      
      <div class="amount-box success-box">
        <p>Trip Status</p>
        <h2>IN PROGRESS</h2>
      </div>

      <div class="info-box">
        <h3 style="margin-top: 0; color: #333;">📍 Trip Details</h3>
        <div class="info-row">
          <span class="info-label">Booking Number</span>
          <span class="info-value">${data.bookingNumber}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Car</span>
          <span class="info-value">${data.carName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Route</span>
          <span class="info-value">${data.pickupLocation} → ${data.dropLocation}</span>
        </div>
      </div>

      <div class="info-box">
        <h3 style="margin-top: 0; color: #333;">👤 Driver Details</h3>
        <div class="info-row">
          <span class="info-label">Driver Name</span>
          <span class="info-value">${data.driverName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Phone</span>
          <span class="info-value">${data.driverPhone}</span>
        </div>
      </div>

      <p style="color: #666;">You can track your trip in real-time using the app.</p>
      
      <div style="text-align: center; margin-top: 30px;">
        <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/tracking/${data.bookingNumber}" class="btn">Track Trip</a>
      </div>
    `;

    try {
      await transport.sendMail({
        from: `"RideFleet" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `🚗 Trip Started - ${data.bookingNumber}`,
        html: baseTemplate(content, 'Trip Started - RideFleet'),
      });
      logger.info(`Trip started email sent to ${email}`);
      return true;
    } catch (error) {
      logger.error('Failed to send trip started email:', error);
      return false;
    }
  }

  // Send trip completed email
  async sendTripCompletedEmail(
    email: string,
    data: {
      passengerName: string;
      bookingNumber: string;
      carName: string;
      totalAmount: number;
      tripDate: Date;
      bookingId: string;
    }
  ): Promise<boolean> {
    const transport = getTransporter();
    if (!transport) return false;

    const content = `
      <h2 style="color: #667eea; margin-bottom: 10px;">Trip Completed! 🎉</h2>
      <p style="color: #666;">Hi ${data.passengerName},</p>
      <p style="color: #666;">Thank you for traveling with RideFleet! Your trip has been completed successfully.</p>
      
      <div class="amount-box">
        <p>Trip Completed</p>
        <h2>✓ ${data.bookingNumber}</h2>
      </div>

      <div class="info-box">
        <h3 style="margin-top: 0; color: #333;">📋 Trip Summary</h3>
        <div class="info-row">
          <span class="info-label">Car</span>
          <span class="info-value">${data.carName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Trip Date</span>
          <span class="info-value">${formatDateTime(data.tripDate)}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Total Paid</span>
          <span class="info-value" style="color: #28a745; font-weight: bold;">${formatCurrency(data.totalAmount)}</span>
        </div>
      </div>

      <div style="background: #fff3cd; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
        <p style="margin: 0; color: #856404; font-size: 16px;">⭐ Rate Your Experience ⭐</p>
        <p style="margin: 10px 0 0; color: #856404;">Your feedback helps us improve!</p>
      </div>

      <p style="color: #666;">We hope you had a great experience. See you on your next journey!</p>
      
      <div style="text-align: center; margin-top: 30px;">
        <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/passenger/dashboard" class="btn">Rate Trip & Download Invoice</a>
      </div>
    `;

    try {
      await transport.sendMail({
        from: `"RideFleet" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `🎉 Trip Completed - ${data.bookingNumber}`,
        html: baseTemplate(content, 'Trip Completed - RideFleet'),
      });
      logger.info(`Trip completed email sent to ${email}`);
      return true;
    } catch (error) {
      logger.error('Failed to send trip completed email:', error);
      return false;
    }
  }

  // Send payment receipt email
  async sendPaymentReceiptEmail(
    email: string,
    data: {
      passengerName: string;
      bookingNumber: string;
      carName: string;
      amount: number;
      paymentType: string;
      transactionId: string;
      paymentDate: Date;
      paymentMethod: string;
    }
  ): Promise<boolean> {
    const transport = getTransporter();
    if (!transport) return false;

    const content = `
      <h2 style="color: #28a745; margin-bottom: 10px;">Payment Successful! ✓</h2>
      <p style="color: #666;">Hi ${data.passengerName},</p>
      <p style="color: #666;">Your payment has been processed successfully.</p>
      
      <div class="amount-box success-box">
        <p>Amount Paid</p>
        <h2>${formatCurrency(data.amount)}</h2>
        <p style="font-size: 14px;">${data.paymentType}</p>
      </div>

      <div class="info-box">
        <h3 style="margin-top: 0; color: #333;">💳 Payment Details</h3>
        <div class="info-row">
          <span class="info-label">Transaction ID</span>
          <span class="info-value">${data.transactionId}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Payment Method</span>
          <span class="info-value">${data.paymentMethod.toUpperCase()}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Booking Number</span>
          <span class="info-value">${data.bookingNumber}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Car</span>
          <span class="info-value">${data.carName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Date</span>
          <span class="info-value">${formatDateTime(data.paymentDate)}</span>
        </div>
      </div>

      <p style="color: #666;">This is your payment receipt. You can download a detailed invoice from your dashboard.</p>
      
      <div style="text-align: center; margin-top: 30px;">
        <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/passenger/dashboard" class="btn">View Booking</a>
      </div>
    `;

    try {
      await transport.sendMail({
        from: `"RideFleet" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `💳 Payment Receipt - ${formatCurrency(data.amount)}`,
        html: baseTemplate(content, 'Payment Receipt - RideFleet'),
      });
      logger.info(`Payment receipt email sent to ${email}`);
      return true;
    } catch (error) {
      logger.error('Failed to send payment receipt email:', error);
      return false;
    }
  }

  // Send trip reminder email (24 hours before)
  async sendTripReminderEmail(
    email: string,
    data: {
      passengerName: string;
      bookingNumber: string;
      carName: string;
      pickupDate: Date;
      pickupLocation: string;
      dropLocation: string;
      driverName?: string;
      driverPhone?: string;
    }
  ): Promise<boolean> {
    const transport = getTransporter();
    if (!transport) return false;

    const content = `
      <h2 style="color: #667eea; margin-bottom: 10px;">Trip Reminder! ⏰</h2>
      <p style="color: #666;">Hi ${data.passengerName},</p>
      <p style="color: #666;">This is a reminder that your trip is scheduled for tomorrow!</p>
      
      <div class="amount-box">
        <p>Your Trip Is Tomorrow</p>
        <h2>${data.bookingNumber}</h2>
      </div>

      <div class="info-box">
        <h3 style="margin-top: 0; color: #333;">📍 Trip Details</h3>
        <div class="info-row">
          <span class="info-label">Car</span>
          <span class="info-value">${data.carName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Pickup</span>
          <span class="info-value">${data.pickupLocation}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Drop</span>
          <span class="info-value">${data.dropLocation}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Date & Time</span>
          <span class="info-value">${formatDateTime(data.pickupDate)}</span>
        </div>
      </div>

      ${data.driverName ? `
      <div class="info-box">
        <h3 style="margin-top: 0; color: #333;">👤 Driver Details</h3>
        <div class="info-row">
          <span class="info-label">Driver Name</span>
          <span class="info-value">${data.driverName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Phone</span>
          <span class="info-value">${data.driverPhone || 'N/A'}</span>
        </div>
      </div>
      ` : ''}

      <p style="color: #666;">Please be ready at the pickup location on time. Have a great trip!</p>
      
      <div style="text-align: center; margin-top: 30px;">
        <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/passenger/dashboard" class="btn">View Booking</a>
      </div>
    `;

    try {
      await transport.sendMail({
        from: `"RideFleet" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `⏰ Trip Reminder - Tomorrow - ${data.bookingNumber}`,
        html: baseTemplate(content, 'Trip Reminder - RideFleet'),
      });
      logger.info(`Trip reminder email sent to ${email}`);
      return true;
    } catch (error) {
      logger.error('Failed to send trip reminder email:', error);
      return false;
    }
  }

  // Send custom email (for SOS alerts, etc.)
  async sendCustomEmail(options: {
    to: string;
    subject: string;
    html: string;
    text?: string;
  }): Promise<boolean> {
    const transport = getTransporter();
    if (!transport) {
      logger.warn('Email service not configured, skipping email');
      return false;
    }

    try {
      await transport.sendMail({
        from: `"RideFleet" <${process.env.SMTP_USER}>`,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });
      logger.info(`Custom email sent to ${options.to}`);
      return true;
    } catch (error) {
      logger.error('Failed to send custom email:', error);
      return false;
    }
  }

  // Test email connection
  async testConnection(): Promise<boolean> {
    const transport = getTransporter();
    if (!transport) {
      logger.warn('Email service not configured');
      return false;
    }

    try {
      await transport.verify();
      logger.info('Email service connected successfully');
      return true;
    } catch (error) {
      logger.error('Email service connection failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const emailService = new EmailService();
export default emailService;
