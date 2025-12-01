# 🚀 RideFleet - Car Rental Platform

A modern, scalable car rental platform built with **React**, **Node.js**, **TypeScript**, and **MongoDB**.

---

## 📋 Project Overview

**RideFleet** is a comprehensive car rental system that connects car owners with passengers who need vehicles for intercity or interstate travel. The platform supports full car bookings (not seat-by-seat) with features for both passengers and car owners.

### **Key Features:**
- 🔐 Secure JWT authentication with role-based access
- 🚗 Complete car management system for owners
- 🔍 Advanced search & filtering for passengers
- 💳 Integrated payment gateway (Razorpay)
- 📊 Owner & passenger dashboards
- ⭐ Rating & review system
- 📱 Responsive mobile-first design
- 🌐 REST API with comprehensive documentation

---

## 🏗️ Architecture

```
RideFleet/
├── client/                # React TypeScript frontend
│   ├── src/
│   │   ├── components/   # Reusable UI components
│   │   ├── pages/        # Page components
│   │   ├── services/     # API services
│   │   ├── types/        # TypeScript definitions
│   │   └── App.tsx       # Main app
│   └── package.json
│
├── server/                # Node.js Express backend
│   ├── src/
│   │   ├── config/       # Database & config
│   │   ├── controllers/  # Route controllers
│   │   ├── middleware/   # Auth, error handling
│   │   ├── models/       # MongoDB models
│   │   ├── routes/       # API routes
│   │   ├── utils/        # Utilities
│   │   └── server.ts     # Express app
│   └── package.json
│
├── PROJECT_BLUEPRINT.md   # Complete system design
├── TECHNICAL_DECISIONS.md # Tech stack rationale
├── BUSINESS_LOGIC.md      # Business rules
├── MVP_FEATURES.md        # Feature prioritization
└── PROGRESS.md            # Development progress
```

---

## 🛠️ Tech Stack

### **Frontend:**
- React 18+ with TypeScript
- Material-UI for UI components
- Redux Toolkit for state management
- React Router v6 for navigation
- Axios for API calls
- React Hook Form + Yup for forms

### **Backend:**
- Node.js with Express
- TypeScript for type safety
- MongoDB with Mongoose ODM
- JWT authentication
- Bcrypt for password hashing
- Winston for logging
- Razorpay for payments

### **DevOps:**
- Git for version control
- ESLint + Prettier for code quality
- Docker (planned)
- CI/CD with GitHub Actions (planned)

---

## 🚀 Getting Started

### **Prerequisites:**
- Node.js 18+ and npm
- MongoDB (local or Atlas)
- Git

### **Installation:**

#### 1. Clone the repository
```bash
git clone <repository-url>
cd ridefleet
```

#### 2. Setup Backend
```bash
cd server
npm install
cp .env.example .env
# Edit .env with your configuration
npm run dev
```

Backend runs on: **http://localhost:5000**

#### 3. Setup Frontend
```bash
cd client
npm install
cp .env.example .env
# Edit .env with your configuration
npm start
```

Frontend runs on: **http://localhost:3000**

---

## 📚 API Documentation

### **Base URL:** `http://localhost:5000/api`

### **Authentication Endpoints:**
```
POST   /auth/register        - Register new user
POST   /auth/login           - Login user
POST   /auth/logout          - Logout user
POST   /auth/refresh-token   - Refresh JWT token
POST   /auth/forgot-password - Send reset email
POST   /auth/reset-password  - Reset password
```

### **User Endpoints:** (Protected)
```
GET    /users/profile        - Get user profile
PUT    /users/profile        - Update profile
GET    /users/wallet         - Get wallet balance
GET    /users/bookings       - Get user bookings
```

### **Car Endpoints:**
```
GET    /cars                 - Search cars (Public)
GET    /cars/:id             - Get car details (Public)
POST   /cars                 - Add new car (Owner)
PUT    /cars/:id             - Update car (Owner)
DELETE /cars/:id             - Delete car (Owner)
POST   /cars/:id/upload-images - Upload images (Owner)
```

### **Booking Endpoints:** (Protected)
```
POST   /bookings/estimate    - Get price estimate
POST   /bookings             - Create booking
GET    /bookings/:id         - Get booking details
PUT    /bookings/:id/confirm - Confirm booking (Owner)
PUT    /bookings/:id/cancel  - Cancel booking
PUT    /bookings/:id/start-trip - Start trip
POST   /bookings/:id/rate    - Rate after trip
```

### **Payment Endpoints:** (Protected)
```
POST   /payments/initiate    - Start payment
POST   /payments/verify      - Verify payment
GET    /payments/history     - Payment history
```

Full API documentation: See `server/README.md`

---

## 🗄️ Database Schema

### **Users Collection:**
- User authentication & profile
- Role management (passenger/owner/admin)
- Wallet & transactions
- KYC verification status
- Ratings & reviews

### **Cars Collection:**
- Car details & specifications
- Pricing configuration
- Documents (RC, insurance, permits)
- Availability calendar
- Location & geospatial data
- Images & features

### **Bookings Collection:**
- Trip details & itinerary
- Passenger information
- Pricing breakdown
- Payment status
- Driver details
- Live tracking (GPS)
- Ratings & reviews

Detailed schema: See `PROJECT_BLUEPRINT.md`

---

## 🎯 Current Status

### ✅ **Completed:**
- [x] Project structure & setup
- [x] Backend API with 40+ endpoints
- [x] Database models (User, Car, Booking)
- [x] JWT authentication system
- [x] Middleware (Auth, Error, Rate Limiter)
- [x] Frontend React setup
- [x] API service layer
- [x] TypeScript types
- [x] Comprehensive documentation

### 🚧 **In Progress:**
- [ ] Frontend UI components
- [ ] Authentication pages (Login/Register)
- [ ] Car listing & search page
- [ ] Booking flow
- [ ] Payment integration

### 📅 **Planned:**
- [ ] Admin dashboard
- [ ] Real-time tracking
- [ ] Email & SMS notifications
- [ ] Image upload to Cloudinary
- [ ] Mobile apps (React Native)
- [ ] Advanced analytics

---

## 📊 Project Statistics

- **Total Files:** 30+
- **Lines of Code:** ~3,500+
- **API Endpoints:** 40+
- **Database Models:** 3
- **React Components:** In progress
- **Time to MVP:** 12 weeks (estimated)

---

## 🔐 Security Features

- ✅ JWT token authentication
- ✅ Password hashing with bcrypt
- ✅ Rate limiting on API routes
- ✅ CORS configuration
- ✅ Helmet for security headers
- ✅ Input validation & sanitization
- ✅ Protected routes with middleware

---

## 🧪 Testing

```bash
# Backend tests
cd server
npm test

# Frontend tests
cd client
npm test
```

---

## 📖 Documentation

- **`PROJECT_BLUEPRINT.md`** - Complete system architecture
- **`TECHNICAL_DECISIONS.md`** - Technology choices & rationale
- **`BUSINESS_LOGIC.md`** - Business rules & policies
- **`MVP_FEATURES.md`** - Feature prioritization & roadmap
- **`PROGRESS.md`** - Current development status
- **`server/README.md`** - Backend API documentation
- **`client/README.md`** - Frontend documentation

---

## 🤝 Contributing

This is a startup project. To contribute:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📝 Development Workflow

### **Sprint 1 (Weeks 1-2): Authentication**
- User registration & login
- JWT implementation
- Protected routes
- User profile management

### **Sprint 2 (Weeks 3-4): Car Management**
- Car listing for owners
- Image upload
- Car search for passengers
- Filter & sort functionality

### **Sprint 3 (Weeks 5-6): Booking System**
- Booking creation
- Price calculation
- Owner confirmation flow
- Booking history

### **Sprint 4 (Weeks 7-8): Payment Integration**
- Razorpay integration
- Payment verification
- Invoice generation
- Refund handling

### **Sprint 5 (Weeks 9-10): Notifications & Testing**
- Email notifications (SendGrid)
- SMS notifications (Twilio)
- Unit & integration tests
- Bug fixes

### **Sprint 6 (Weeks 11-12): Admin & Launch**
- Admin dashboard
- Analytics
- Production deployment
- Beta user testing

---

## 🌟 Key Differentiators

1. **Transparent Pricing** - Complete cost breakdown upfront
2. **Permit Management** - Auto-filter cars based on route requirements
3. **Owner Earnings Transparency** - Clear commission structure
4. **Full Car Booking** - Not seat-by-seat, ideal for families
5. **Multiple Vehicle Types** - Sedans to 20-seater tempo travellers
6. **Professional Platform** - Scalable architecture for growth

---

## 📞 Support

For issues or questions:
- Create an issue on GitHub
- Email: support@ridefleet.com (placeholder)

---

## 📄 License

MIT License - See LICENSE file

---

## 🎉 Acknowledgments

- Material-UI for the component library
- Create React App for frontend setup
- Express.js community
- MongoDB team

---

**Built with ❤️ for the future of car rentals**

*Last Updated: November 14, 2025*
*Version: 0.1.0 (MVP in development)*
