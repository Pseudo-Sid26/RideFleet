const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
    
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('Admin@123', salt);
    
    const result = await mongoose.connection.db.collection('users').updateOne(
      { email: 'admin@ridefleet.com' },
      { 
        $set: {
          email: 'admin@ridefleet.com',
          password: hashedPassword,
          phone: '9999999999',
          role: 'admin',
          profile: {
            firstName: 'Admin',
            lastName: 'Panel'
          },
          verification: {
            emailVerified: true,
            phoneVerified: true,
            kycStatus: 'verified'
          },
          wallet: { balance: 0, transactions: [] },
          ratings: { average: 0, count: 0 },
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      },
      { upsert: true }
    );
    
    console.log('Admin user created/updated:', result.upsertedCount ? 'Created new' : 'Updated existing');
    console.log('\nAdmin Credentials:');
    console.log('Email: admin@ridefleet.com');
    console.log('Password: Admin@123');
    console.log('\nYou can now login at http://localhost:3000/login');
    
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

createAdmin();
