const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');
const { requireCurrentPermission } = require('../middleware/reportAccess');
const analyticsController = require('../controllers/analyticsController');

router.use(authenticate, requireCurrentPermission('reports.view'));
router.get('/analytics', analyticsController.summary);
router.get('/analytics/records', analyticsController.records);
router.get('/options', analyticsController.options);

router.get('/estimate-register', reportController.estimateRegister);
router.get('/pending', reportController.pendingEstimates);
router.get('/approved', reportController.approvedEstimates);
router.get('/tender', reportController.tenderReport);
router.get('/agency', reportController.agencyReport);
router.get('/work-progress', reportController.workProgressReport);
router.get('/billing', reportController.billingReport);
router.get('/estimate-movement', reportController.estimateMovementReport);

module.exports = router;
