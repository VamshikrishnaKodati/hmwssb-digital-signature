const express = require('express');
const router = express.Router();
const exportController = require('../controllers/exportController');
const { authenticate } = require('../middleware/auth');
const { requireCurrentPermission } = require('../middleware/reportAccess');

router.use(authenticate, requireCurrentPermission('estimate.view'));
router.get('/estimates', exportController.searchEstimates);

router.get('/:id/pdf', exportController.exportCompletePDF);
router.get('/:id/excel', exportController.exportCompleteWorkbook);

module.exports = router;
