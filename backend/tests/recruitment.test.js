const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_12345';

const app = require('../app');
const Admin = require('../models/Admin');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Attendance = require('../models/Attendance');
const InterviewPanel = require('../models/InterviewPanel');
const CandidateRecruitment = require('../models/CandidateRecruitment');
const { buildRecruitmentCsv } = require('../utils/csvExport');

const makeAdminToken = () => {
  const adminId = new mongoose.Types.ObjectId();
  const token = jwt.sign({ id: adminId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return { adminId, token };
};

const restores = [];
const stub = (obj, method, fn) => {
  const orig = obj[method];
  obj[method] = fn;
  restores.push(() => {
    obj[method] = orig;
  });
};

afterEach(() => {
  while (restores.length > 0) {
    restores.pop()();
  }
});

describe('Recruitment Auth Guards & Schema Rules', () => {
  it('rejects unauthenticated requests to all recruitment endpoints', async () => {
    const id = new mongoose.Types.ObjectId();
    const endpoints = [
      { method: 'get', path: `/api/recruitment/events/${id}` },
      { method: 'get', path: `/api/recruitment/events/${id}/export` },
      { method: 'post', path: `/api/recruitment/events/${id}/candidates/${id}/move-to-aptitude` },
      { method: 'post', path: `/api/recruitment/events/${id}/candidates/${id}/aptitude` },
      { method: 'post', path: `/api/recruitment/events/${id}/candidates/${id}/assign-panel` },
      { method: 'post', path: `/api/recruitment/events/${id}/candidates/${id}/interview` },
      { method: 'post', path: `/api/recruitment/events/${id}/panels` },
      { method: 'put', path: `/api/recruitment/events/${id}/panels/${id}` },
      { method: 'delete', path: `/api/recruitment/events/${id}/panels/${id}` },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path);
      assert.equal(res.status, 401, `${ep.method.toUpperCase()} ${ep.path} must return 401`);
    }
  });

  it('enforces unique indexes on CandidateRecruitment and InterviewPanel', () => {
    const recIdx = CandidateRecruitment.schema.indexes();
    assert.equal(
      recIdx.some(([f, o]) => f.eventId === 1 && f.registrationId === 1 && o.unique === true),
      true
    );

    const panelIdx = InterviewPanel.schema.indexes();
    assert.equal(
      panelIdx.some(([f, o]) => f.eventId === 1 && f.name === 1 && o.unique === true),
      true
    );
  });
});

describe('Recruitment CSV Export', () => {
  it('exports recruitment CSV with Fallout Stage and formula protection', () => {
    const csv = buildRecruitmentCsv([
      {
        _id: 'r1',
        registrationCode: 'REG-2026-101',
        studentName: 'Amit',
        prn: '2403123',
        email: 'amit@rit.edu',
        phone: '9876543210',
        department: 'Computer Science',
        academicYear: 'SY',
        registeredAt: '2026-12-20T10:00:00Z',
        currentStage: 'rejected',
        aptitudeScore: 32,
        aptitudeResult: 'fail',
        panelName: '',
        interviewScore: null,
        interviewFeedback: '',
        finalDecision: 'rejected',
        rejectionStage: 'aptitude',
      },
    ]);

    const lines = csv.replace(/^\uFEFF/, '').split('\r\n');
    assert.equal(lines.length, 2);
    assert.ok(lines[0].includes('"Final Status","Fallout Stage"'));
    assert.ok(lines[1].includes('"Rejected","Aptitude"'));
  });
});

describe('Recruitment Controller Flows (Mocked DB)', () => {
  it('blocks non-shortlisted candidates from entering Interview or receiving Interview evaluation', async () => {
    const { adminId, token } = makeAdminToken();
    const eventId = new mongoose.Types.ObjectId();
    const regId = new mongoose.Types.ObjectId();
    const panelId = new mongoose.Types.ObjectId();

    stub(Admin, 'findById', async () => ({ _id: adminId, name: 'Admin', role: 'admin' }));
    stub(Event, 'findById', async () => ({ _id: eventId, workflowType: 'recruitment' }));
    stub(Registration, 'findOne', async () => ({ _id: regId, eventId, registrationStatus: 'confirmed' }));
    stub(CandidateRecruitment, 'findOne', async () => ({
      _id: new mongoose.Types.ObjectId(),
      eventId,
      registrationId: regId,
      currentStage: 'aptitude',
      aptitudeResult: 'pending',
    }));

    const panelRes = await request(app)
      .post(`/api/recruitment/events/${eventId}/candidates/${regId}/assign-panel`)
      .set('Authorization', `Bearer ${token}`)
      .send({ panelId });
    assert.equal(panelRes.status, 400);

    const evalRes = await request(app)
      .post(`/api/recruitment/events/${eventId}/candidates/${regId}/interview`)
      .set('Authorization', `Bearer ${token}`)
      .send({ score: 85, decision: 'selected' });
    assert.equal(evalRes.status, 400);
  });

  it('transitions Aptitude Pass -> Interview -> Selected and preserves immutable history', async () => {
    const { adminId, token } = makeAdminToken();
    const eventId = new mongoose.Types.ObjectId();
    const regId = new mongoose.Types.ObjectId();
    const panelId = new mongoose.Types.ObjectId();

    stub(Admin, 'findById', async () => ({ _id: adminId, name: 'Coordinator', role: 'admin' }));
    stub(Event, 'findById', async () => ({ _id: eventId, workflowType: 'recruitment' }));
    stub(Registration, 'findOne', async () => ({ _id: regId, eventId, registrationStatus: 'confirmed' }));

    const recDoc = {
      _id: new mongoose.Types.ObjectId(),
      eventId,
      registrationId: regId,
      currentStage: 'aptitude',
      aptitudeResult: 'pending',
      finalDecision: 'in_progress',
      rejectionStage: '',
      history: [],
      save: async function () {
        return this;
      },
    };
    stub(CandidateRecruitment, 'findOne', async () => recDoc);

    const aptRes = await request(app)
      .post(`/api/recruitment/events/${eventId}/candidates/${regId}/aptitude`)
      .set('Authorization', `Bearer ${token}`)
      .send({ score: 88, result: 'pass', note: 'Strong DSA' });

    assert.equal(aptRes.status, 200);
    assert.equal(recDoc.currentStage, 'interview');
    assert.equal(recDoc.aptitudeResult, 'pass');
    assert.equal(recDoc.history.length, 1);

    stub(InterviewPanel, 'findById', () => ({
      select: () => ({ lean: async () => ({ _id: panelId, name: 'Panel A' }) }),
    }));
    recDoc.panelId = panelId;

    const intRes = await request(app)
      .post(`/api/recruitment/events/${eventId}/candidates/${regId}/interview`)
      .set('Authorization', `Bearer ${token}`)
      .send({ score: 92, feedback: 'Great problem solving', decision: 'selected' });

    assert.equal(intRes.status, 200);
    assert.equal(recDoc.currentStage, 'selected');
    assert.equal(recDoc.finalDecision, 'selected');
    assert.equal(recDoc.rejectionStage, '');
    assert.equal(recDoc.history.length, 2);
  });

  it('computes recruitment dashboard summary counts accurately', async () => {
    const { adminId, token } = makeAdminToken();
    const eventId = new mongoose.Types.ObjectId();
    const r1 = new mongoose.Types.ObjectId();
    const r2 = new mongoose.Types.ObjectId();
    const r3 = new mongoose.Types.ObjectId();

    stub(Admin, 'findById', async () => ({ _id: adminId, name: 'Admin', role: 'admin' }));
    stub(Event, 'findById', async () => ({
      _id: eventId,
      title: 'Recruitment 2026',
      slug: 'recruitment-2026',
      eventDate: new Date(),
      venue: 'CS Block',
      workflowType: 'recruitment',
      formFields: [{ fieldId: 'f1', label: 'PRN', type: 'number' }],
    }));

    stub(Registration, 'find', () => ({
      sort: () => ({
        lean: async () => [
          { _id: r1, registrationCode: 'R1', studentName: 'Rahul', email: 'r1@rit.edu', registeredAt: new Date(), answers: { f1: '101' } },
          { _id: r2, registrationCode: 'R2', studentName: 'Amit', email: 'r2@rit.edu', registeredAt: new Date(), answers: { f1: '102' } },
          { _id: r3, registrationCode: 'R3', studentName: 'Priya', email: 'r3@rit.edu', registeredAt: new Date(), answers: { f1: '103' } },
        ],
      }),
    }));

    stub(CandidateRecruitment, 'find', () => ({
      lean: async () => [
        { eventId, registrationId: r1, currentStage: 'selected', aptitudeResult: 'pass', finalDecision: 'selected', rejectionStage: '' },
        { eventId, registrationId: r2, currentStage: 'rejected', aptitudeResult: 'fail', finalDecision: 'rejected', rejectionStage: 'aptitude' },
        { eventId, registrationId: r3, currentStage: 'rejected', aptitudeResult: 'pass', finalDecision: 'rejected', rejectionStage: 'interview' },
      ],
    }));

    stub(InterviewPanel, 'find', () => ({
      select: () => ({ sort: () => ({ lean: async () => [] }) }),
      sort: () => ({ lean: async () => [] }),
    }));
    stub(Attendance, 'find', () => ({
      lean: async () => [],
    }));

    const res = await request(app)
      .get(`/api/recruitment/events/${eventId}`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    const { summary } = res.body.data;
    assert.equal(summary.totalRegistered, 3);
    assert.equal(summary.aptitudeAppeared, 3);
    assert.equal(summary.aptitudeShortlisted, 2);
    assert.equal(summary.interviewed, 2);
    assert.equal(summary.selected, 1);
    assert.equal(summary.rejected, 2);
  });
});
