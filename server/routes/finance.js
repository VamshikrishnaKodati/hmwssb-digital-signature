const express = require('express');
const router = express.Router();
const financeController = require('../controllers/financeController');
const { authenticate } = require('../middleware/auth');
const { requireCurrentIdentity, requireCurrentPermission } = require('../middleware/reportAccess');

router.use(authenticate, requireCurrentIdentity);
router.use((req,res,next) => ['FinanceClerk','FinanceManager','FinanceHead'].includes(req.user.Designation) && req.user.Permissions?.some(key=>key.startsWith('finance.'))
  ? next() : res.status(403).json({error:'Finance workspace access is restricted to existing finance roles'}));

router.get('/', authenticate, financeController.listFinance);
router.get('/queue', authenticate, financeController.getFinanceQueue);
router.get('/awaiting-inward', authenticate, financeController.listAwaitingInward);
router.post('/inward', requireCurrentPermission('finance.inward'), financeController.createInward);
router.post('/:id/verify', requireCurrentPermission('finance.verify'), financeController.verifyFinance);
router.post('/:id/recommend', requireCurrentPermission('finance.recommend'), financeController.recommendFinance);
router.post('/:id/approve', requireCurrentPermission('finance.approve'), financeController.approveFinance);
router.post('/:id/cheque', requireCurrentPermission('finance.cheque'), financeController.issueCheque);

module.exports = router;
