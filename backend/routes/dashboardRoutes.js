const express = require('express');
const { getDashboardStats } = require('../controllers/dashboardController');
const { protect, requireAdminRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/stats', protect, requireAdminRole('admin', 'superadmin'), getDashboardStats);

module.exports = router;
