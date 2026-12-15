const db = require('../config/db');
const { generateCompletePDF } = require('../utils/completePdfExporter');
const { generateCompleteWorkbook } = require('../utils/workbookExporter');
const { fetchLocationNames } = require('../utils/locations');
const { estimateInScope } = require('../services/locationScope');
const { reportFilters } = require('../utils/reportFilters');

function exportFailure(error, res) {
  console.error('[exports] Request unavailable:', error.code || 'EXPORT_FAILED');
  return res.status(503).json({ error: 'Document exports are temporarily unavailable. Please retry.' });
}

exports.searchEstimates = async (req, res, next) => {
  try {
    const scoped = await reportFilters(req.user, req.query);
    const search = String(req.query.search || '').trim().slice(0, 120);
    const params = [...scoped.params, `%${search}%`];
    const where = scoped.where ? scoped.where + ' AND ' : ' WHERE ';
    const rows = await db.query(`SELECT eh."EstimateID",eh."EstimateNo",eh."NameOfWork",eh."Status",eh."FinancialYear" FROM "EstimateHeader" eh${where}(eh."EstimateNo" ILIKE $${params.length} OR eh."NameOfWork" ILIKE $${params.length} OR eh."EstimateID"::text ILIKE $${params.length}) ORDER BY eh."CreatedDate" DESC,eh."EstimateID" DESC LIMIT 25`, params);
    res.json(rows.rows);
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ error: error.message });
    exportFailure(error, res);
  }
};

function estimateFileName(estimate, ext) {
  const base = (estimate.EstimateNo || estimate.WorkID || `ESTIMATE_${estimate.EstimateID}`).replace(/\//g, '_');
  return `${base}.${ext}`;
}

async function authorizedHeader(req, res) {
  if (!/^\d+$/.test(req.params.id) || Number(req.params.id) < 1 || Number(req.params.id) > 2147483647) {
    res.status(400).json({ error: 'Invalid Estimate ID' });
    return null;
  }
  const { rows } = await db.query('SELECT * FROM "EstimateHeader" WHERE "EstimateID" = $1', [req.params.id]);
  if (!rows.length) {
    res.status(404).json({ error: 'Estimate not found' });
    return null;
  }
  if (!(await estimateInScope(req.user, rows[0]))) {
    res.status(403).json({ error: 'This estimate is outside your assigned scope' });
    return null;
  }
  return rows[0];
}

async function getEstimateData(header) {
  const estimateId = header.EstimateID;

  const details = await db.query(
    `SELECT ed.*, im."ItemCode", im."Description", im."RateIncludesGST"
     FROM "EstimateDetails" ed
     JOIN "ItemMaster" im ON im."ItemID" = ed."ItemID"
     WHERE ed."EstimateID" = $1
     ORDER BY ed."Category", ed."DetailID"`,
    [estimateId]
  );

  const abstract = await db.query('SELECT * FROM "Abstract" WHERE "EstimateID" = $1', [estimateId]);

  const creator = await db.query(
    'SELECT "Name", "Designation" FROM "Users" WHERE "UserID" = $1',
    [header.CreatedBy]
  );

  const signer = header.DigitallySignedBy
    ? await db.query('SELECT "Name", "Designation" FROM "Users" WHERE "UserID" = $1', [header.DigitallySignedBy])
    : null;

  const workflow = await db.query(
    `SELECT w."Action", w."Remarks", w."Version", w."OTPVerified", w."DateTime",
            fu."Name" as "FromUserName", fu."Designation" as "FromDesignation",
            tu."Name" as "ToUserName", tu."Designation" as "ToDesignation"
     FROM "Workflow" w
     LEFT JOIN "Users" fu ON fu."UserID" = w."FromUserID"
     LEFT JOIN "Users" tu ON tu."UserID" = w."ToUserID"
     WHERE w."EstimateID" = $1
     ORDER BY w."DateTime"`,
    [estimateId]
  );

  const locNames = await fetchLocationNames(header);

  return {
    header,
    items: details.rows,
    abstract: abstract.rows[0] || null,
    createdBy: creator.rows[0] || null,
    signedBy: signer ? signer.rows[0] || null : null,
    workflow: workflow.rows,
    locNames,
  };
}

function sendFile(res, buffer, contentType, filename) {
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Length', buffer.length);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
}

/* ------------------------------------------------------------------ */
/* Complete professional documents (single file each)                  */
/* ------------------------------------------------------------------ */
exports.exportCompletePDF = async (req, res, next) => {
  try {
    const header = await authorizedHeader(req, res);
    if (!header) return;
    const data = await getEstimateData(header);
    const buffer = await generateCompletePDF(data);
    sendFile(res, buffer, 'application/pdf', estimateFileName(data.header, 'pdf'));
  } catch (err) { exportFailure(err, res); }
};

exports.exportCompleteWorkbook = async (req, res, next) => {
  try {
    const header = await authorizedHeader(req, res);
    if (!header) return;
    const data = await getEstimateData(header);
    const buffer = await generateCompleteWorkbook(data);
    sendFile(res, buffer, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', estimateFileName(data.header, 'xlsx'));
  } catch (err) { exportFailure(err, res); }
};
