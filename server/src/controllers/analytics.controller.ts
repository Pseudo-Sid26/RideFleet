import { Response, NextFunction } from 'express';
import Booking from '../models/Booking.model';
import Car from '../models/Car.model';
import User from '../models/User.model';
import { AuthRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';

// Helper to get date ranges
const getDateRange = (period: string): { start: Date; end: Date } => {
  const end = new Date();
  const start = new Date();
  
  switch (period) {
    case 'week':
      start.setDate(end.getDate() - 7);
      break;
    case 'month':
      start.setMonth(end.getMonth() - 1);
      break;
    case 'quarter':
      start.setMonth(end.getMonth() - 3);
      break;
    case 'year':
      start.setFullYear(end.getFullYear() - 1);
      break;
    default:
      start.setMonth(end.getMonth() - 1);
  }
  
  return { start, end };
};

/**
 * @route   GET /api/analytics/overview
 * @desc    Get platform overview stats
 * @access  Private (Admin)
 */
export const getOverviewStats = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const period = (req.query.period as string) || 'month';
    const { start, end } = getDateRange(period);

    // Get total counts
    const [totalUsers, totalCars, totalBookings] = await Promise.all([
      User.countDocuments(),
      Car.countDocuments(),
      Booking.countDocuments(),
    ]);

    // Get period-specific counts
    const [newUsers, newBookings] = await Promise.all([
      User.countDocuments({ createdAt: { $gte: start, $lte: end } }),
      Booking.countDocuments({ createdAt: { $gte: start, $lte: end } }),
    ]);

    // Get revenue data
    const revenueData = await Booking.aggregate([
      {
        $match: {
          status: 'completed',
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$pricing.totalAmount' },
          platformFees: { $sum: '$pricing.platformFee' },
          ownerPayouts: { $sum: '$pricing.ownerPayout' },
          count: { $sum: 1 },
        },
      },
    ]);

    const revenue = revenueData[0] || {
      totalRevenue: 0,
      platformFees: 0,
      ownerPayouts: 0,
      count: 0,
    };

    // Get booking status breakdown
    const bookingStatusBreakdown = await Booking.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    // Get user role breakdown
    const userRoleBreakdown = await User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 },
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        totals: {
          users: totalUsers,
          cars: totalCars,
          bookings: totalBookings,
        },
        period: {
          newUsers,
          newBookings,
          revenue: revenue.totalRevenue,
          platformFees: revenue.platformFees,
          ownerPayouts: revenue.ownerPayouts,
          completedBookings: revenue.count,
        },
        breakdowns: {
          bookingStatus: bookingStatusBreakdown,
          userRoles: userRoleBreakdown,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/analytics/revenue
 * @desc    Get revenue trends over time
 * @access  Private (Admin)
 */
export const getRevenueTrends = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const period = (req.query.period as string) || 'month';
    const { start, end } = getDateRange(period);

    // Determine grouping based on period
    let dateFormat: string;
    if (period === 'week') {
      dateFormat = '%Y-%m-%d';
    } else if (period === 'month') {
      dateFormat = '%Y-%m-%d';
    } else {
      dateFormat = '%Y-%m';
    }

    const revenueTrends = await Booking.aggregate([
      {
        $match: {
          status: 'completed',
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: dateFormat, date: '$createdAt' },
          },
          revenue: { $sum: '$pricing.totalAmount' },
          bookings: { $sum: 1 },
          platformFees: { $sum: '$pricing.platformFee' },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    res.status(200).json({
      success: true,
      data: revenueTrends.map((item) => ({
        date: item._id,
        revenue: item.revenue,
        bookings: item.bookings,
        platformFees: item.platformFees,
      })),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/analytics/bookings
 * @desc    Get booking analytics
 * @access  Private (Admin)
 */
export const getBookingAnalytics = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const period = (req.query.period as string) || 'month';
    const { start, end } = getDateRange(period);

    // Booking trends over time
    const bookingTrends = await Booking.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
          },
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
          cancelled: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
          },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    // Trip type breakdown
    const tripTypeBreakdown = await Booking.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$tripDetails.type',
          count: { $sum: 1 },
          revenue: { $sum: '$pricing.totalAmount' },
        },
      },
    ]);

    // Top cities
    const topCities = await Booking.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$tripDetails.pickupLocation.city',
          count: { $sum: 1 },
          revenue: { $sum: '$pricing.totalAmount' },
        },
      },
      {
        $sort: { count: -1 },
      },
      {
        $limit: 10,
      },
    ]);

    // Average booking value
    const avgBookingValue = await Booking.aggregate([
      {
        $match: {
          status: 'completed',
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: null,
          avgValue: { $avg: '$pricing.totalAmount' },
          avgDistance: { $avg: '$tripDetails.estimatedDistance' },
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        trends: bookingTrends,
        tripTypes: tripTypeBreakdown,
        topCities,
        averages: avgBookingValue[0] || { avgValue: 0, avgDistance: 0 },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/analytics/users
 * @desc    Get user analytics
 * @access  Private (Admin)
 */
export const getUserAnalytics = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const period = (req.query.period as string) || 'month';
    const { start, end } = getDateRange(period);

    // User registration trends
    const registrationTrends = await User.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
          },
          count: { $sum: 1 },
          passengers: {
            $sum: { $cond: [{ $eq: ['$role', 'passenger'] }, 1, 0] },
          },
          owners: {
            $sum: { $cond: [{ $eq: ['$role', 'owner'] }, 1, 0] },
          },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    // Top passengers by bookings
    const topPassengers = await Booking.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$passengerId',
          bookings: { $sum: 1 },
          totalSpent: { $sum: '$pricing.totalAmount' },
        },
      },
      {
        $sort: { bookings: -1 },
      },
      {
        $limit: 10,
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: '$user',
      },
      {
        $project: {
          _id: 1,
          bookings: 1,
          totalSpent: 1,
          name: {
            $concat: [
              { $ifNull: ['$user.profile.firstName', ''] },
              ' ',
              { $ifNull: ['$user.profile.lastName', ''] },
            ],
          },
          email: '$user.email',
        },
      },
    ]);

    // Top owners by earnings
    const topOwners = await Booking.aggregate([
      {
        $match: {
          status: 'completed',
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$ownerId',
          bookings: { $sum: 1 },
          totalEarnings: { $sum: '$pricing.ownerPayout' },
        },
      },
      {
        $sort: { totalEarnings: -1 },
      },
      {
        $limit: 10,
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: '$user',
      },
      {
        $project: {
          _id: 1,
          bookings: 1,
          totalEarnings: 1,
          name: {
            $concat: [
              { $ifNull: ['$user.profile.firstName', ''] },
              ' ',
              { $ifNull: ['$user.profile.lastName', ''] },
            ],
          },
          email: '$user.email',
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        registrationTrends,
        topPassengers,
        topOwners,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/analytics/cars
 * @desc    Get car analytics
 * @access  Private (Admin)
 */
export const getCarAnalytics = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      throw new AppError('Not authorized', 403);
    }

    const period = (req.query.period as string) || 'month';
    const { start, end } = getDateRange(period);

    // Car type breakdown
    const carTypeBreakdown = await Car.aggregate([
      {
        $group: {
          _id: '$category.type',
          count: { $sum: 1 },
        },
      },
    ]);

    // Top performing cars
    const topCars = await Booking.aggregate([
      {
        $match: {
          status: 'completed',
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$carId',
          bookings: { $sum: 1 },
          revenue: { $sum: '$pricing.totalAmount' },
        },
      },
      {
        $sort: { revenue: -1 },
      },
      {
        $limit: 10,
      },
      {
        $lookup: {
          from: 'cars',
          localField: '_id',
          foreignField: '_id',
          as: 'car',
        },
      },
      {
        $unwind: '$car',
      },
      {
        $project: {
          _id: 1,
          bookings: 1,
          revenue: 1,
          name: {
            $concat: ['$car.details.make', ' ', '$car.details.model'],
          },
          type: '$car.category.type',
          city: '$car.location.city',
        },
      },
    ]);

    // Car availability breakdown
    const availabilityBreakdown = await Car.aggregate([
      {
        $group: {
          _id: '$availability.status',
          count: { $sum: 1 },
        },
      },
    ]);

    // Cars by city
    const carsByCity = await Car.aggregate([
      {
        $group: {
          _id: '$location.city',
          count: { $sum: 1 },
        },
      },
      {
        $sort: { count: -1 },
      },
      {
        $limit: 10,
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        carTypes: carTypeBreakdown,
        topCars,
        availability: availabilityBreakdown,
        byCity: carsByCity,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/analytics/owner/:ownerId
 * @desc    Get analytics for a specific owner
 * @access  Private (Owner or Admin)
 */
export const getOwnerAnalytics = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const ownerId = req.params.ownerId;
    
    // Check authorization
    if (req.user.role !== 'admin' && req.user.id !== ownerId) {
      throw new AppError('Not authorized to view this data', 403);
    }

    const period = (req.query.period as string) || 'month';
    const { start, end } = getDateRange(period);

    // Owner's cars count
    const carsCount = await Car.countDocuments({ ownerId });

    // Owner's booking stats
    const bookingStats = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          revenue: { $sum: '$pricing.ownerPayout' },
        },
      },
    ]);

    // Earnings over time
    const earningsTrend = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
          },
          earnings: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    // Performance by car
    const carPerformance = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          createdAt: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$carId',
          bookings: { $sum: 1 },
          revenue: { $sum: '$pricing.ownerPayout' },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
        },
      },
      {
        $lookup: {
          from: 'cars',
          localField: '_id',
          foreignField: '_id',
          as: 'car',
        },
      },
      {
        $unwind: '$car',
      },
      {
        $project: {
          _id: 1,
          bookings: 1,
          revenue: 1,
          completed: 1,
          name: {
            $concat: ['$car.details.make', ' ', '$car.details.model'],
          },
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        carsCount,
        bookingStats,
        earningsTrend,
        carPerformance,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/analytics/owner/:ownerId/earnings
 * @desc    Get detailed earnings breakdown for owner (daily/weekly/monthly)
 * @access  Private (Owner or Admin)
 */
export const getOwnerEarningsBreakdown = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const ownerId = req.params.ownerId;
    
    // Check authorization
    if (req.user.role !== 'admin' && req.user.id !== ownerId) {
      throw new AppError('Not authorized to view this data', 403);
    }

    const now = new Date();
    
    // Get today's earnings
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    
    const todayEarnings = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
          'tripDetails.dropDateTime': { $gte: todayStart, $lte: now },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
        },
      },
    ]);

    // Get this week's earnings (last 7 days)
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 7);
    weekStart.setHours(0, 0, 0, 0);

    const weekEarnings = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
          'tripDetails.dropDateTime': { $gte: weekStart, $lte: now },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
        },
      },
    ]);

    // Get this month's earnings
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthEarnings = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
          'tripDetails.dropDateTime': { $gte: monthStart, $lte: now },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
        },
      },
    ]);

    // Get last month's earnings (for comparison)
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    const lastMonthEarnings = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
          'tripDetails.dropDateTime': { $gte: lastMonthStart, $lte: lastMonthEnd },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
        },
      },
    ]);

    // Get daily breakdown for current month
    const dailyBreakdown = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
          'tripDetails.dropDateTime': { $gte: monthStart, $lte: now },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$tripDetails.dropDateTime' },
          },
          earnings: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
          avgEarning: { $avg: '$pricing.ownerPayout' },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    // Get weekly breakdown (last 12 weeks)
    const twelveWeeksAgo = new Date(now);
    twelveWeeksAgo.setDate(now.getDate() - 84);
    
    const weeklyBreakdown = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
          'tripDetails.dropDateTime': { $gte: twelveWeeksAgo, $lte: now },
        },
      },
      {
        $group: {
          _id: {
            week: { $week: '$tripDetails.dropDateTime' },
            year: { $year: '$tripDetails.dropDateTime' },
          },
          earnings: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
        },
      },
      {
        $sort: { '_id.year': 1, '_id.week': 1 },
      },
    ]);

    // Get monthly breakdown (last 12 months)
    const yearStart = new Date(now);
    yearStart.setFullYear(now.getFullYear() - 1);
    
    const monthlyBreakdown = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
          'tripDetails.dropDateTime': { $gte: yearStart, $lte: now },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m', date: '$tripDetails.dropDateTime' },
          },
          earnings: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    // Get all-time earnings
    const allTimeEarnings = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
          avgPerTrip: { $avg: '$pricing.ownerPayout' },
        },
      },
    ]);

    // Get pending payouts
    const pendingPayouts = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
          'payout.processed': { $ne: true },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$pricing.ownerPayout' },
          bookings: { $sum: 1 },
        },
      },
    ]);

    // Calculate growth percentage
    const currentMonth = monthEarnings[0]?.total || 0;
    const previousMonth = lastMonthEarnings[0]?.total || 0;
    const growthPercentage = previousMonth > 0 
      ? ((currentMonth - previousMonth) / previousMonth * 100).toFixed(1) 
      : 0;

    res.status(200).json({
      success: true,
      data: {
        summary: {
          today: {
            earnings: todayEarnings[0]?.total || 0,
            bookings: todayEarnings[0]?.bookings || 0,
          },
          thisWeek: {
            earnings: weekEarnings[0]?.total || 0,
            bookings: weekEarnings[0]?.bookings || 0,
          },
          thisMonth: {
            earnings: monthEarnings[0]?.total || 0,
            bookings: monthEarnings[0]?.bookings || 0,
          },
          lastMonth: {
            earnings: lastMonthEarnings[0]?.total || 0,
            bookings: lastMonthEarnings[0]?.bookings || 0,
          },
          allTime: {
            earnings: allTimeEarnings[0]?.total || 0,
            bookings: allTimeEarnings[0]?.bookings || 0,
            avgPerTrip: Math.round(allTimeEarnings[0]?.avgPerTrip || 0),
          },
          pending: {
            earnings: pendingPayouts[0]?.total || 0,
            bookings: pendingPayouts[0]?.bookings || 0,
          },
          growthPercentage: Number(growthPercentage),
        },
        breakdown: {
          daily: dailyBreakdown.map(d => ({
            date: d._id,
            earnings: d.earnings,
            bookings: d.bookings,
            avgEarning: Math.round(d.avgEarning),
          })),
          weekly: weeklyBreakdown.map(w => ({
            week: `${w._id.year}-W${w._id.week}`,
            earnings: w.earnings,
            bookings: w.bookings,
          })),
          monthly: monthlyBreakdown.map(m => ({
            month: m._id,
            earnings: m.earnings,
            bookings: m.bookings,
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/analytics/owner/:ownerId/top-performers
 * @desc    Get top performing cars and best earning days
 * @access  Private (Owner or Admin)
 */
export const getOwnerTopPerformers = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Not authorized', 401);
    }

    const ownerId = req.params.ownerId;
    
    if (req.user.role !== 'admin' && req.user.id !== ownerId) {
      throw new AppError('Not authorized to view this data', 403);
    }

    // Top performing cars
    const topCars = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
        },
      },
      {
        $group: {
          _id: '$carId',
          totalEarnings: { $sum: '$pricing.ownerPayout' },
          totalBookings: { $sum: 1 },
          avgEarning: { $avg: '$pricing.ownerPayout' },
        },
      },
      {
        $sort: { totalEarnings: -1 },
      },
      {
        $limit: 5,
      },
      {
        $lookup: {
          from: 'cars',
          localField: '_id',
          foreignField: '_id',
          as: 'car',
        },
      },
      {
        $unwind: { path: '$car', preserveNullAndEmptyArrays: true },
      },
      {
        $project: {
          carId: '$_id',
          name: { $concat: ['$car.details.make', ' ', '$car.details.model'] },
          totalEarnings: 1,
          totalBookings: 1,
          avgEarning: { $round: ['$avgEarning', 0] },
          image: { $arrayElemAt: ['$car.images', 0] },
        },
      },
    ]);

    // Best earning days of week
    const bestDays = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
        },
      },
      {
        $group: {
          _id: { $dayOfWeek: '$tripDetails.pickupDateTime' },
          totalEarnings: { $sum: '$pricing.ownerPayout' },
          totalBookings: { $sum: 1 },
        },
      },
      {
        $sort: { totalEarnings: -1 },
      },
    ]);

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    // Best earning time slots
    const bestTimeSlots = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
        },
      },
      {
        $group: {
          _id: { $hour: '$tripDetails.pickupDateTime' },
          totalEarnings: { $sum: '$pricing.ownerPayout' },
          totalBookings: { $sum: 1 },
        },
      },
      {
        $sort: { totalEarnings: -1 },
      },
      {
        $limit: 5,
      },
    ]);

    // Most popular routes/locations
    const popularPickups = await Booking.aggregate([
      {
        $match: {
          ownerId: ownerId,
          status: 'completed',
        },
      },
      {
        $group: {
          _id: '$tripDetails.pickupLocation.city',
          totalBookings: { $sum: 1 },
          totalEarnings: { $sum: '$pricing.ownerPayout' },
        },
      },
      {
        $sort: { totalBookings: -1 },
      },
      {
        $limit: 5,
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        topCars,
        bestDays: bestDays.map(d => ({
          day: dayNames[d._id - 1] || 'Unknown',
          earnings: d.totalEarnings,
          bookings: d.totalBookings,
        })),
        bestTimeSlots: bestTimeSlots.map(t => ({
          hour: t._id,
          timeSlot: `${t._id}:00 - ${t._id + 1}:00`,
          earnings: t.totalEarnings,
          bookings: t.totalBookings,
        })),
        popularPickups,
      },
    });
  } catch (error) {
    next(error);
  }
};
