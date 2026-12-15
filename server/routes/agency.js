const express = require('express');
const router = express.Router();
const agencyController = require('../controllers/agencyController');
const { authenticate } = require('../middleware/auth');
const db = require('../config/db');

router.use(authenticate, async (req,res,next) => {
  if (!['POST','PUT','DELETE'].includes(req.method)) return next();
  try {
    const result = req.method === 'POST'
      ? await db.query(`SELECT 1 FROM "Tender" t WHERE t."EstimateID"=$1 AND to_jsonb(t)->>'ProcurementChannel'='PRACTICE'`, [req.body.EstimateID])
      : await db.query(`SELECT 1 FROM "Agency" a JOIN "Tender" t ON t."TenderID"=a."TenderID" WHERE a."AgencyID"=$1 AND to_jsonb(t)->>'ProcurementChannel'='PRACTICE'`, [req.path.split('/')[1]]);
    if (result.rows.length) return res.status(409).json({error:'Use the protected practice contract workflow; issued practice agency records cannot be edited here'});
    next();
  } catch (error) { next(error); }
});

router.get('/', authenticate, agencyController.listAgencies);
router.post('/', authenticate, agencyController.createAgency);
router.put('/:id', authenticate, agencyController.updateAgency);
router.delete('/:id', authenticate, agencyController.deleteAgency);

module.exports = router;
