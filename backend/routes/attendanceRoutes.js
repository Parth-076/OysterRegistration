const express = require('express');
const {
  getEventAttendance,
  markAttendance,
  closeAttendanceDay,
  reopenAttendanceDay,
  getStudentAttendanceHistory,
  exportEventAttendanceCsv,
} = require('../controllers/attendanceController');
const { protect, requireAdminRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireAdminRole('admin', 'superadmin'));

router.get('/events/:eventId', getEventAttendance);
router.post('/events/:eventId/mark', markAttendance);
router.post('/events/:eventId/days/:day/close', closeAttendanceDay);
router.post('/events/:eventId/days/:day/reopen', reopenAttendanceDay);
router.get('/events/:eventId/students/:registrationId/history', getStudentAttendanceHistory);
router.get('/events/:eventId/export', exportEventAttendanceCsv);

module.exports = router;
