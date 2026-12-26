const express = require('express');
const {
  getEventRecruitment,
  moveToAptitude,
  submitAptitudeResult,
  assignInterviewPanel,
  submitInterviewEvaluation,
  submitMemberFeedback,
  undoRecruitmentStage,
  bulkRecruitmentAction,
  createInterviewPanel,
  updateInterviewPanel,
  deleteInterviewPanel,
  exportRecruitmentCsv,
  protectPanelPortal,
  getPanelPortalInfo,
  loginPanelPortal,
  switchPanelPortalProfile,
  getPanelPortalCandidates,
  submitPanelPortalFeedback,
} = require('../controllers/recruitmentController');
const { protect, requireAdminRole } = require('../middleware/authMiddleware');

const router = express.Router();

// Public & Panel-Token Routes (No Admin Login Required)
router.get('/panel-portal/:slug', getPanelPortalInfo);
router.post('/panel-portal/:slug/login', loginPanelPortal);
router.post('/panel-portal/:slug/switch-profile', protectPanelPortal, switchPanelPortalProfile);
router.get('/panel-portal/:slug/candidates', protectPanelPortal, getPanelPortalCandidates);
router.post(
  '/panel-portal/:slug/candidates/:registrationId/feedback',
  protectPanelPortal,
  submitPanelPortalFeedback
);

router.use(protect, requireAdminRole('admin', 'superadmin'));

router.get('/events/:eventId', getEventRecruitment);
router.get('/events/:eventId/export', exportRecruitmentCsv);

router.post('/events/:eventId/bulk-action', bulkRecruitmentAction);
router.post('/events/:eventId/candidates/:registrationId/move-to-aptitude', moveToAptitude);
router.post('/events/:eventId/candidates/:registrationId/aptitude', submitAptitudeResult);
router.post('/events/:eventId/candidates/:registrationId/assign-panel', assignInterviewPanel);
router.post('/events/:eventId/candidates/:registrationId/interview', submitInterviewEvaluation);
router.post('/events/:eventId/candidates/:registrationId/member-feedback', submitMemberFeedback);
router.post('/events/:eventId/candidates/:registrationId/undo', undoRecruitmentStage);

router.post('/events/:eventId/panels', createInterviewPanel);
router.put('/events/:eventId/panels/:panelId', updateInterviewPanel);
router.delete('/events/:eventId/panels/:panelId', deleteInterviewPanel);

module.exports = router;
