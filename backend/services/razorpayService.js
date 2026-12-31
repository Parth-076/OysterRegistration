const crypto = require('crypto');
const Razorpay = require('razorpay');
const AppError = require('../utils/AppError');

const isPlaceholder = (value) =>
  !value ||
  value.includes('your_key_id') ||
  value.includes('your_razorpay_key_secret') ||
  value.includes('your_razorpay_webhook_secret');

const getRazorpayKeyId = () => {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  if (isPlaceholder(keyId)) {
    throw new AppError(
      'Razorpay is not configured on the server. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.',
      503
    );
  }
  return keyId;
};

const getRazorpayClient = () => {
  const keyId = getRazorpayKeyId();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (isPlaceholder(keySecret)) {
    throw new AppError(
      'Razorpay is not configured on the server. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.',
      503
    );
  }
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
};

const createRazorpayOrder = async ({ amountInRupees, receipt, notes = {} }) => {
  const client = getRazorpayClient();
  const amountPaise = Math.round(Number(amountInRupees) * 100);
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    throw new AppError('Payment amount must be at least ₹1.', 400);
  }

  return client.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt: String(receipt).slice(0, 40),
    notes,
  });
};

const fetchOrderPayments = async (orderId) => {
  if (!orderId) {
    throw new AppError('Razorpay order ID is required.', 400);
  }
  const client = getRazorpayClient();
  return client.orders.fetchPayments(orderId);
};

const verifyPaymentSignature = ({ orderId, paymentId, signature }) => {
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (isPlaceholder(keySecret) || !orderId || !paymentId || !signature) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
};

const verifyWebhookSignature = ({ rawBody, signature }) => {
  const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  if (isPlaceholder(webhookSecret) || !rawBody || !signature) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
};

module.exports = {
  getRazorpayKeyId,
  createRazorpayOrder,
  fetchOrderPayments,
  verifyPaymentSignature,
  verifyWebhookSignature,
};
