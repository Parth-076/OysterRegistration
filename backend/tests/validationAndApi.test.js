const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcrypt');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_12345';

const app = require('../app');
const Admin = require('../models/Admin');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const {
  validateSubmissionAgainstForm,
  extractIdentityFields,
} = require('../services/formValidationService');
const { buildRegistrationsCsv } = require('../utils/csvExport');

describe('Backend Health & Auth Guards', () => {
  it('GET /api/health returns 200 OK', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
  });

  it('rejects unauthenticated access to protected admin endpoints', async () => {
    const endpoints = [
      { method: 'get', path: '/api/auth/me' },
      { method: 'put', path: '/api/auth/settings' },
      { method: 'get', path: '/api/dashboard/stats' },
      { method: 'post', path: '/api/events' },
      { method: 'put', path: '/api/events/507f1f77bcf86cd799439011' },
      { method: 'delete', path: '/api/events/507f1f77bcf86cd799439011' },
      { method: 'get', path: '/api/events/507f1f77bcf86cd799439011/registrations' },
      { method: 'get', path: '/api/events/507f1f77bcf86cd799439011/registrations/export' },
      { method: 'get', path: '/api/registrations' },
      { method: 'get', path: '/api/registrations/507f1f77bcf86cd799439011' },
      { method: 'put', path: '/api/registrations/507f1f77bcf86cd799439011' },
      { method: 'delete', path: '/api/registrations/507f1f77bcf86cd799439011' },
      { method: 'post', path: '/api/upload/banner' },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path);
      assert.equal(res.status, 401, `${ep.method.toUpperCase()} ${ep.path} should return 401`);
      assert.equal(res.body.success, false);
    }
  });

  it('POST /api/auth/login returns 400 when credentials are missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: '' });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('returns 404 JSON on unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });
});

describe('Mongoose Models & Schema Constraints', () => {
  it('Admin model strips password from JSON and compares bcrypt hashes', async () => {
    const hash = await bcrypt.hash('SecretPass123', 10);
    const admin = new Admin({
      name: 'Coordinator',
      email: 'coord@club.edu',
      password: hash,
      role: 'admin',
    });
    await admin.validate();

    const json = admin.toJSON();
    assert.equal(json.password, undefined);
    assert.equal(json.email, 'coord@club.edu');
    assert.equal(await admin.comparePassword('SecretPass123'), true);
    assert.equal(await admin.comparePassword('WrongPassword'), false);
  });

  it('Event model enforces unique fieldId across formFields and valid field types', async () => {
    const validEvent = new Event({
      title: 'Tech Summit',
      slug: 'tech-summit',
      description: 'Annual technical summit',
      eventDate: new Date(Date.now() + 86400000),
      registrationDeadline: new Date(Date.now() + 43200000),
      venue: 'Auditorium',
      formFields: [
        { fieldId: 'field_001', type: 'text', label: 'Name', required: true },
        { fieldId: 'field_002', type: 'dropdown', label: 'Dept', options: ['CS', 'IT'] },
      ],
    });
    await validEvent.validate();

    const dupFieldEvent = new Event({
      title: 'Duplicate Field Event',
      slug: 'dup-field-event',
      description: 'Desc',
      eventDate: new Date(Date.now() + 86400000),
      registrationDeadline: new Date(Date.now() + 43200000),
      venue: 'Hall A',
      formFields: [
        { fieldId: 'field_001', type: 'text', label: 'First' },
        { fieldId: 'field_001', type: 'email', label: 'Second' },
      ],
    });
    await assert.rejects(() => dupFieldEvent.validate(), /unique fieldId/);

    const badTypeEvent = new Event({
      title: 'Bad Type Event',
      slug: 'bad-type-event',
      description: 'Desc',
      eventDate: new Date(Date.now() + 86400000),
      registrationDeadline: new Date(Date.now() + 43200000),
      venue: 'Hall B',
      formFields: [{ fieldId: 'f1', type: 'unsupported_widget', label: 'Weird' }],
    });
    await assert.rejects(() => badTypeEvent.validate(), /Unsupported field type/);
  });

  it('Registration model defines compound unique index on eventId + email', () => {
    const indexes = Registration.schema.indexes();
    const hasCompoundUnique = indexes.some(
      ([fields, opts]) => fields.eventId === 1 && fields.email === 1 && opts.unique === true
    );
    assert.equal(hasCompoundUnique, true);
  });
});

describe('Dynamic Form Validation Service', () => {
  const sampleFields = [
    { fieldId: 'f_name', type: 'text', label: 'Full Name', required: true, minLength: 3, maxLength: 50 },
    { fieldId: 'f_bio', type: 'textarea', label: 'Bio', required: false, maxLength: 200 },
    { fieldId: 'f_email', type: 'email', label: 'Email', required: true },
    { fieldId: 'f_phone', type: 'phone', label: 'Phone', required: true },
    { fieldId: 'f_size', type: 'number', label: 'Team Size', required: true, min: 1, max: 4 },
    { fieldId: 'f_dept', type: 'dropdown', label: 'Department', required: true, options: ['CS', 'IT', 'Mech'] },
    { fieldId: 'f_track', type: 'radio', label: 'Track', required: true, options: ['Web', 'AI'] },
    { fieldId: 'f_topics', type: 'checkbox', label: 'Topics', required: true, options: ['Security', 'UI'] },
    { fieldId: 'f_date', type: 'date', label: 'Preferred Date', required: true },
    {
      fieldId: 'f_resume',
      type: 'file',
      label: 'Resume',
      required: true,
      allowedFileTypes: ['.pdf'],
      maxFileSizeMB: 2,
    },
  ];

  it('validates all 10 field types and extracts identity fields on valid input', () => {
    const answers = {
      f_name: '  Priya Nair  ',
      f_bio: 'Systems enthusiast',
      f_email: 'PRIYA@COLLEGE.EDU',
      f_phone: '+91 98765 43210',
      f_size: '3',
      f_dept: 'CS',
      f_track: 'AI',
      f_topics: ['Security'],
      f_date: '2026-12-20',
    };

    const files = [
      {
        fieldname: 'f_resume',
        originalname: 'priya-cv.pdf',
        mimetype: 'application/pdf',
        size: 1024 * 100,
        buffer: Buffer.from('pdf'),
      },
    ];

    const result = validateSubmissionAgainstForm(sampleFields, answers, files);
    assert.equal(result.isValid, true);
    assert.equal(result.sanitizedAnswers.f_name, 'Priya Nair');
    assert.equal(result.sanitizedAnswers.f_email, 'priya@college.edu');
    assert.equal(result.sanitizedAnswers.f_size, 3);
    assert.deepEqual(result.sanitizedAnswers.f_topics, ['Security']);

    const identity = extractIdentityFields(sampleFields, result.sanitizedAnswers);
    assert.equal(identity.studentName, 'Priya Nair');
    assert.equal(identity.email, 'priya@college.edu');
  });

  it('rejects invalid constraints, bad options, oversized or disallowed files', () => {
    const badAnswers = {
      f_name: 'Al',
      f_email: 'not-an-email',
      f_phone: '123',
      f_size: 10,
      f_dept: 'Physics',
      f_track: 'Invalid',
      f_topics: [],
      f_date: 'not-a-date',
    };

    const badFiles = [
      {
        fieldname: 'f_resume',
        originalname: 'malware.exe',
        mimetype: 'application/octet-stream',
        size: 3 * 1024 * 1024,
        buffer: Buffer.from('x'),
      },
    ];

    const result = validateSubmissionAgainstForm(sampleFields, badAnswers, badFiles);
    assert.equal(result.isValid, false);
    assert.ok(result.errors.f_name);
    assert.ok(result.errors.f_email);
    assert.ok(result.errors.f_phone);
    assert.ok(result.errors.f_size);
    assert.ok(result.errors.f_dept);
    assert.ok(result.errors.f_track);
    assert.ok(result.errors.f_topics);
    assert.ok(result.errors.f_date);
    assert.ok(result.errors.f_resume);
  });
});

describe('CSV Export Utility', () => {
  it('generates dynamic headers and escapes formula injection', () => {
    const event = {
      formFields: [
        { fieldId: 'f1', label: 'Department', type: 'dropdown' },
        { fieldId: 'f2', label: 'Interests', type: 'checkbox' },
      ],
    };
    const regs = [
      {
        registrationCode: 'REG-2026-ABC12',
        studentName: '=CMD()',
        email: 'user@college.edu',
        registrationStatus: 'confirmed',
        registeredAt: '2026-12-15T10:00:00.000Z',
        answers: { f1: 'CS', f2: ['Web', 'AI'] },
        uploadedFiles: [],
      },
    ];

    const csv = buildRegistrationsCsv(event, regs);
    const lines = csv.split('\r\n');
    assert.equal(lines.length, 2);
    assert.ok(lines[0].includes('"Department","Interests"'));
    assert.ok(lines[1].includes('"\'=CMD()"'));
    assert.ok(lines[1].includes('"Web; AI"'));
  });
});
