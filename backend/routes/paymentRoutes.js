const express = require('express');
const {
  createPaymentOrder,
  verifyPayment,
  markPaymentCancelled,
  handleRazorpayWebhook,
} = require('../controllers/paymentController');
const { uploadRegistrationFiles } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.post('/create-order/:id', uploadRegistrationFiles.any(), createPaymentOrder);
router.post('/verify', verifyPayment);
router.post('/cancel', markPaymentCancelled);
router.post('/webhook', handleRazorpayWebhook);

module.exports = router;
