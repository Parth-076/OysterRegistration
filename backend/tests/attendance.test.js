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
const AttendanceHistory = require('../models/AttendanceHistory');
const {
  buildAttendanceStageCsv,
  buildCompleteAttendanceReportCsv,
} = require('../utils/csvExport');

const makeAdminToken = () => {
  const adminId = new mongoose.Types.ObjectId();
  const token = jwt.sign({ id: adminId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return { adminId, token };
};

// Track stubs so we always restore them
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

describe('Attendance Auth Guards & Schema Rules', () => {
  it('rejects unauthenticated requests to all attendance endpoints', async () => {
    const id = new mongoose.Types.ObjectId();
    const endpoints = [
      { method: 'get', path: `/api/attendance/events/${id}` },
      { method: 'post', path: `/api/attendance/events/${id}/mark` },
      { method: 'post', path: `/api/attendance/events/${id}/days/1/close` },
      { method: 'post', path: `/api/attendance/events/${id}/days/1/reopen` },
      { method: 'get', path: `/api/attendance/events/${id}/students/${id}/history` },
      { method: 'get', path: `/api/attendance/events/${id}/export` },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path);
      assert.equal(res.status, 401, `${ep.method.toUpperCase()} ${ep.path} must return 401`);
    }
  });

  it('computes totalDays and defaults single-day events to one_time attendanceMode', async () => {
    const single = new Event({
      title: 'Single Day Workshop',
      slug: 'single-day-workshop',
      description: 'Desc',
      eventDate: new Date('2026-12-25T10:00:00Z'),
      endDate: new Date('2026-12-25T17:00:00Z'),
      registrationDeadline: new Date('2026-12-24T10:00:00Z'),
      venue: 'Auditorium',
      attendanceMode: 'daily', // should auto-coerce to one_time for 1-day event
    });
    await single.validate();
    assert.equal(single.totalDays, 1);
    assert.equal(single.attendanceMode, 'one_time');

    const multi = new Event({
      title: 'Three Day Hackathon',
      slug: 'three-day-hackathon',
      description: 'Desc',
      eventDate: new Date('2026-12-25T10:00:00Z'),
      endDate: new Date('2026-12-27T18:00:00Z'),
      registrationDeadline: new Date('2026-12-24T10:00:00Z'),
      venue: 'Main Hall',
      attendanceMode: 'daily',
    });
    await multi.validate();
    assert.equal(multi.totalDays, 3);
    assert.equal(multi.attendanceMode, 'daily');

    // Non-contiguous weekend dates across 2 weeks = 4 days
    const weekendEvent = new Event({
      title: 'Weekend Series',
      slug: 'weekend-series',
      description: 'Desc',
      eventDate: new Date('2026-12-26T10:00:00Z'),
      eventDates: [
        new Date('2026-12-26T10:00:00Z'),
        new Date('2026-12-27T10:00:00Z'),
        new Date('2027-01-02T10:00:00Z'),
        new Date('2027-01-03T10:00:00Z'),
      ],
      registrationDeadline: new Date('2026-12-24T10:00:00Z'),
      venue: 'Lab 2',
      attendanceMode: 'daily',
    });
    await weekendEvent.validate();
    assert.equal(weekendEvent.totalDays, 4);
    assert.equal(weekendEvent.attendanceMode, 'daily');
  });

  it('enforces unique compound index on Attendance (eventId + registrationId + eventDay)', () => {
    const indexes = Attendance.schema.indexes();
    const hasUnique = indexes.some(
      ([fields, opts]) =>
        fields.eventId === 1 &&
        fields.registrationId === 1 &&
        fields.eventDay === 1 &&
        opts.unique === true
    );
    assert.equal(hasUnique, true);
  });
});

describe('Attendance CSV Export Utilities', () => {
  it('exports stage CSV with UTF-8 BOM, proper escaping, and formula protection', () => {
    const students = [
      {
        _id: 'reg1',
        registrationCode: 'REG-2026-001',
        studentName: 'Rahul, "Jr."',
        prn: '=123456',
        email: 'rahul@college.edu',
        phone: '9876543210',
        department: 'Computer Science',
        academicYear: 'SY',
        registrationStatus: 'confirmed',
        registeredAt: '2026-12-20T09:00:00.000Z',
        attendanceStatus: 'present',
        markedAt: '2026-12-25T10:05:00.000Z',
      },
    ];

    const csv = buildAttendanceStageCsv(students, 2, 'daily');
    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes('"Rahul, ""Jr."""'));
    assert.ok(csv.includes('"\'=123456"'));
    assert.ok(csv.includes('"Day 2"'));
    assert.ok(csv.includes('"Present"'));
  });

  it('exports complete multi-day attendance report with per-day columns and percentage', () => {
    const event = { attendanceMode: 'daily', totalDays: 3 };
    const students = [
      {
        _id: 'r1',
        registrationCode: 'REG-1',
        studentName: 'Priya',
        prn: '2401',
        email: 'priya@rit.edu',
        phone: '9999999999',
        department: 'IT',
        registrationStatus: 'confirmed',
        dayStatuses: {
          1: { status: 'absent' },
          2: { status: 'present' },
          3: { status: 'present' },
        },
      },
    ];

    const csv = buildCompleteAttendanceReportCsv(event, students);
    const lines = csv.replace(/^\uFEFF/, '').split('\r\n');
    assert.equal(lines.length, 2);
    assert.ok(lines[0].includes('"Day 1","Day 2","Day 3","Days Present","Total Days","Attendance Percentage"'));
    assert.ok(lines[1].includes('"Absent","Present","Present","2","3","66.7%"'));
  });
});

describe('Attendance Controller Flows (Mocked DB)', () => {
  it('computes daily and multi-day dashboard statistics accurately (absent Day 1, present Day 2)', async () => {
    const { adminId, token } = makeAdminToken();
    const eventId = new mongoose.Types.ObjectId();
    const r1 = new mongoose.Types.ObjectId();
    const r2 = new mongoose.Types.ObjectId();
    const r3 = new mongoose.Types.ObjectId();

    stub(Admin, 'findById', async () => ({ _id: adminId, name: 'Admin', email: 'a@club.edu', role: 'admin' }));
    stub(Event, 'findById', async () => ({
      _id: eventId,
      title: '3-Day Bootcamp',
      slug: '3-day-bootcamp',
      eventDate: new Date('2026-12-25T09:00:00Z'),
      endDate: new Date('2026-12-27T17:00:00Z'),
      totalDays: 3,
      attendanceMode: 'daily',
      closedAttendanceDays: [1],
      venue: 'Lab 1',
      formFields: [
        { fieldId: 'f_prn', label: 'PRN', type: 'number' },
        { fieldId: 'f_dept', label: 'Department', type: 'dropdown', options: ['Computer Science', 'IT'] },
      ],
    }));

    stub(Registration, 'find', () => ({
      sort: () => ({
        lean: async () => [
          {
            _id: r1,
            registrationCode: 'REG-1',
            studentName: 'Rahul',
            email: 'rahul@rit.edu',
            registrationStatus: 'confirmed',
            registeredAt: new Date('2026-12-20T10:00:00Z'),
            answers: { f_prn: '101', f_dept: 'Computer Science' },
          },
          {
            _id: r2,
            registrationCode: 'REG-2',
            studentName: 'Priya',
            email: 'priya@rit.edu',
            registrationStatus: 'confirmed',
            registeredAt: new Date('2026-12-20T11:00:00Z'),
            answers: { f_prn: '102', f_dept: 'IT' },
          },
          {
            _id: r3,
            registrationCode: 'REG-3',
            studentName: 'Cancelled User',
            email: 'cancel@rit.edu',
            registrationStatus: 'cancelled',
            registeredAt: new Date('2026-12-20T12:00:00Z'),
            answers: { f_prn: '103', f_dept: 'IT' },
          },
        ],
      }),
    }));

    stub(Attendance, 'find', () => ({
      lean: async () => [
        // Day 1: Rahul Present, Priya Absent
        { eventId, registrationId: r1, eventDay: 1, status: 'present', markedAt: new Date() },
        { eventId, registrationId: r2, eventDay: 1, status: 'absent', markedAt: new Date() },
        // Day 2: Rahul Present, Priya Present (absent Day 1 -> present Day 2!)
        { eventId, registrationId: r1, eventDay: 2, status: 'present', markedAt: new Date() },
        { eventId, registrationId: r2, eventDay: 2, status: 'present', markedAt: new Date() },
        // Day 3: Rahul Present, Priya Not Marked
        { eventId, registrationId: r1, eventDay: 3, status: 'present', markedAt: new Date() },
      ],
    }));

    const res = await request(app)
      .get(`/api/attendance/events/${eventId}?day=2`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    const { summary, selectedDay, isDayClosed, students } = res.body.data;
    assert.equal(selectedDay, 2);
    assert.equal(isDayClosed, false);
    assert.equal(summary.totalRegistrations, 3);
    assert.equal(summary.activeRegistrations, 2);
    assert.equal(summary.registered, 2);
    assert.equal(summary.present, 2);
    assert.equal(summary.absent, 0);
    assert.equal(summary.notMarked, 0);
    assert.equal(summary.cancelled, 1);
    assert.equal(summary.attendancePercentage, 100);
    assert.equal(summary.uniqueStudentsAttended, 2);
    assert.equal(summary.attendedAllDays, 1);
    assert.equal(summary.missedOneOrMoreDays, 1);
    assert.equal(students.length, 3);

    // Stage 'registered' includes all active students even after being marked Present/Absent
    const regStageRes = await request(app)
      .get(`/api/attendance/events/${eventId}?day=1&stage=registered`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(regStageRes.status, 200);
    assert.equal(regStageRes.body.data.students.length, 2);

    const checkedInRes = await request(app)
      .get(`/api/attendance/events/${eventId}?day=1&stage=checked_in`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(checkedInRes.body.data.students.length, 1);
    assert.equal(checkedInRes.body.data.students[0].studentName, 'Rahul');

    const absentRes = await request(app)
      .get(`/api/attendance/events/${eventId}?day=1&stage=absent`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(absentRes.body.data.students.length, 1);
    assert.equal(absentRes.body.data.students[0].studentName, 'Priya');
  });

  it('prevents duplicate marking, blocks cancelled & closed days, and handles concurrent 11000 error', async () => {
    const { adminId, token } = makeAdminToken();
    const eventId = new mongoose.Types.ObjectId();
    const regId = new mongoose.Types.ObjectId();

    stub(Admin, 'findById', async () => ({ _id: adminId, name: 'Admin', email: 'a@club.edu', role: 'admin' }));

    // 1. Cancelled student rejected
    stub(Event, 'findById', async () => ({
      _id: eventId,
      attendanceMode: 'one_time',
      totalDays: 1,
      closedAttendanceDays: [],
      eventDate: new Date(),
    }));
    stub(Registration, 'findOne', async () => ({
      _id: regId,
      eventId,
      registrationStatus: 'cancelled',
    }));

    const cancelRes = await request(app)
      .post(`/api/attendance/events/${eventId}/mark`)
      .set('Authorization', `Bearer ${token}`)
      .send({ registrationId: regId, status: 'present' });
    assert.equal(cancelRes.status, 400);

    // 2. Duplicate mark without isCorrection returns 409
    stub(Registration, 'findOne', async () => ({
      _id: regId,
      eventId,
      registrationStatus: 'confirmed',
    }));
    stub(Attendance, 'findOne', async () => ({
      _id: new mongoose.Types.ObjectId(),
      status: 'present',
    }));

    const dupRes = await request(app)
      .post(`/api/attendance/events/${eventId}/mark`)
      .set('Authorization', `Bearer ${token}`)
      .send({ registrationId: regId, status: 'present', isCorrection: false });
    assert.equal(dupRes.status, 409);

    // 3. Closed day blocks marking
    stub(Event, 'findById', async () => ({
      _id: eventId,
      attendanceMode: 'daily',
      totalDays: 2,
      closedAttendanceDays: [1],
      eventDate: new Date(),
    }));

    const closedRes = await request(app)
      .post(`/api/attendance/events/${eventId}/mark`)
      .set('Authorization', `Bearer ${token}`)
      .send({ registrationId: regId, day: 1, status: 'present' });
    assert.equal(closedRes.status, 400);

    // 4. Concurrent 11000 unique index error returns 409 cleanly
    stub(Event, 'findById', async () => ({
      _id: eventId,
      attendanceMode: 'daily',
      totalDays: 2,
      closedAttendanceDays: [],
      eventDate: new Date(),
    }));
    stub(Attendance, 'findOne', async () => null);
    stub(Attendance, 'create', async () => {
      const err = new Error('Duplicate key');
      err.code = 11000;
      throw err;
    });

    const raceRes = await request(app)
      .post(`/api/attendance/events/${eventId}/mark`)
      .set('Authorization', `Bearer ${token}`)
      .send({ registrationId: regId, day: 2, status: 'present' });
    assert.equal(raceRes.status, 409);
  });

  it('allows attendance correction and logs immutable history', async () => {
    const { adminId, token } = makeAdminToken();
    const eventId = new mongoose.Types.ObjectId();
    const regId = new mongoose.Types.ObjectId();
    const attId = new mongoose.Types.ObjectId();
    let recordedHistory = null;

    stub(Admin, 'findById', async () => ({ _id: adminId, name: 'Coordinator', email: 'c@club.edu', role: 'admin' }));
    stub(Event, 'findById', async () => ({
      _id: eventId,
      attendanceMode: 'daily',
      totalDays: 2,
      closedAttendanceDays: [],
      eventDate: new Date(),
    }));
    stub(Registration, 'findOne', async () => ({
      _id: regId,
      eventId,
      registrationStatus: 'confirmed',
    }));

    const existingDoc = {
      _id: attId,
      status: 'absent',
      markedAt: new Date('2026-12-25T10:00:00Z'),
      save: async function () {
        return this;
      },
    };
    stub(Attendance, 'findOne', async () => existingDoc);
    stub(AttendanceHistory, 'create', async (payload) => {
      recordedHistory = payload;
      return payload;
    });

    const res = await request(app)
      .post(`/api/attendance/events/${eventId}/mark`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        registrationId: regId,
        day: 1,
        status: 'present',
        isCorrection: true,
        note: 'Verified student ID card',
      });

    assert.equal(res.status, 200);
    assert.equal(existingDoc.status, 'present');
    assert.equal(recordedHistory.previousStatus, 'absent');
    assert.equal(recordedHistory.newStatus, 'present');
    assert.equal(recordedHistory.action, 'correct');
    assert.equal(recordedHistory.note, 'Verified student ID card');
  });

  it('closes a day (auto-marking unmarked students absent) and reopens it', async () => {
    const { adminId, token } = makeAdminToken();
    const eventId = new mongoose.Types.ObjectId();
    const r1 = new mongoose.Types.ObjectId();
    const r2 = new mongoose.Types.ObjectId();

    stub(Admin, 'findById', async () => ({ _id: adminId, name: 'Admin', email: 'a@club.edu', role: 'admin' }));
    stub(Event, 'findById', async () => ({
      _id: eventId,
      attendanceMode: 'daily',
      totalDays: 2,
      closedAttendanceDays: [],
      eventDate: new Date('2026-12-25T09:00:00Z'),
    }));
    stub(Event, 'updateOne', async () => ({ modifiedCount: 1 }));
    stub(Registration, 'find', () => ({
      select: () => ({
        lean: async () => [{ _id: r1 }, { _id: r2 }],
      }),
    }));
    stub(Attendance, 'find', () => ({
      select: () => ({
        lean: async () => [{ registrationId: r1 }], // r1 already marked, r2 unmarked
      }),
    }));

    const createdAbsents = [];
    stub(Attendance, 'create', async (doc) => {
      createdAbsents.push(doc);
      return { _id: new mongoose.Types.ObjectId(), ...doc };
    });
    const createdHistory = [];
    stub(AttendanceHistory, 'create', async (doc) => {
      createdHistory.push(doc);
      return doc;
    });

    const closeRes = await request(app)
      .post(`/api/attendance/events/${eventId}/days/1/close`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(closeRes.status, 200);
    assert.equal(closeRes.body.data.autoAbsentCount, 1);
    assert.equal(String(createdAbsents[0].registrationId), String(r2));
    assert.equal(createdAbsents[0].status, 'absent');
    assert.equal(createdHistory[0].action, 'auto_absent_on_close');

    const reopenRes = await request(app)
      .post(`/api/attendance/events/${eventId}/days/1/reopen`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(reopenRes.status, 200);
  });
});
