const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_12345';

const app = require('../app');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { parseAndValidateTeamMembers } = require('../controllers/registrationController');
const { generateRegistrationQrBuffer } = require('../services/qrService');
const { generateReceiptPdfBuffer } = require('../services/receiptPdfService');
const { buildRegistrationsCsv } = require('../utils/csvExport');

describe('Structured Team Member Validation', () => {
  it('accepts valid duo and team member arrays', () => {
    const duo = parseAndValidateTeamMembers(
      JSON.stringify([{ name: 'Aarav', email: 'AARAV@COLLEGE.EDU', prn: '2201001' }]),
      1,
      'leader@college.edu'
    );
    assert.deepEqual(duo, [{ name: 'Aarav', email: 'aarav@college.edu', prn: '2201001' }]);

    const team = parseAndValidateTeamMembers(
      [
        { name: 'Member Two', email: 'two@college.edu', prn: '2201002' },
        { name: 'Member Three', email: 'three@college.edu', prn: '2201003' },
      ],
      2,
      'leader@college.edu'
    );
    assert.equal(team.length, 2);
  });

  it('rejects wrong count, missing fields, invalid email, and duplicate emails', () => {
    assert.throws(() => parseAndValidateTeamMembers([], 1, 'leader@college.edu'), /all 1 additional teammate/i);
    assert.throws(
      () => parseAndValidateTeamMembers([{ name: 'A', email: 'bad-email', prn: '123' }], 1, 'l@c.edu'),
      /valid email/i
    );
    assert.throws(
      () => parseAndValidateTeamMembers([{ name: 'A', email: 'a@c.edu', prn: '' }], 1, 'l@c.edu'),
      /PRN is required/i
    );
    assert.throws(
      () => parseAndValidateTeamMembers([{ name: 'A', email: 'leader@college.edu', prn: '123' }], 1, 'leader@college.edu'),
      /duplicate email/i
    );
  });
});

describe('QR Pass PNG & Receipt PDF Generation', () => {
  it('generates a valid QR PNG buffer with blended logo and a valid receipt PDF buffer', async () => {
    const event = {
      _id: new mongoose.Types.ObjectId(),
      title: 'Oyster Hackathon',
      slug: 'oyster-hackathon',
      eventDate: new Date('2026-12-31T09:00:00Z'),
      venue: 'Auditorium',
      whatsappConfig: { enabled: true, inviteLink: 'https://chat.whatsapp.com/AbCd123' },
    };
    const registration = {
      _id: new mongoose.Types.ObjectId(),
      registrationCode: 'REG-2026-OKC99',
      studentName: 'Parth',
      email: 'parth@college.edu',
      registrationStatus: 'confirmed',
      registeredAt: new Date('2026-12-30T10:00:00Z'),
      isPaidRegistration: true,
      pricingCategoryName: 'Team Pass',
      entryType: 'team',
      teamSize: 2,
      teamMembers: [{ name: 'Aarav', email: 'aarav@college.edu', prn: '2201001' }],
      feeAmount: 299,
      paymentStatus: 'paid',
      razorpayPaymentId: 'pay_TestPdf123',
    };

    const qrBuffer = await generateRegistrationQrBuffer(registration, event);
    assert.ok(Buffer.isBuffer(qrBuffer) && qrBuffer.length > 500);
    // PNG magic header
    assert.deepEqual(Array.from(qrBuffer.subarray(0, 4)), [0x89, 0x50, 0x4e, 0x47]);

    const pdfBuffer = await generateReceiptPdfBuffer({ registration, event, qrBuffer });
    assert.ok(Buffer.isBuffer(pdfBuffer) && pdfBuffer.length > 1000);
    assert.equal(pdfBuffer.subarray(0, 5).toString('utf8'), '%PDF-');
    const pageMatches = pdfBuffer.toString('latin1').match(/\/Type\s*\/Page(?!s)\b/g) || [];
    assert.equal(pageMatches.length, 1, `Expected 1-page PDF receipt, got ${pageMatches.length} pages`);
  });
});

describe('My Pass Lookup & Receipt API (Mocked DB)', () => {
  const origRegFindOne = Registration.findOne;
  const origEventFindById = Event.findById;

  afterEach(() => {
    Registration.findOne = origRegFindOne;
    Event.findById = origEventFindById;
  });

  it('requires both email and registrationCode for lookup', async () => {
    const res = await request(app).post('/api/registrations/lookup').send({ email: 'parth@college.edu' });
    assert.equal(res.status, 400);
  });

  it('returns registration pass details and receipt PDF for valid lookup', async () => {
    const eventId = new mongoose.Types.ObjectId();
    const mockReg = {
      _id: new mongoose.Types.ObjectId(),
      eventId,
      registrationCode: 'REG-2026-XYZ11',
      studentName: 'Parth',
      email: 'parth@college.edu',
      registrationStatus: 'confirmed',
      registeredAt: new Date('2026-12-30T09:00:00Z'),
      isPaidRegistration: true,
      pricingCategoryName: 'Duo Pass',
      entryType: 'duo',
      teamSize: 2,
      teamMembers: [{ name: 'Aarav', email: 'aarav@college.edu', prn: '2201001' }],
      feeAmount: 199,
      paymentStatus: 'paid',
      razorpayOrderId: 'order_123',
      razorpayPaymentId: 'pay_456',
      paidAt: new Date('2026-12-30T09:05:00Z'),
      answers: {},
      uploadedFiles: [],
    };
    const mockEvent = {
      _id: eventId,
      title: 'Code Sprint',
      slug: 'code-sprint',
      eventDate: new Date('2027-01-10T10:00:00Z'),
      venue: 'Lab 1',
      emailConfig: { enabled: true },
      whatsappConfig: { enabled: true, inviteLink: 'https://chat.whatsapp.com/TestGroup1' },
    };

    Registration.findOne = async (query) => {
      if (query.email === 'parth@college.edu' && query.registrationCode === 'REG-2026-XYZ11') {
        return mockReg;
      }
      return null;
    };
    Event.findById = async () => mockEvent;

    const lookupRes = await request(app)
      .post('/api/registrations/lookup')
      .send({ email: 'PARTH@COLLEGE.EDU', registrationCode: 'reg-2026-xyz11' });

    assert.equal(lookupRes.status, 200);
    assert.equal(lookupRes.body.data.registration.registrationCode, 'REG-2026-XYZ11');
    assert.equal(lookupRes.body.data.registration.teamMembers.length, 1);
    assert.equal(lookupRes.body.data.registration.event.whatsappConfig.enabled, true);

    const receiptRes = await request(app)
      .get('/api/registrations/receipt')
      .query({ email: 'parth@college.edu', registrationCode: 'REG-2026-XYZ11' })
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    assert.equal(receiptRes.status, 200);
    assert.match(receiptRes.headers['content-type'], /application\/pdf/);
    assert.equal(receiptRes.body.subarray(0, 5).toString('utf8'), '%PDF-');
  });

  it('exports formatted Team Members column in paid event CSV', () => {
    const csv = buildRegistrationsCsv(
      { isPaid: true, formFields: [] },
      [
        {
          registrationCode: 'REG-2026-TEAM1',
          studentName: 'Parth',
          email: 'parth@college.edu',
          registrationStatus: 'confirmed',
          registeredAt: new Date('2026-12-30T00:00:00Z'),
          pricingCategoryName: 'Duo Pass',
          entryType: 'duo',
          teamSize: 2,
          teamMembers: [{ name: 'Aarav', email: 'aarav@college.edu', prn: '2201001' }],
          feeAmount: 199,
          paymentStatus: 'paid',
          razorpayPaymentId: 'pay_Duo1',
          answers: {},
        },
      ]
    );
    assert.match(csv, /"Team Members"/);
    assert.match(csv, /"Aarav \(2201001, aarav@college\.edu\)"/);
  });
});

const {
  computePaymentSummaryData,
  reconcileRegistrationWithRazorpay,
} = require('../controllers/paymentController');

describe('Event Clone & Payment Reconciliation Auth Guards', () => {
  it('protects clone, payment summary, and Razorpay sync endpoints with admin auth', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const res1 = await request(app).post(`/api/events/${fakeId}/clone`);
    assert.equal(res1.status, 401);

    const res2 = await request(app).get('/api/payments/summary');
    assert.equal(res2.status, 401);

    const res3 = await request(app).post(`/api/payments/sync/${fakeId}`);
    assert.equal(res3.status, 401);

    const res4 = await request(app).post('/api/payments/sync-all');
    assert.equal(res4.status, 401);
  });
});

describe('Payment Summary & Razorpay Reconciliation Logic', () => {
  it('aggregates totalCollected, status counts, category breakdown, and pendingItems', () => {
    const evtId = new mongoose.Types.ObjectId();
    const summary = computePaymentSummaryData([
      {
        _id: new mongoose.Types.ObjectId(),
        eventId: { _id: evtId, title: 'Hackathon' },
        pricingCategoryId: 'solo',
        pricingCategoryName: 'Solo Pass',
        entryType: 'solo',
        feeAmount: 199,
        paymentStatus: 'paid',
        registrationStatus: 'confirmed',
        razorpayOrderId: 'order_paid1',
      },
      {
        _id: new mongoose.Types.ObjectId(),
        eventId: { _id: evtId, title: 'Hackathon' },
        pricingCategoryId: 'team',
        pricingCategoryName: 'Team Pass',
        entryType: 'team',
        feeAmount: 499,
        paymentStatus: 'paid',
        registrationStatus: 'confirmed',
        razorpayOrderId: 'order_paid2',
      },
      {
        _id: new mongoose.Types.ObjectId(),
        eventId: { _id: evtId, title: 'Hackathon' },
        pricingCategoryId: 'solo',
        pricingCategoryName: 'Solo Pass',
        entryType: 'solo',
        feeAmount: 199,
        paymentStatus: 'pending',
        registrationStatus: 'pending',
        razorpayOrderId: 'order_pend1',
        studentName: 'Pending Student',
        email: 'pend@college.edu',
        registrationCode: 'REG-2026-PEND1',
      },
      {
        _id: new mongoose.Types.ObjectId(),
        eventId: { _id: evtId, title: 'Hackathon' },
        pricingCategoryId: 'solo',
        pricingCategoryName: 'Solo Pass',
        entryType: 'solo',
        feeAmount: 199,
        paymentStatus: 'failed',
        registrationStatus: 'pending',
        razorpayOrderId: 'order_fail1',
      },
    ]);

    assert.equal(summary.totalCollected, 698);
    assert.equal(summary.pendingAmount, 199);
    assert.deepEqual(summary.counts, { total: 4, paid: 2, pending: 1, failed: 1, refunded: 0 });
    assert.equal(summary.byCategory[0].categoryName, 'Team Pass');
    assert.equal(summary.byCategory[0].collected, 499);
    assert.equal(summary.pendingItems.length, 2);
  });

  it('reconciles captured, authorized, failed, and empty orders from Razorpay', async () => {
    const makeReg = (overrides = {}) => ({
      _id: new mongoose.Types.ObjectId(),
      razorpayOrderId: 'order_test',
      paymentStatus: 'pending',
      registrationStatus: 'pending',
      razorpayPaymentId: '',
      paidAt: null,
      saveCalled: false,
      async save() {
        this.saveCalled = true;
        return this;
      },
      ...overrides,
    });

    const capturedReg = makeReg();
    const capturedRes = await reconcileRegistrationWithRazorpay(capturedReg, null, async () => ({
      items: [{ id: 'pay_cap1', status: 'captured', created_at: 1700000000 }],
    }));
    assert.equal(capturedRes.outcome, 'confirmed');
    assert.equal(capturedReg.paymentStatus, 'paid');
    assert.equal(capturedReg.registrationStatus, 'confirmed');
    assert.equal(capturedReg.razorpayPaymentId, 'pay_cap1');
    assert.equal(capturedReg.saveCalled, true);

    const authReg = makeReg();
    const authRes = await reconcileRegistrationWithRazorpay(authReg, null, async () => ({
      items: [{ id: 'pay_auth1', status: 'authorized' }],
    }));
    assert.equal(authRes.outcome, 'authorized');
    assert.equal(authReg.paymentStatus, 'pending');

    const failReg = makeReg();
    const failRes = await reconcileRegistrationWithRazorpay(failReg, null, async () => ({
      items: [{ id: 'pay_fail1', status: 'failed', error_description: 'Insufficient funds' }],
    }));
    assert.equal(failRes.outcome, 'failed');
    assert.equal(failReg.paymentStatus, 'failed');
    assert.equal(failReg.saveCalled, true);

    const emptyReg = makeReg();
    const emptyRes = await reconcileRegistrationWithRazorpay(emptyReg, null, async () => ({
      items: [],
    }));
    assert.equal(emptyRes.outcome, 'pending');
    assert.equal(emptyReg.saveCalled, false);
  });
});

describe('Independent Team Member Rows (teamGroupId)', () => {
  it('excludes child team member entries from payment revenue & order counts', () => {
    const evtId = new mongoose.Types.ObjectId();
    const summary = computePaymentSummaryData([
      {
        _id: new mongoose.Types.ObjectId(),
        eventId: { _id: evtId, title: 'C Marathon' },
        pricingCategoryId: 'duo',
        pricingCategoryName: 'Duo Entry',
        entryType: 'duo',
        feeAmount: 159,
        paymentStatus: 'paid',
        registrationStatus: 'confirmed',
        isTeamMemberEntry: false,
        teamGroupId: 'TEAM-2026-AB123',
        memberNumber: 1,
        razorpayOrderId: 'order_duo_1',
      },
      {
        _id: new mongoose.Types.ObjectId(),
        eventId: { _id: evtId, title: 'C Marathon' },
        pricingCategoryId: 'duo',
        pricingCategoryName: 'Duo Entry',
        entryType: 'duo',
        feeAmount: 0,
        paymentStatus: 'paid',
        registrationStatus: 'confirmed',
        isTeamMemberEntry: true,
        teamGroupId: 'TEAM-2026-AB123',
        memberNumber: 2,
        razorpayOrderId: 'order_duo_1',
      },
    ]);

    assert.equal(summary.totalCollected, 159);
    assert.equal(summary.counts.paid, 1);
    assert.equal(summary.counts.total, 1);
  });
});

describe('Option A: Individual QR Passes per Team Member', () => {
  it('generates a strictly 1-page receipt PDF with individual QR passes for duo/team', async () => {
    const event = {
      _id: new mongoose.Types.ObjectId(),
      title: 'C Marathon',
      slug: 'c-marathon',
      eventDate: new Date('2027-01-10T09:00:00Z'),
      venue: 'Lab Complex',
      formFields: [{ fieldId: 'prn', label: 'PRN', type: 'text' }],
      whatsappConfig: { enabled: true, inviteLink: 'https://chat.whatsapp.com/TeamPass' },
    };
    const leaderId = new mongoose.Types.ObjectId();
    const mateId = new mongoose.Types.ObjectId();
    const leaderReg = {
      _id: leaderId,
      registrationCode: 'REG-2026-LDR01',
      studentName: 'Aarav Kulkarni',
      email: 'aarav@ritindia.edu',
      answers: { prn: '2303001' },
      registrationStatus: 'confirmed',
      registeredAt: new Date('2026-12-31T10:00:00Z'),
      isPaidRegistration: true,
      pricingCategoryName: 'Duo Entry',
      entryType: 'duo',
      teamSize: 2,
      teamGroupId: 'TEAM-2026-DUO01',
      memberNumber: 1,
      teamMembers: [{ name: 'Riya Deshmukh', email: 'riya@ritindia.edu', prn: '2303002' }],
      feeAmount: 159,
      paymentStatus: 'paid',
      razorpayPaymentId: 'pay_DuoMultiQR',
    };
    const teamRegistrations = [
      {
        _id: leaderId,
        registrationCode: 'REG-2026-LDR01',
        studentName: 'Aarav Kulkarni',
        email: 'aarav@ritindia.edu',
        memberNumber: 1,
      },
      {
        _id: mateId,
        registrationCode: 'REG-2026-MAT02',
        studentName: 'Riya Deshmukh',
        email: 'riya@ritindia.edu',
        memberNumber: 2,
      },
    ];

    const pdfBuffer = await generateReceiptPdfBuffer({
      registration: leaderReg,
      event,
      teamRegistrations,
    });
    assert.ok(Buffer.isBuffer(pdfBuffer) && pdfBuffer.length > 2000);
    assert.equal(pdfBuffer.subarray(0, 5).toString('utf8'), '%PDF-');
    const pageMatches = pdfBuffer.toString('latin1').match(/\/Type\s*\/Page(?!s)\b/g) || [];
    assert.equal(pageMatches.length, 1, `Expected 1-page multi-QR PDF, got ${pageMatches.length} pages`);
  });
});
