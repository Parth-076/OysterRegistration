require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { configureCloudinary } = require('./config/cloudinary');

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    await connectDB();
    const cloudinaryReady = configureCloudinary();
    if (!cloudinaryReady) {
      console.warn(
        'Warning: Cloudinary credentials not configured. File uploads will require CLOUDINARY_* env vars.'
      );
    }

    app.listen(PORT, () => {
      console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
};

startServer();
