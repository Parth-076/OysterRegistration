const multer = require('multer');
const path = require('path');
const AppError = require('../utils/AppError');

const storage = multer.memoryStorage();

const BANNER_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const uploadBanner = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter(_req, file, cb) {
    if (!BANNER_MIME_TYPES.includes(file.mimetype)) {
      return cb(new AppError('Banner must be an image file (JPG, PNG, WEBP, or GIF).', 400));
    }
    cb(null, true);
  },
});

const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.msi',
  '.dll',
  '.js',
  '.vbs',
  '.ps1',
  '.php',
]);

const uploadRegistrationFiles = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // Individual field size limits are checked against event config
    files: 10,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (BLOCKED_EXTENSIONS.has(ext)) {
      return cb(new AppError(`File extension ${ext} is not permitted.`, 400));
    }
    cb(null, true);
  },
});

module.exports = {
  uploadBanner,
  uploadRegistrationFiles,
};
