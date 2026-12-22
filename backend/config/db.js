const dns = require('node:dns');
const mongoose = require('mongoose');

const connectDB = async (uri) => {
  const mongoUri = uri || process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error('MONGO_URI is not defined in environment variables');
  }

  // Work around Windows/ISP resolvers returning ECONNREFUSED on SRV lookups.
  if (mongoUri.startsWith('mongodb+srv://') && process.env.NODE_ENV !== 'test') {
    dns.setServers(['1.1.1.1', '8.8.8.8']);
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  if (process.env.NODE_ENV !== 'test') {
    console.log(`MongoDB connected: ${conn.connection.host}`);
  }

  return conn;
};

module.exports = connectDB;
