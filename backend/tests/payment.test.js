const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const request = require('supertest');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_12345';

const app = require('../app');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { verifyPaymentSignature, verifyWebhookSignature } = require('../services/razorpayService');
const { buildRegistrationsCsv } = require('../utils/csvExport');

describe('Razorpay Signature & Webhook Verification', () => {
  const originalSecret = process.env.RAZORPAY_KEY_SECRET;
  const originalWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  beforeEach(() => {
    process.env.RAZORPAY_KEY_SECRET = 'test_secret_abc123';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_xyz';
  });

  afterEach(() => {
    process.env.RAZORPAY_KEY_SECRET = originalSecret;
    process.env.RAZORPAY_WEBHOOK_SECRET = originalWebhookSecret;
  });

  it('verifies valid Razorpay payment signature and rejects tampered ones', () => {
    const orderId = 'order_Test123';
    const paymentId = 'pay_Test456';
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    assert.equal(verifyPaymentSignature({ orderId, paymentId, signature: validSig }), true);
    assert.equal(
      verifyPaymentSignature({ orderId, paymentId, signature: 'tampered_signature_000' }),
      false
    );
  });

  it('verifies valid Razorpay webhook signature and rejects invalid ones', () => {
    const rawBody = Buffer.from(JSON.stringify({ event: 'payment.captured' }), 'utf8');
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    assert.equal(verifyWebhookSignature({ rawBody, signature: validSig }), true);
    assert.equal(verifyWebhookSignature({ rawBody, signature: 'bad_sig' }), false);
  });
});

describe('Payment API & Registration Guards (Mocked DB)', () => {
  const origEventFindById = Event.findById;
  const origRegCount = Registration.countDocuments;
  const origRegFindOne = Registration.findOne;
  const origRegFindById = Registration.findById;

  afterEach(() => {
    Event.findById = origEventFindById;
    Registration.countDocuments = origRegCount;
    Registration.findOne = origRegFindOne;
    Registration.findById = origRegFindById;
  });

  it('blocks direct POST /api/events/:id/register for paid events with fee > 0', async () => {
    const eventId = new mongoose.Types.ObjectId();
    Event.findById = async () => ({
      _id: eventId,
      slug: 'paid-hackathon',
      isPublished: true,
      eventStatus: 'upcoming',
      registrationStatus: 'open',
      registrationDeadline: new Date(Date.now() + 86400000),
      maxParticipants: 0,
      isPaid: true,
      pricingCategories: [
        {
          categoryId: 'solo-pass',
          entryType: 'solo',
          name: 'Solo Pass',
          minTeamSize: 1,
          maxTeamSize: 1,
          fee: 199,
        },
      ],
      formFields: [
        { fieldId: 'name', type: 'text', label: 'Full Name', required: true },
        { fieldId: 'email', type: 'email', label: 'Email', required: true },
      ],
    });
    Registration.countDocuments = async () => 0;
    Registration.findOne = async () => null;

    const res = await request(app)
      .post(`/api/events/${eventId}/register`)
      .send({
        answers: JSON.stringify({ name: 'Parth', email: 'parth@example.com' }),
        pricingCategoryId: 'solo-pass',
      });

    assert.equal(res.status, 400);
    assert.match(res.body.message, /paid event/i);
  });

  it('rejects /api/payments/verify when parameters are missing', async () => {
    const res = await request(app).post('/api/payments/verify').send({});
    assert.equal(res.status, 400);
    assert.match(res.body.message, /missing payment verification/i);
  });

  it('exports payment columns in CSV for paid events', () => {
    const csv = buildRegistrationsCsv(
      { isPaid: true, formFields: [{ fieldId: 'name', label: 'Full Name', type: 'text' }] },
      [
        {
          registrationCode: 'REG-2026-ABC12',
          studentName: 'Parth',
          email: 'parth@example.com',
          registrationStatus: 'confirmed',
          registeredAt: new Date('2026-01-01T00:00:00Z'),
          pricingCategoryName: 'Solo Pass',
          entryType: 'solo',
          teamSize: 1,
          feeAmount: 199,
          paymentStatus: 'paid',
          razorpayPaymentId: 'pay_Test999',
          answers: { name: 'Parth' },
        },
      ]
    );

    assert.match(csv, /"Pricing Category","Entry Type","Team Size","Team Members","Fee \(INR\)","Payment Status","Razorpay Payment ID"/);
    assert.match(csv, /"Solo Pass","solo","1","","199","paid","pay_Test999"/);
  });
});
