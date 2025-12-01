# RideFleet Server

Backend API for RideFleet Car Rental Platform

## Setup

1. Install dependencies:
```bash
npm install
```

2. Copy `.env.example` to `.env` and fill in your configuration:
```bash
cp .env.example .env
```

3. Make sure MongoDB is running locally or update MONGODB_URI in `.env`

4. Start development server:
```bash
npm run dev
```

5. Build for production:
```bash
npm run build
npm start
```

## API Documentation

Server runs on `http://localhost:5000`

### Health Check
```
GET /health
```

### Authentication Endpoints
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user
- `POST /api/auth/refresh-token` - Refresh access token
- `POST /api/auth/forgot-password` - Send password reset email
- `POST /api/auth/reset-password` - Reset password
- `POST /api/auth/verify-email` - Verify email
- `POST /api/auth/verify-phone` - Send OTP
- `POST /api/auth/verify-otp` - Verify OTP

### User Endpoints (Protected)
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update profile
- `POST /api/users/upload-document` - Upload KYC document
- `GET /api/users/wallet` - Get wallet details
- `POST /api/users/wallet/topup` - Add money to wallet
- `GET /api/users/bookings` - Get user bookings
- `GET /api/users/ratings` - Get user ratings

### Car Endpoints
- `GET /api/cars` - Get all cars (Public)
- `GET /api/cars/:id` - Get car by ID (Public)
- `POST /api/cars` - Create car (Owner/Admin only)
- `PUT /api/cars/:id` - Update car (Owner/Admin only)
- `DELETE /api/cars/:id` - Delete car (Owner/Admin only)
- `POST /api/cars/:id/upload-images` - Upload car images (Owner/Admin only)
- `PUT /api/cars/:id/availability` - Update availability (Owner/Admin only)
- `GET /api/cars/:id/bookings` - Get car bookings (Owner/Admin only)
- `GET /api/cars/owner/:ownerId` - Get owner's cars (Owner/Admin only)

### Booking Endpoints (Protected)
- `POST /api/bookings/estimate` - Get price estimate
- `POST /api/bookings` - Create booking
- `GET /api/bookings/:id` - Get booking details
- `PUT /api/bookings/:id/confirm` - Confirm booking (Owner)
- `PUT /api/bookings/:id/cancel` - Cancel booking
- `PUT /api/bookings/:id/start-trip` - Start trip (Owner)
- `PUT /api/bookings/:id/complete` - Complete trip (Owner)
- `POST /api/bookings/:id/rate` - Rate booking
- `GET /api/bookings/:id/invoice` - Get invoice
- `PUT /api/bookings/:id/tracking` - Update live location

### Payment Endpoints
- `POST /api/payments/initiate` - Initiate payment (Protected)
- `POST /api/payments/verify` - Verify payment (Protected)
- `POST /api/payments/refund` - Process refund (Admin only)
- `GET /api/payments/history` - Payment history (Protected)
- `POST /api/payments/webhook` - Payment gateway webhook (Public)

## Project Structure

```
server/
├── src/
│   ├── config/
│   │   └── database.ts
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   ├── user.controller.ts
│   │   ├── car.controller.ts
│   │   ├── booking.controller.ts
│   │   └── payment.controller.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts
│   │   ├── error.middleware.ts
│   │   └── rateLimiter.middleware.ts
│   ├── models/
│   │   ├── User.model.ts
│   │   ├── Car.model.ts
│   │   └── Booking.model.ts
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── user.routes.ts
│   │   ├── car.routes.ts
│   │   ├── booking.routes.ts
│   │   └── payment.routes.ts
│   ├── utils/
│   │   └── logger.ts
│   └── server.ts
├── .env
├── .env.example
├── .gitignore
├── nodemon.json
├── package.json
└── tsconfig.json
```

## Technologies

- **Node.js** - Runtime environment
- **Express** - Web framework
- **TypeScript** - Type safety
- **MongoDB** - Database
- **Mongoose** - ODM
- **JWT** - Authentication
- **Bcrypt** - Password hashing
- **Winston** - Logging
- **Helmet** - Security headers
- **CORS** - Cross-origin resource sharing
- **Express Rate Limit** - Rate limiting

## Development

- Run tests: `npm test`
- Lint code: `npm run lint`
- Fix lint issues: `npm run lint:fix`
