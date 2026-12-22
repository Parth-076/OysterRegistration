const express = require('express');
const { uploadEventBanner } = require('../controllers/uploadController');
const { protect, requireAdminRole } = require('../middleware/authMiddleware');
const { uploadBanner } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.post(
  '/banner',
  protect,
  requireAdminRole('admin', 'superadmin'),
  uploadBanner.single('banner'),
  uploadEventBanner
);

module.exports = router;
