const express = require('express');
const {
  createPaymentOrder,
  verifyPayment,
  markPaymentCancelled,
  handleRazorpayWebhook,
  getPaymentSummary,
  syncPaymentWithRazorpay,
  syncAllPendingPayments,
} = require('../controllers/paymentController');
const { uploadRegistrationFiles } = require('../middleware/uploadMiddleware');
const { protect, requireAdminRole } = require('../middleware/authMiddleware');

const router = express.Router();

// Public checkout & webhook endpoints
router.post('/create-order/:id', uploadRegistrationFiles.any(), createPaymentOrder);
router.post('/verify', verifyPayment);
router.post('/cancel', markPaymentCancelled);
router.post('/webhook', handleRazorpayWebhook);

// Admin revenue & Razorpay reconciliation endpoints
router.get('/summary', protect, requireAdminRole('admin', 'superadmin'), getPaymentSummary);
router.post('/sync-all', protect, requireAdminRole('admin', 'superadmin'), syncAllPendingPayments);
router.post('/sync/:registrationId', protect, requireAdminRole('admin', 'superadmin'), syncPaymentWithRazorpay);

module.exports = router;
