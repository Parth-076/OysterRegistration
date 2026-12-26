require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Attendance = require('../models/Attendance');
const AttendanceHistory = require('../models/AttendanceHistory');
const CandidateRecruitment = require('../models/CandidateRecruitment');
const InterviewPanel = require('../models/InterviewPanel');

const run = async () => {
  try {
    await connectDB();

    const [eventsRes, regsRes, attRes, attHistRes, recRes, panelsRes] = await Promise.all([
      Event.deleteMany({}),
      Registration.deleteMany({}),
      Attendance.deleteMany({}),
      AttendanceHistory.deleteMany({}),
      CandidateRecruitment.deleteMany({}),
      InterviewPanel.deleteMany({}),
    ]);

    console.log('Database cleaned (Admin accounts preserved):');
    console.log(`- Events deleted: ${eventsRes.deletedCount}`);
    console.log(`- Registrations deleted: ${regsRes.deletedCount}`);
    console.log(`- Attendance records deleted: ${attRes.deletedCount}`);
    console.log(`- Attendance history deleted: ${attHistRes.deletedCount}`);
    console.log(`- Recruitment records deleted: ${recRes.deletedCount}`);
    console.log(`- Interview panels deleted: ${panelsRes.deletedCount}`);
  } catch (err) {
    console.error('Failed to clean database:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
