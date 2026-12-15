const db = require('../config/db');
const { reportFilters } = require('../utils/reportFilters');
const { PENDING, APPROVED } = require('../utils/analyticsMetrics');

function report(select, order, conditions = []) {
  return async (req, res, next) => {
    try {
      const authorized = await reportFilters(req.user, req.query, conditions);
      res.json((await db.query(`${select}${authorized.where} ORDER BY ${order}`, authorized.params)).rows);
    } catch (error) {
      if (error.status === 400) return res.status(400).json({ error: error.message });
      console.error('[reports] Query unavailable:', error.code || 'QUERY_FAILED');
      res.status(503).json({ error: 'Reports are temporarily unavailable. Please retry.' });
    }
  };
}
const estimateSelect = `SELECT eh.*, u."Name" AS "CreatedByName", COALESCE(ab."GrandTotal",0) AS "GrandTotal"
  FROM "EstimateHeader" eh LEFT JOIN "Users" u ON u."UserID"=eh."CreatedBy"
  LEFT JOIN "Abstract" ab ON ab."EstimateID"=eh."EstimateID"`;
exports.estimateRegister = report(estimateSelect, 'eh."CreatedDate" DESC');
exports.pendingEstimates = report(estimateSelect, 'eh."CreatedDate"', [`eh."Status" IN (${PENDING.map(s => `'${s}'`).join(',')})`]);
exports.approvedEstimates = report(estimateSelect, 'eh."CreatedDate" DESC', [`eh."Status" IN (${APPROVED.map(s => `'${s}'`).join(',')})`]);
exports.tenderReport = report(`SELECT t.*, eh."WorkID", eh."NameOfWork", COALESCE(ab."GrandTotal",0) AS "EstimateCost"
  FROM "Tender" t JOIN "EstimateHeader" eh ON eh."EstimateID"=t."EstimateID"
  LEFT JOIN "Abstract" ab ON ab."EstimateID"=eh."EstimateID"`, 't."TenderDate" DESC');
exports.agencyReport = report(`SELECT a.*, eh."WorkID", eh."NameOfWork", t."TenderNo"
  FROM "Agency" a JOIN "EstimateHeader" eh ON eh."EstimateID"=a."EstimateID"
  LEFT JOIN "Tender" t ON t."TenderID"=a."TenderID"`, 'a."AgreementDate" DESC');
exports.workProgressReport = report(`SELECT wp.*, eh."WorkID", eh."NameOfWork"
  FROM "WorkProgress" wp JOIN "EstimateHeader" eh ON eh."EstimateID"=wp."EstimateID"`, 'wp."Date" DESC');
exports.billingReport = report(`SELECT b.*, eh."WorkID", eh."NameOfWork"
  FROM "Billing" b JOIN "EstimateHeader" eh ON eh."EstimateID"=b."EstimateID"`, 'b."BillID" DESC');
exports.estimateMovementReport = report(`SELECT w.*, eh."WorkID", eh."NameOfWork", fu."Name" AS "FromUserName", tu."Name" AS "ToUserName"
  FROM "Workflow" w JOIN "EstimateHeader" eh ON eh."EstimateID"=w."EstimateID"
  LEFT JOIN "Users" fu ON fu."UserID"=w."FromUserID" LEFT JOIN "Users" tu ON tu."UserID"=w."ToUserID"`, 'w."DateTime" DESC');
