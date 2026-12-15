const db = require('../config/db');

// Legacy actions must never issue or commence practice contracts.
async function internalWorkflowOnly(req, res, next) {
  try {
    const result = await db.query(`SELECT 1 FROM "Tender" t WHERE t."EstimateID"=$1
      AND to_jsonb(t)->>'ProcurementChannel'='PRACTICE' LIMIT 1`, [req.params.id]);
    if (result.rows.length) return res.status(409).json({ error: 'Use the protected practice procurement workflow for this estimate' });
    next();
  } catch (error) { next(error); }
}
module.exports = { internalWorkflowOnly };
