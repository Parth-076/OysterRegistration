require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Admin = require('../models/Admin');

const seedAdmin = async () => {
  try {
    await connectDB();

    const name = process.env.ADMIN_NAME || 'Club Administrator';
    const email = (process.env.ADMIN_EMAIL || 'admin@club.edu').toLowerCase().trim();
    const password = process.env.ADMIN_PASSWORD || 'Admin@12345';

    const existing = await Admin.findOne({ email });
    if (existing) {
      console.log(`Admin account already exists for ${email}`);
    } else {
      await Admin.create({
        name,
        email,
        password,
        role: 'superadmin',
      });
      console.log(`Created initial admin account: ${email}`);
    }
  } catch (err) {
    console.error('Seed admin failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seedAdmin();
