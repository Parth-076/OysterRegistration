const express = require('express');
const {
  getEvents,
  getEventBySlugOrId,
  createEvent,
  updateEvent,
  deleteEvent,
  cloneEvent,
} = require('../controllers/eventController');
const {
  registerForEvent,
  getEventRegistrations,
  exportEventRegistrationsCsv,
} = require('../controllers/registrationController');
const { protect, requireAdminRole } = require('../middleware/authMiddleware');
const { uploadBanner, uploadRegistrationFiles } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', getEvents);
router.get('/:slug', getEventBySlugOrId);

router.post('/', protect, requireAdminRole('admin', 'superadmin'), uploadBanner.single('bannerFile'), createEvent);
router.put('/:id', protect, requireAdminRole('admin', 'superadmin'), uploadBanner.single('bannerFile'), updateEvent);
router.post('/:id/clone', protect, requireAdminRole('admin', 'superadmin'), cloneEvent);
router.delete('/:id', protect, requireAdminRole('admin', 'superadmin'), deleteEvent);

// Event registrations
router.post('/:id/register', uploadRegistrationFiles.any(), registerForEvent);
router.get('/:id/registrations', protect, requireAdminRole('admin', 'superadmin'), getEventRegistrations);
router.get('/:id/registrations/export', protect, requireAdminRole('admin', 'superadmin'), exportEventRegistrationsCsv);

module.exports = router;
