const express = require('express');
const router = express.Router();
const bidController = require('../controllers/bidController');
const { authenticate } = require('../middleware/auth');
const { requirePermission, requireAnyPermission } = require('../middleware/rbac');
const { requireCurrentPermission } = require('../middleware/reportAccess');
const { requireTenderScope } = require('../middleware/tenderAccess');

router.use(authenticate, requireCurrentPermission('bid.view'));
router.use('/tender/:id', (req,res,next)=>requireTenderScope(req,res,next,req.params.id));

router.get('/contractors', bidController.listContractors);
router.post('/contractors', bidController.createContractor);
router.put('/contractors/:id', bidController.updateContractor);

router.get('/tender/:id', bidController.listBids);
router.post('/tender/:id', bidController.submitBid);
router.post('/tender/:id/evaluate/technical', requireAnyPermission('tender.techEval', 'tender.evaluate'), bidController.evaluateTechnical);
router.post('/tender/:id/evaluate/financial', requireAnyPermission('tender.finEval', 'tender.evaluate'), bidController.evaluateFinancial);
router.post('/tender/:id/l1', requireAnyPermission('tender.l1', 'tender.evaluate'), bidController.identifyL1);
router.post('/tender/:id/award', requirePermission('tender.award'), bidController.awardTender);
router.post('/tender/:id/work-order', requirePermission('tender.workOrder'), bidController.issueWorkOrder);
router.post('/tender/:id/agreement', requirePermission('tender.agreement'), bidController.recordAgreement);

// T3: open a single stored bid (bid opening authority — TenderOfficer)
router.post('/:bidId/open', requirePermission('bid.open'), bidController.openBid);

module.exports = router;
