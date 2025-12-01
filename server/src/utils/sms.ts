import twilio from 'twilio';
import { logger } from './logger';

// SMS Templates
const SMS_TEMPLATES = {
  bookingConfirmation: (data: { bookingId: string; carName: string; pickupDate: string }) => 
    `RideFleet: Your booking #${data.bookingId.slice(-6).toUpperCase()} for ${data.carName} is confirmed! Pickup: ${data.pickupDate}. Track your trip at ridefleet.com`,
  
  bookingRequest: (data: { passengerName: string; carName: string }) =>
    `RideFleet: New booking request from ${data.passengerName} for your ${data.carName}. Login to approve/reject.`,
  
  bookingCancelled: (data: { bookingId: string; reason?: string }) =>
    `RideFleet: Booking #${data.bookingId.slice(-6).toUpperCase()} has been cancelled. ${data.reason ? 'Reason: ' + data.reason : ''}`,
  
  tripStarted: (data: { carName: string; driverName?: string }) =>
    `RideFleet: Your trip has started! ${data.driverName ? `Driver: ${data.driverName}` : ''} Vehicle: ${data.carName}. Have a safe journey!`,
  
  tripCompleted: (data: { amount: number; bookingId: string }) =>
    `RideFleet: Trip completed! Total: ₹${data.amount}. Booking #${data.bookingId.slice(-6).toUpperCase()}. Rate your experience at ridefleet.com`,
  
  paymentReceived: (data: { amount: number; bookingId: string }) =>
    `RideFleet: Payment of ₹${data.amount} received for booking #${data.bookingId.slice(-6).toUpperCase()}. Thank you!`,
  
  driverArriving: (data: { minutes: number; carName: string }) =>
    `RideFleet: Your driver is ${data.minutes} minutes away. Look out for ${data.carName}.`,
  
  reminderUpcoming: (data: { carName: string; pickupDate: string }) =>
    `RideFleet Reminder: Your trip with ${data.carName} is scheduled for ${data.pickupDate}. Be ready!`,
  
  otpVerification: (data: { otp: string }) =>
    `RideFleet: Your verification OTP is ${data.otp}. Valid for 10 minutes. Do not share with anyone.`,
};

type SMSTemplate = keyof typeof SMS_TEMPLATES;

class SMSService {
  private client: twilio.Twilio | null = null;
  private fromNumber: string = '';
  private isInitialized: boolean = false;

  constructor() {
    this.initialize();
  }

  private initialize() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !fromNumber) {
      logger.warn('Twilio credentials not configured. SMS service will be disabled.');
      this.isInitialized = false;
      return;
    }

    try {
      this.client = twilio(accountSid, authToken);
      this.fromNumber = fromNumber;
      this.isInitialized = true;
      logger.info('SMS service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize SMS service:', error);
      this.isInitialized = false;
    }
  }

  // Format phone number to E.164 format for India
  private formatPhoneNumber(phone: string): string {
    // Remove all non-digit characters
    let cleaned = phone.replace(/\D/g, '');
    
    // If starts with 0, remove it
    if (cleaned.startsWith('0')) {
      cleaned = cleaned.substring(1);
    }
    
    // If it's 10 digits, add India country code
    if (cleaned.length === 10) {
      return `+91${cleaned}`;
    }
    
    // If it already has country code
    if (cleaned.length === 12 && cleaned.startsWith('91')) {
      return `+${cleaned}`;
    }
    
    // Return as is with + prefix if not matching patterns
    return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
  }

  // Send raw SMS
  async sendSMS(to: string, message: string): Promise<boolean> {
    if (!this.isInitialized || !this.client) {
      logger.warn('SMS service not initialized, skipping SMS');
      return false;
    }

    try {
      const formattedNumber = this.formatPhoneNumber(to);
      
      const result = await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: formattedNumber,
      });

      logger.info(`SMS sent successfully to ${formattedNumber}. SID: ${result.sid}`);
      return true;
    } catch (error: any) {
      logger.error(`Failed to send SMS to ${to}:`, error.message);
      return false;
    }
  }

  // Send templated SMS
  async sendTemplate(
    to: string,
    template: SMSTemplate,
    data: any
  ): Promise<boolean> {
    const templateFn = SMS_TEMPLATES[template];
    const message = templateFn(data);
    return this.sendSMS(to, message);
  }

  // Booking Confirmation SMS to passenger
  async sendBookingConfirmation(
    phone: string,
    bookingId: string,
    carName: string,
    pickupDate: string
  ): Promise<boolean> {
    return this.sendTemplate(phone, 'bookingConfirmation', {
      bookingId,
      carName,
      pickupDate,
    });
  }

  // New Booking Request SMS to owner
  async sendBookingRequest(
    phone: string,
    passengerName: string,
    carName: string
  ): Promise<boolean> {
    return this.sendTemplate(phone, 'bookingRequest', {
      passengerName,
      carName,
    });
  }

  // Booking Cancelled SMS
  async sendBookingCancelled(
    phone: string,
    bookingId: string,
    reason?: string
  ): Promise<boolean> {
    return this.sendTemplate(phone, 'bookingCancelled', {
      bookingId,
      reason,
    });
  }

  // Trip Started SMS to passenger
  async sendTripStarted(
    phone: string,
    carName: string,
    driverName?: string
  ): Promise<boolean> {
    return this.sendTemplate(phone, 'tripStarted', {
      carName,
      driverName,
    });
  }

  // Trip Completed SMS to passenger
  async sendTripCompleted(
    phone: string,
    amount: number,
    bookingId: string
  ): Promise<boolean> {
    return this.sendTemplate(phone, 'tripCompleted', {
      amount,
      bookingId,
    });
  }

  // Payment Received SMS
  async sendPaymentReceived(
    phone: string,
    amount: number,
    bookingId: string
  ): Promise<boolean> {
    return this.sendTemplate(phone, 'paymentReceived', {
      amount,
      bookingId,
    });
  }

  // Driver Arriving SMS
  async sendDriverArriving(
    phone: string,
    minutes: number,
    carName: string
  ): Promise<boolean> {
    return this.sendTemplate(phone, 'driverArriving', {
      minutes,
      carName,
    });
  }

  // Upcoming Trip Reminder SMS
  async sendReminderUpcoming(
    phone: string,
    carName: string,
    pickupDate: string
  ): Promise<boolean> {
    return this.sendTemplate(phone, 'reminderUpcoming', {
      carName,
      pickupDate,
    });
  }

  // OTP Verification SMS
  async sendOTP(phone: string, otp: string): Promise<boolean> {
    return this.sendTemplate(phone, 'otpVerification', { otp });
  }

  // Check if service is available
  isAvailable(): boolean {
    return this.isInitialized;
  }
}

// Export singleton instance
export const smsService = new SMSService();
