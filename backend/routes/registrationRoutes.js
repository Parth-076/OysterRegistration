const express = require('express');
const { rateLimit } = require('express-rate-limit');
const {
  getAllRegistrations,
  getRegistrationById,
  updateRegistrationStatus,
  deleteRegistration,
  lookupRegistrationPass,
  downloadRegistrationReceipt,
  downloadAdminRegistrationReceipt,
  resendConfirmationEmail,
} = require('../controllers/registrationController');
const { protect, requireAdminRole } = require('../middleware/authMiddleware');

const router = express.Router();

const lookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many pass lookup requests. Please try again in a few minutes.',
  },
});

// Public self-service pass lookup & receipt download (requires email + registrationCode match)
router.post('/lookup', lookupLimiter, lookupRegistrationPass);
router.get('/receipt', lookupLimiter, downloadRegistrationReceipt);

router.use(protect, requireAdminRole('admin', 'superadmin'));

router.get('/', getAllRegistrations);
router.get('/:id', getRegistrationById);
router.get('/:id/receipt', downloadAdminRegistrationReceipt);
router.post('/:id/resend-email', resendConfirmationEmail);
router.put('/:id', updateRegistrationStatus);
router.delete('/:id', deleteRegistration);

module.exports = router;
