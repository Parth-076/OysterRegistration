const express = require('express');
const {
  getAllRegistrations,
  getRegistrationById,
  updateRegistrationStatus,
  deleteRegistration,
} = require('../controllers/registrationController');
const { protect, requireAdminRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, requireAdminRole('admin', 'superadmin'));

router.get('/', getAllRegistrations);
router.get('/:id', getRegistrationById);
router.put('/:id', updateRegistrationStatus);
router.delete('/:id', deleteRegistration);

module.exports = router;
