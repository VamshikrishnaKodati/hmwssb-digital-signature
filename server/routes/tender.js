const express = require('express');
const router = express.Router();
const tenderController = require('../controllers/tenderController');
const bidController = require('../controllers/bidController');
const { authenticate } = require('../middleware/auth');
const { requireCurrentPermission: requirePermission, requireCurrentIdentity } = require('../middleware/reportAccess');
const { requireTenderScope } = require('../middleware/tenderAccess');

router.use(authenticate, (req,res,next) => req.method==='GET'
  ? requirePermission('tender.view')(req,res,next)
  : requireCurrentIdentity(req,res,next));
router.param('id', requireTenderScope);

router.get('/', requirePermission('tender.view'), tenderController.listTenders);
router.get('/ready', requirePermission('tender.view'), tenderController.getReadyList);
router.get('/config', requirePermission('tender.view'), tenderController.getConfig);
router.get('/:id', requirePermission('tender.view'), tenderController.getTender);
router.post('/', requirePermission('tender.create'), tenderController.createTender);
router.put('/:id', requirePermission('tender.update'), tenderController.updateTender);
router.delete('/:id', requirePermission('tender.update'), tenderController.deleteTender);
router.get('/:id/boq', tenderController.getBOQ);
router.get('/:id/nit', tenderController.generateNIT);
router.get('/:id/preview', tenderController.getTenderPreview);
router.get('/:id/documents', tenderController.getTenderDocuments);
router.post('/:id/documents', requirePermission('tender.update'), tenderController.addTenderDocument);
router.delete('/:id/documents/:docId', requirePermission('tender.update'), tenderController.deleteTenderDocument);
router.get('/:id/versions', tenderController.getTenderVersions);

// T3: publication gate + bid submission window control (TenderOfficer)
router.post('/:id/publish', requirePermission('tender.publish'), tenderController.publishTender);
router.post('/:id/close', requirePermission('tender.publish'), tenderController.closeTender);

// T3: bid opening (TenderOfficer — bid.open, canonical ownership)
router.get('/:id/bid-opening', requirePermission('bid.view'), bidController.getBidOpening);
router.post('/:id/bid-opening/start', requirePermission('bid.open'), bidController.startBidOpening);
router.post('/:id/bid-opening/complete', requirePermission('bid.open'), bidController.completeBidOpening);

module.exports = router;
