const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { login, getMe, updateSettings } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again after 15 minutes.',
  },
});

router.post('/login', loginLimiter, login);
router.get('/me', protect, getMe);
router.put('/settings', protect, updateSettings);

module.exports = router;
