const db = require('../config/db');
const { estimateInScope } = require('../services/locationScope');

async function requireTenderScope(req, res, next, id) {
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1)
    return res.status(400).json({ error: 'Invalid tender ID' });
  try {
    const { rows } = await db.query(
      'SELECT eh.*,to_jsonb(t)->>\'ProcurementChannel\' AS "ProcurementChannel" FROM "Tender" t JOIN "EstimateHeader" eh ON eh."EstimateID"=t."EstimateID" WHERE t."TenderID"=$1', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Tender not found' });
    if (rows[0].ProcurementChannel === 'PRACTICE')
      return res.status(409).json({ error: 'Use the protected Procurement Lab workflow for practice tenders' });
    if (!(await estimateInScope(req.user, rows[0])))
      return res.status(403).json({ error: 'Tender is outside your authorized scope' });
    next();
  } catch (error) { next(error); }
}

module.exports = { requireTenderScope };
