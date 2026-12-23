require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Attendance = require('../models/Attendance');
const AttendanceHistory = require('../models/AttendanceHistory');
const generateUniqueSlug = require('../utils/generateSlug');

const DEPARTMENTS = [
  'Computer Science',
  'Information Technology',
  'Electronics and Telecommunication',
  'Robotics and Automation',
  'Mechatronics',
  'Mechanical',
  'Civil',
  'other',
];

const DEMO_STUDENTS = [
  { name: 'Aarav Sharma', prn: 2403123, phone: 9823011201, dept: 'Computer Science' },
  { name: 'Priya Kulkarni', prn: 2403124, phone: 9823011202, dept: 'Information Technology' },
  { name: 'Rahul Deshmukh', prn: 2403125, phone: 9823011203, dept: 'Computer Science' },
  { name: 'Sneha Patil', prn: 2403126, phone: 9823011204, dept: 'Electronics and Telecommunication' },
  { name: 'Aditya Joshi', prn: 2403127, phone: 9823011205, dept: 'Robotics and Automation' },
  { name: 'Neha More', prn: 2403128, phone: 9823011206, dept: 'Computer Science' },
  { name: 'Rohan Pawar', prn: 2403129, phone: 9823011207, dept: 'Mechatronics' },
  { name: 'Ananya Shinde', prn: 2403130, phone: 9823011208, dept: 'Information Technology' },
  { name: 'Vikram Chavan', prn: 2403131, phone: 9823011209, dept: 'Mechanical' },
  { name: 'Ishita Sawant', prn: 2403132, phone: 9823011210, dept: 'Computer Science' },
  { name: 'Karan Jadhav', prn: 2403133, phone: 9823011211, dept: 'Civil' },
  { name: 'Tanvi Mane', prn: 2403134, phone: 9823011212, dept: 'Electronics and Telecommunication' },
  { name: 'Siddharth Kale', prn: 2403135, phone: 9823011213, dept: 'Computer Science' },
  { name: 'Pooja Bhosale', prn: 2403136, phone: 9823011214, dept: 'Information Technology' },
  { name: 'Omkar Gaikwad', prn: 2403137, phone: 9823011215, dept: 'Robotics and Automation' },
  { name: 'Meera Gokhale', prn: 2403138, phone: 9823011216, dept: 'Computer Science' },
];

const STANDARD_FIELDS = [
  {
    fieldId: 'field_001',
    type: 'text',
    label: 'Full Name',
    placeholder: 'Enter your full name',
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  {
    fieldId: 'field_002',
    type: 'number',
    label: 'PRN',
    placeholder: 'Enter your PRN',
    required: true,
  },
  {
    fieldId: 'field_003',
    type: 'number',
    label: 'Mobile Number',
    placeholder: 'Enter your 10-digit mobile number',
    required: true,
  },
  {
    fieldId: 'field_004',
    type: 'email',
    label: 'Email Address',
    placeholder: 'student@ritindia.edu',
    required: false,
  },
  {
    fieldId: 'field_005',
    type: 'dropdown',
    label: 'Department',
    required: true,
    options: DEPARTMENTS,
  },
];

const createEventWithStudents = async (spec, seedCompletedAttendance = false) => {
  let event = await Event.findOne({ title: spec.title });
  if (!event) {
    const slug = await generateUniqueSlug(Event, spec.title);
    event = await Event.create({
      ...spec,
      slug,
      formFields: STANDARD_FIELDS,
    });
    console.log(`Created event: ${event.title} (${event.eventStatus})`);
  } else {
    console.log(`Event already exists: ${event.title}`);
  }

  const fieldSnapshots = STANDARD_FIELDS.map((f) => ({
    fieldId: f.fieldId,
    label: f.label,
    type: f.type,
  }));

  let createdRegs = 0;
  for (let i = 0; i < DEMO_STUDENTS.length; i += 1) {
    const s = DEMO_STUDENTS[i];
    const email = `${s.prn}@ritindia.edu`;
    const existing = await Registration.findOne({ eventId: event._id, email });
    let reg = existing;

    if (!reg) {
      reg = await Registration.create({
        eventId: event._id,
        studentName: s.name,
        email,
        answers: {
          field_001: s.name,
          field_002: s.prn,
          field_003: s.phone,
          field_004: email,
          field_005: s.dept,
        },
        fieldSnapshots,
        registrationStatus: i === 15 ? 'cancelled' : 'confirmed',
        registeredAt: new Date(Date.now() - (20 - i) * 3600 * 1000),
      });
      createdRegs += 1;
    }

    if (seedCompletedAttendance && reg.registrationStatus !== 'cancelled') {
      // Seed realistic Day 1 and Day 2 attendance for the completed event
      const day1Status = i < 12 ? 'present' : 'absent';
      const day2Status = i < 10 || i === 12 ? 'present' : 'absent';

      for (const [dayNum, st] of [
        [1, day1Status],
        [2, day2Status],
      ]) {
        const existingAtt = await Attendance.findOne({
          eventId: event._id,
          registrationId: reg._id,
          eventDay: dayNum,
        });
        if (!existingAtt) {
          const att = await Attendance.create({
            eventId: event._id,
            registrationId: reg._id,
            eventDay: dayNum,
            attendanceDate: event.eventDates[dayNum - 1] || event.eventDate,
            status: st,
            markedAt: event.eventDates[dayNum - 1] || new Date(),
            markedByName: 'Club Administrator',
          });
          await AttendanceHistory.create({
            attendanceId: att._id,
            eventId: event._id,
            registrationId: reg._id,
            eventDay: dayNum,
            attendanceMode: event.attendanceMode,
            previousStatus: 'not_marked',
            newStatus: st,
            action: st === 'present' ? 'mark_present' : 'mark_absent',
            changedAt: att.markedAt,
            changedByName: 'Club Administrator',
          });
        }
      }
    }
  }

  console.log(`  -> Added ${createdRegs} new registration(s) for "${event.title}" (Total demo set: ${DEMO_STUDENTS.length})`);
};

const run = async () => {
  try {
    await connectDB();

    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    // 1. Completed Event (2-day past workshop)
    await createEventWithStudents(
      {
        title: 'Oyster C Programming Bootcamp 2026',
        description:
          'Completed 2-day hands-on C programming and debugging bootcamp for first-year and second-year engineering students.',
        eventDate: new Date(now - 10 * day),
        endDate: new Date(now - 9 * day),
        eventDates: [new Date(now - 10 * day), new Date(now - 9 * day)],
        attendanceMode: 'daily',
        registrationDeadline: new Date(now - 12 * day),
        venue: 'Main Engineering Auditorium, Block C',
        maxParticipants: 100,
        registrationStatus: 'closed',
        eventStatus: 'completed',
        isPublished: true,
        isFeatured: false,
      },
      true
    );

    // 2. Upcoming Event (2-day upcoming sprint)
    await createEventWithStudents(
      {
        title: 'Full-Stack & Cloud Weekend Sprint',
        description:
          'Upcoming 2-day hands-on engineering sprint covering modern web architecture, APIs, and cloud deployment.',
        eventDate: new Date(now + 7 * day),
        endDate: new Date(now + 8 * day),
        eventDates: [new Date(now + 7 * day), new Date(now + 8 * day)],
        attendanceMode: 'daily',
        registrationDeadline: new Date(now + 5 * day),
        venue: 'Innovation Lab 302, CS Block',
        maxParticipants: 80,
        registrationStatus: 'open',
        eventStatus: 'upcoming',
        isPublished: true,
        isFeatured: true,
      },
      false
    );
  } catch (err) {
    console.error('Demo seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
