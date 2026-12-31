const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_12345';

const app = require('../app');
const Admin = require('../models/Admin');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const InterviewPanel = require('../models/InterviewPanel');
const { reconcileRegistrationWithRazorpay } = require('../controllers/paymentController');

describe('Regression Fixes Verification', () => {
  const origPanelFindOne = InterviewPanel.findOne;
  const origEventFindById = Event.findById;
  const origEventFindOne = Event.findOne;
  const origRegFindById = Registration.findById;
  const origRegAggregate = Registration.aggregate;
  const origAdminFindById = Admin.findById;
  const origKeySecret = process.env.RAZORPAY_KEY_SECRET;

  afterEach(() => {
    InterviewPanel.findOne = origPanelFindOne;
    Event.findById = origEventFindById;
    Event.findOne = origEventFindOne;
    Registration.findById = origRegFindById;
    Registration.aggregate = origRegAggregate;
    Admin.findById = origAdminFindById;
    process.env.RAZORPAY_KEY_SECRET = origKeySecret;
  });

  it('Fix #1: GET panel portal info and POST login do not crash with viewData ReferenceError', async () => {
    const panelId = new mongoose.Types.ObjectId();
    const eventId = new mongoose.Types.ObjectId();

    InterviewPanel.findOne = () => ({
      select: () => ({
        lean: async () => ({
          _id: panelId,
          eventId,
          name: 'Panel 1',
          slug: 'panel1',
          password: '',
          interviewers: [{ name: 'Alice' }],
          evaluationCriteria: [],
        }),
      }),
    });

    Event.findById = () => ({
      select: () => ({
        lean: async () => ({
          _id: eventId,
          title: 'Core Recruitment',
          slug: 'core-recruitment',
          eventDate: new Date('2027-01-10T10:00:00Z'),
          venue: 'Seminar Hall',
        }),
      }),
    });

    const infoRes = await request(app).get('/api/recruitment/panel-portal/panel1');
    assert.equal(infoRes.status, 200);
    assert.equal(infoRes.body.data.event.title, 'Core Recruitment');

    const loginRes = await request(app)
      .post('/api/recruitment/panel-portal/panel1/login')
      .send({ memberName: 'Alice' });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.data.event.title, 'Core Recruitment');
    assert.ok(loginRes.body.data.token);
  });

  it('Fix #4: strips whatsappConfig.inviteLink for unauthenticated event reads', async () => {
    const eventId = new mongoose.Types.ObjectId();
    Event.findOne = () => ({
      lean: async () => ({
        _id: eventId,
        title: 'Secret WA Event',
        slug: 'secret-wa-event',
        isPublished: true,
        whatsappConfig: {
          enabled: true,
          inviteLink: 'https://chat.whatsapp.com/SecretInvite123',
        },
        formFields: [],
      }),
    });
    Registration.aggregate = async () => [];

    const res = await request(app).get('/api/events/secret-wa-event');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.event.whatsappConfig.enabled, true);
    assert.equal(res.body.data.event.whatsappConfig.inviteLink, '');
  });

  it('Fix #5: accepts payment verification and reconciliation on an earlier retry order ID', async () => {
    process.env.RAZORPAY_KEY_SECRET = 'test_secret_retry_123';
    const regId = new mongoose.Types.ObjectId();
    const eventId = new mongoose.Types.ObjectId();
    const oldOrderId = 'order_old_111';
    const newOrderId = 'order_new_222';
    const paymentId = 'pay_old_captured';

    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${oldOrderId}|${paymentId}`)
      .digest('hex');

    const regDoc = {
      _id: regId,
      eventId,
      registrationCode: 'REG-2026-RETRY',
      studentName: 'Parth',
      email: 'parth@college.edu',
      registrationStatus: 'pending',
      isPaidRegistration: true,
      paymentStatus: 'pending',
      razorpayOrderId: newOrderId,
      razorpayOrderIds: [oldOrderId, newOrderId],
      razorpayPaymentId: '',
      razorpaySignature: '',
      paidAt: null,
      async save() {
        return this;
      },
    };

    Registration.findById = async () => regDoc;
    Event.findById = async () => ({
      _id: eventId,
      title: 'Paid Workshop',
      slug: 'paid-workshop',
      eventDate: new Date(),
      venue: 'Lab 1',
      emailConfig: { enabled: false },
      whatsappConfig: { enabled: false, inviteLink: '' },
    });

    const verifyRes = await request(app).post('/api/payments/verify').send({
      registrationId: String(regId),
      razorpay_order_id: oldOrderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: validSig,
    });

    assert.equal(verifyRes.status, 200);
    assert.equal(regDoc.paymentStatus, 'paid');
    assert.equal(regDoc.registrationStatus, 'confirmed');
    assert.equal(regDoc.razorpayOrderId, oldOrderId);
    assert.equal(regDoc.razorpayPaymentId, paymentId);

    // Also test reconcileRegistrationWithRazorpay scanning earlier order IDs
    const syncDoc = {
      _id: new mongoose.Types.ObjectId(),
      razorpayOrderId: newOrderId,
      razorpayOrderIds: [oldOrderId, newOrderId],
      paymentStatus: 'pending',
      registrationStatus: 'pending',
      razorpayPaymentId: '',
      paidAt: null,
      async save() {
        return this;
      },
    };
    const syncRes = await reconcileRegistrationWithRazorpay(syncDoc, null, async (ordId) => {
      if (ordId === oldOrderId) {
        return { items: [{ id: 'pay_from_old', status: 'captured', created_at: 1700000000 }] };
      }
      return { items: [] };
    });
    assert.equal(syncRes.outcome, 'confirmed');
    assert.equal(syncDoc.razorpayOrderId, oldOrderId);
    assert.equal(syncDoc.razorpayPaymentId, 'pay_from_old');
  });

  it('Fix #6: blocks confirming an unpaid paid registration unless confirmUnpaidOverride is true', async () => {
    const adminId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ id: String(adminId) }, process.env.JWT_SECRET);
    Admin.findById = async () => ({ _id: adminId, role: 'admin', email: 'admin@club.edu' });

    const regDoc = {
      _id: new mongoose.Types.ObjectId(),
      isPaidRegistration: true,
      paymentStatus: 'pending',
      registrationStatus: 'pending',
      async save() {
        return this;
      },
      async populate() {
        return this;
      },
    };
    Registration.findById = async () => regDoc;

    const blockedRes = await request(app)
      .put(`/api/registrations/${regDoc._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ registrationStatus: 'confirmed' });
    assert.equal(blockedRes.status, 400);
    assert.match(blockedRes.body.message, /unpaid registration/i);
    assert.equal(regDoc.registrationStatus, 'pending');

    const overrideRes = await request(app)
      .put(`/api/registrations/${regDoc._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ registrationStatus: 'confirmed', confirmUnpaidOverride: true });
    assert.equal(overrideRes.status, 200);
    assert.equal(regDoc.registrationStatus, 'confirmed');
  });
});
