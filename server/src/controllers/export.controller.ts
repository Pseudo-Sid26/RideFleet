import { Response } from 'express';
import { Parser } from 'json2csv';
import * as ExcelJS from 'exceljs';
import Booking from '../models/Booking.model';
import Car from '../models/Car.model';
import User from '../models/User.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';

// Export bookings to CSV
export const exportBookingsCSV = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { startDate, endDate, status, type } = req.query;

    // Build query
    const query: any = {};

    // Filter by user role
    if (userRole === 'owner') {
      // Get owner's cars
      const ownerCars = await Car.find({ owner: userId }).select('_id');
      const carIds = ownerCars.map(c => c._id);
      query.car = { $in: carIds };
    } else if (userRole !== 'admin') {
      query.user = userId;
    }

    // Date filters
    if (startDate) {
      query.startDate = { $gte: new Date(startDate as string) };
    }
    if (endDate) {
      query.endDate = { ...query.endDate, $lte: new Date(endDate as string) };
    }

    // Status filter
    if (status && status !== 'all') {
      query.status = status;
    }

    const bookings = await Booking.find(query)
      .populate('user', 'name email phone')
      .populate('car', 'details.make details.model details.registrationNumber owner')
      .populate({
        path: 'car',
        populate: { path: 'owner', select: 'name email phone' }
      })
      .sort({ createdAt: -1 })
      .lean();

    // Transform data for CSV
    const csvData = bookings.map((booking: any) => ({
      'Booking ID': booking._id.toString(),
      'Status': booking.status,
      'Car': `${booking.car?.details?.make || ''} ${booking.car?.details?.model || ''}`,
      'Registration': booking.car?.details?.registrationNumber || '',
      'Renter Name': booking.user?.name || '',
      'Renter Email': booking.user?.email || '',
      'Renter Phone': booking.user?.phone || '',
      'Owner Name': booking.car?.owner?.name || '',
      'Owner Email': booking.car?.owner?.email || '',
      'Start Date': new Date(booking.startDate).toLocaleDateString(),
      'End Date': new Date(booking.endDate).toLocaleDateString(),
      'Pickup Location': booking.pickupLocation?.address || '',
      'Drop Location': booking.dropLocation?.address || '',
      'Trip Type': booking.tripType || '',
      'Base Amount': booking.pricing?.baseAmount || 0,
      'Driver Charges': booking.pricing?.driverCharges || 0,
      'GST': booking.pricing?.gst || 0,
      'Total Amount': booking.pricing?.totalAmount || 0,
      'Amount Paid': booking.pricing?.amountPaid || 0,
      'Payment Status': booking.paymentStatus || '',
      'Created At': new Date(booking.createdAt).toLocaleString(),
    }));

    const parser = new Parser();
    const csv = parser.parse(csvData);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=bookings_${Date.now()}.csv`);
    res.send(csv);
  } catch (error) {
    logger.error('Error exporting bookings CSV:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export bookings',
    });
  }
};

// Export bookings to Excel
export const exportBookingsExcel = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { startDate, endDate, status } = req.query;

    // Build query
    const query: any = {};

    // Filter by user role
    if (userRole === 'owner') {
      const ownerCars = await Car.find({ owner: userId }).select('_id');
      const carIds = ownerCars.map(c => c._id);
      query.car = { $in: carIds };
    } else if (userRole !== 'admin') {
      query.user = userId;
    }

    // Date filters
    if (startDate) {
      query.startDate = { $gte: new Date(startDate as string) };
    }
    if (endDate) {
      query.endDate = { ...query.endDate, $lte: new Date(endDate as string) };
    }

    if (status && status !== 'all') {
      query.status = status;
    }

    const bookings = await Booking.find(query)
      .populate('user', 'name email phone')
      .populate('car', 'details.make details.model details.registrationNumber owner')
      .populate({
        path: 'car',
        populate: { path: 'owner', select: 'name email phone' }
      })
      .sort({ createdAt: -1 })
      .lean();

    // Create workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'RideFleet';
    workbook.created = new Date();

    // Bookings sheet
    const sheet = workbook.addWorksheet('Bookings');

    // Define columns
    sheet.columns = [
      { header: 'Booking ID', key: 'bookingId', width: 25 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Car', key: 'car', width: 20 },
      { header: 'Registration', key: 'registration', width: 15 },
      { header: 'Renter Name', key: 'renterName', width: 20 },
      { header: 'Renter Email', key: 'renterEmail', width: 25 },
      { header: 'Renter Phone', key: 'renterPhone', width: 15 },
      { header: 'Owner Name', key: 'ownerName', width: 20 },
      { header: 'Start Date', key: 'startDate', width: 12 },
      { header: 'End Date', key: 'endDate', width: 12 },
      { header: 'Trip Type', key: 'tripType', width: 12 },
      { header: 'Base Amount', key: 'baseAmount', width: 12 },
      { header: 'Total Amount', key: 'totalAmount', width: 12 },
      { header: 'Amount Paid', key: 'amountPaid', width: 12 },
      { header: 'Payment Status', key: 'paymentStatus', width: 15 },
      { header: 'Created At', key: 'createdAt', width: 18 },
    ];

    // Style header row
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1976D2' },
    };
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

    // Add data rows
    bookings.forEach((booking: any) => {
      sheet.addRow({
        bookingId: booking._id.toString(),
        status: booking.status,
        car: `${booking.car?.details?.make || ''} ${booking.car?.details?.model || ''}`,
        registration: booking.car?.details?.registrationNumber || '',
        renterName: booking.user?.name || '',
        renterEmail: booking.user?.email || '',
        renterPhone: booking.user?.phone || '',
        ownerName: booking.car?.owner?.name || '',
        startDate: new Date(booking.startDate).toLocaleDateString(),
        endDate: new Date(booking.endDate).toLocaleDateString(),
        tripType: booking.tripType || '',
        baseAmount: booking.pricing?.baseAmount || 0,
        totalAmount: booking.pricing?.totalAmount || 0,
        amountPaid: booking.pricing?.amountPaid || 0,
        paymentStatus: booking.paymentStatus || '',
        createdAt: new Date(booking.createdAt).toLocaleString(),
      });
    });

    // Add summary at bottom
    sheet.addRow([]);
    sheet.addRow(['Summary']);
    sheet.addRow(['Total Bookings', bookings.length]);
    sheet.addRow(['Total Revenue', bookings.reduce((sum: number, b: any) => sum + (b.pricing?.totalAmount || 0), 0)]);
    sheet.addRow(['Total Collected', bookings.reduce((sum: number, b: any) => sum + (b.pricing?.amountPaid || 0), 0)]);

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer();

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=bookings_${Date.now()}.xlsx`);
    res.send(buffer);
  } catch (error) {
    logger.error('Error exporting bookings Excel:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export bookings',
    });
  }
};

// Export payments report
export const exportPaymentsCSV = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;
    const { startDate, endDate, paymentStatus } = req.query;

    // Build query
    const query: any = {};

    if (userRole === 'owner') {
      const ownerCars = await Car.find({ owner: userId }).select('_id');
      const carIds = ownerCars.map(c => c._id);
      query.car = { $in: carIds };
    } else if (userRole !== 'admin') {
      query.user = userId;
    }

    if (startDate) {
      query.createdAt = { $gte: new Date(startDate as string) };
    }
    if (endDate) {
      query.createdAt = { ...query.createdAt, $lte: new Date(endDate as string) };
    }

    if (paymentStatus && paymentStatus !== 'all') {
      query.paymentStatus = paymentStatus;
    }

    const bookings = await Booking.find(query)
      .populate('user', 'name email phone')
      .populate('car', 'details.make details.model details.registrationNumber')
      .sort({ createdAt: -1 })
      .lean();

    // Transform for payment report
    const csvData = bookings.map((booking: any) => ({
      'Booking ID': booking._id.toString(),
      'Car': `${booking.car?.details?.make || ''} ${booking.car?.details?.model || ''}`,
      'Customer Name': booking.user?.name || '',
      'Customer Email': booking.user?.email || '',
      'Booking Date': new Date(booking.createdAt).toLocaleDateString(),
      'Trip Dates': `${new Date(booking.startDate).toLocaleDateString()} - ${new Date(booking.endDate).toLocaleDateString()}`,
      'Base Amount': booking.pricing?.baseAmount || 0,
      'Driver Charges': booking.pricing?.driverCharges || 0,
      'Night Charges': booking.pricing?.nightCharges || 0,
      'GST': booking.pricing?.gst || 0,
      'Platform Fee': booking.pricing?.platformFee || 0,
      'Discount': booking.pricing?.discount || 0,
      'Total Amount': booking.pricing?.totalAmount || 0,
      'Advance Paid': booking.pricing?.advanceAmount || 0,
      'Amount Paid': booking.pricing?.amountPaid || 0,
      'Remaining': (booking.pricing?.totalAmount || 0) - (booking.pricing?.amountPaid || 0),
      'Payment Status': booking.paymentStatus || '',
      'Payment Method': booking.paymentMethod || '',
      'Transaction ID': booking.paymentDetails?.transactionId || '',
    }));

    const parser = new Parser();
    const csv = parser.parse(csvData);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=payments_${Date.now()}.csv`);
    res.send(csv);
  } catch (error) {
    logger.error('Error exporting payments CSV:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export payments',
    });
  }
};

// Export earnings report for owners
export const exportEarningsReport = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { startDate, endDate, format = 'csv' } = req.query;

    // Get owner's cars
    const ownerCars = await Car.find({ owner: userId }).select('_id');
    const carIds = ownerCars.map(c => c._id);

    // Build query for completed bookings
    const query: any = {
      car: { $in: carIds },
      status: 'completed',
    };

    if (startDate) {
      query.endDate = { $gte: new Date(startDate as string) };
    }
    if (endDate) {
      query.endDate = { ...query.endDate, $lte: new Date(endDate as string) };
    }

    const bookings = await Booking.find(query)
      .populate('user', 'name email')
      .populate('car', 'details.make details.model details.registrationNumber')
      .sort({ endDate: -1 })
      .lean();

    const csvData = bookings.map((booking: any) => ({
      'Booking ID': booking._id.toString(),
      'Car': `${booking.car?.details?.make || ''} ${booking.car?.details?.model || ''}`,
      'Registration': booking.car?.details?.registrationNumber || '',
      'Customer': booking.user?.name || '',
      'Trip Start': new Date(booking.startDate).toLocaleDateString(),
      'Trip End': new Date(booking.endDate).toLocaleDateString(),
      'Trip Type': booking.tripType || '',
      'Total Amount': booking.pricing?.totalAmount || 0,
      'Commission': booking.pricing?.commissionAmount || 0,
      'Your Earnings': booking.pricing?.ownerPayout || 0,
      'Payout Status': booking.ownerPayoutStatus || 'pending',
    }));

    // Calculate totals
    const totalRevenue = bookings.reduce((sum: number, b: any) => sum + (b.pricing?.totalAmount || 0), 0);
    const totalCommission = bookings.reduce((sum: number, b: any) => sum + (b.pricing?.commissionAmount || 0), 0);
    const totalEarnings = bookings.reduce((sum: number, b: any) => sum + (b.pricing?.ownerPayout || 0), 0);

    if (format === 'excel') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Earnings');

      sheet.columns = [
        { header: 'Booking ID', key: 'bookingId', width: 25 },
        { header: 'Car', key: 'car', width: 20 },
        { header: 'Registration', key: 'registration', width: 15 },
        { header: 'Customer', key: 'customer', width: 20 },
        { header: 'Trip Start', key: 'tripStart', width: 12 },
        { header: 'Trip End', key: 'tripEnd', width: 12 },
        { header: 'Total Amount', key: 'totalAmount', width: 12 },
        { header: 'Commission', key: 'commission', width: 12 },
        { header: 'Your Earnings', key: 'earnings', width: 12 },
        { header: 'Payout Status', key: 'payoutStatus', width: 12 },
      ];

      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF4CAF50' },
      };
      sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

      bookings.forEach((booking: any) => {
        sheet.addRow({
          bookingId: booking._id.toString(),
          car: `${booking.car?.details?.make || ''} ${booking.car?.details?.model || ''}`,
          registration: booking.car?.details?.registrationNumber || '',
          customer: booking.user?.name || '',
          tripStart: new Date(booking.startDate).toLocaleDateString(),
          tripEnd: new Date(booking.endDate).toLocaleDateString(),
          totalAmount: booking.pricing?.totalAmount || 0,
          commission: booking.pricing?.commissionAmount || 0,
          earnings: booking.pricing?.ownerPayout || 0,
          payoutStatus: booking.ownerPayoutStatus || 'pending',
        });
      });

      sheet.addRow([]);
      sheet.addRow(['Summary']);
      sheet.addRow(['Total Trips', bookings.length]);
      sheet.addRow(['Total Revenue', totalRevenue]);
      sheet.addRow(['Total Commission', totalCommission]);
      sheet.addRow(['Total Earnings', totalEarnings]);

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=earnings_${Date.now()}.xlsx`);
      res.send(buffer);
    } else {
      const parser = new Parser();
      const csv = parser.parse(csvData);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=earnings_${Date.now()}.csv`);
      res.send(csv);
    }
  } catch (error) {
    logger.error('Error exporting earnings report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export earnings report',
    });
  }
};

// Admin: Export users report
export const exportUsersReport = async (req: AuthRequest, res: Response) => {
  try {
    const { role, isActive, format = 'csv' } = req.query;

    const query: any = {};
    if (role && role !== 'all') {
      query.role = role;
    }
    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    const users = await User.find(query)
      .select('-password -tokens')
      .sort({ createdAt: -1 })
      .lean();

    const csvData = users.map((user: any) => ({
      'User ID': user._id.toString(),
      'Name': user.name || '',
      'Email': user.email || '',
      'Phone': user.phone || '',
      'Role': user.role || '',
      'Is Active': user.isActive ? 'Yes' : 'No',
      'Email Verified': user.isEmailVerified ? 'Yes' : 'No',
      'Phone Verified': user.isPhoneVerified ? 'Yes' : 'No',
      'Wallet Balance': user.wallet?.balance || 0,
      'Total Bookings': user.stats?.totalBookings || 0,
      'Total Spent': user.stats?.totalSpent || 0,
      'Referral Code': user.referralCode || '',
      'Registered On': new Date(user.createdAt).toLocaleString(),
    }));

    if (format === 'excel') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Users');

      sheet.columns = [
        { header: 'User ID', key: 'userId', width: 25 },
        { header: 'Name', key: 'name', width: 20 },
        { header: 'Email', key: 'email', width: 25 },
        { header: 'Phone', key: 'phone', width: 15 },
        { header: 'Role', key: 'role', width: 10 },
        { header: 'Active', key: 'isActive', width: 8 },
        { header: 'Wallet', key: 'wallet', width: 10 },
        { header: 'Bookings', key: 'bookings', width: 10 },
        { header: 'Total Spent', key: 'spent', width: 12 },
        { header: 'Registered', key: 'registered', width: 18 },
      ];

      sheet.getRow(1).font = { bold: true };

      users.forEach((user: any) => {
        sheet.addRow({
          userId: user._id.toString(),
          name: user.name || '',
          email: user.email || '',
          phone: user.phone || '',
          role: user.role || '',
          isActive: user.isActive ? 'Yes' : 'No',
          wallet: user.wallet?.balance || 0,
          bookings: user.stats?.totalBookings || 0,
          spent: user.stats?.totalSpent || 0,
          registered: new Date(user.createdAt).toLocaleString(),
        });
      });

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=users_${Date.now()}.xlsx`);
      res.send(buffer);
    } else {
      const parser = new Parser();
      const csv = parser.parse(csvData);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=users_${Date.now()}.csv`);
      res.send(csv);
    }
  } catch (error) {
    logger.error('Error exporting users report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export users report',
    });
  }
};

// Admin: Export cars report
export const exportCarsReport = async (req: AuthRequest, res: Response) => {
  try {
    const { status, format = 'csv' } = req.query;

    const query: any = {};
    if (status && status !== 'all') {
      query.status = status;
    }

    const cars = await Car.find(query)
      .populate('owner', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();

    const csvData = cars.map((car: any) => ({
      'Car ID': car._id.toString(),
      'Make': car.details?.make || '',
      'Model': car.details?.model || '',
      'Year': car.details?.year || '',
      'Registration': car.details?.registrationNumber || '',
      'Fuel Type': car.details?.fuelType || '',
      'Transmission': car.details?.transmission || '',
      'Seating': car.details?.seatingCapacity || '',
      'Status': car.status || '',
      'Owner Name': car.owner?.name || '',
      'Owner Email': car.owner?.email || '',
      'Owner Phone': car.owner?.phone || '',
      'Base Price/Day': car.pricing?.basePrice || 0,
      'Price/KM': car.pricing?.pricePerKm || 0,
      'Total Bookings': car.stats?.totalBookings || 0,
      'Total Earnings': car.stats?.totalEarnings || 0,
      'Average Rating': car.stats?.averageRating || 0,
      'Created At': new Date(car.createdAt).toLocaleString(),
    }));

    if (format === 'excel') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Cars');

      sheet.columns = [
        { header: 'Car ID', key: 'carId', width: 25 },
        { header: 'Make', key: 'make', width: 15 },
        { header: 'Model', key: 'model', width: 15 },
        { header: 'Year', key: 'year', width: 8 },
        { header: 'Registration', key: 'registration', width: 15 },
        { header: 'Fuel', key: 'fuel', width: 10 },
        { header: 'Status', key: 'status', width: 12 },
        { header: 'Owner', key: 'owner', width: 20 },
        { header: 'Base Price', key: 'basePrice', width: 12 },
        { header: 'Bookings', key: 'bookings', width: 10 },
        { header: 'Earnings', key: 'earnings', width: 12 },
        { header: 'Rating', key: 'rating', width: 8 },
      ];

      sheet.getRow(1).font = { bold: true };

      cars.forEach((car: any) => {
        sheet.addRow({
          carId: car._id.toString(),
          make: car.details?.make || '',
          model: car.details?.model || '',
          year: car.details?.year || '',
          registration: car.details?.registrationNumber || '',
          fuel: car.details?.fuelType || '',
          status: car.status || '',
          owner: car.owner?.name || '',
          basePrice: car.pricing?.basePrice || 0,
          bookings: car.stats?.totalBookings || 0,
          earnings: car.stats?.totalEarnings || 0,
          rating: car.stats?.averageRating || 0,
        });
      });

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=cars_${Date.now()}.xlsx`);
      res.send(buffer);
    } else {
      const parser = new Parser();
      const csv = parser.parse(csvData);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=cars_${Date.now()}.csv`);
      res.send(csv);
    }
  } catch (error) {
    logger.error('Error exporting cars report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export cars report',
    });
  }
};
