const db = require('../config/db');
const { reportFilters } = require('../utils/reportFilters');
const { PENDING, APPROVED, approvalEpisodes, currentApproval, median, instant, badFilter } = require('../utils/analyticsMetrics');
const { effectiveStatusForDisplay } = require('../utils/tenderState');

const columns = `eh."EstimateID",eh."EstimateNo",eh."NameOfWork",eh."Status",eh."Version",eh."CreatedBy",(eh."CreatedDate" AT TIME ZONE 'Asia/Kolkata') AS "CreatedDate",eh."FinancialYear",eh."RegionID",eh."ZoneID",eh."DivisionID",eh."CircleID",eh."WardID",eh."CurrentOwner",eh."StartedDate",eh."CompletedDate",eh."SlaStartedAt",eh."SlaDueAt",eh."SlaStatus",ou."Designation" AS "CurrentOwnerRole",ou."Name" AS "CurrentOwnerName",ab."GrandTotal"`;
const numericCount = rows => rows.map(row => ({ ...row, count: Number(row.count) }));
const duration = values => ({ meanMinutes: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null, medianMinutes: median(values), sampleCount: values.length });
const moduleAllowed = (user, keys) => keys.some(key => (user.Permissions || []).includes(key));
const unavailable = reason => ({ state: 'unavailable', reason });
const monthFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' });
const monthKey = date => {
  const parts = monthFormatter.formatToParts(date);
  return `${parts.find(p => p.type === 'year').value}-${parts.find(p => p.type === 'month').value}`;
};
const simpleRows = rows => rows.map(row => ({ EstimateID: row.EstimateID, EstimateNo: row.EstimateNo, NameOfWork: row.NameOfWork, Status: row.Status, FinancialYear: row.FinancialYear, GrandTotal: row.GrandTotal, CurrentOwnerName: row.CurrentOwnerName }));
const csvCell = value => `"${String(value ?? '').replace(/^\s*[=+@-]/, "'$&").replace(/"/g, '""')}"`;

async function population(client, user, query) {
  const scoped = await reportFilters(user, query);
  const cte = `WITH authorized AS (SELECT ${columns} FROM "EstimateHeader" eh LEFT JOIN "Abstract" ab ON ab."EstimateID"=eh."EstimateID" LEFT JOIN "Users" ou ON ou."UserID"=eh."CurrentOwner"${scoped.where})`;
  const sql = async text => (await client.query(`${cte} ${text}`, scoped.params)).rows;
  const headers = await sql('SELECT * FROM authorized ORDER BY "CreatedDate" DESC,"EstimateID" DESC');
  const events = await sql('SELECT w.*,(w."DateTime" AT TIME ZONE \'Asia/Kolkata\') AS "DateTime" FROM "Workflow" w JOIN authorized e ON e."EstimateID"=w."EstimateID" ORDER BY w."DateTime",w."WorkflowID"');
  const now = instant((await client.query('SELECT now() AS now')).rows[0].now);
  const definitions = (await client.query('SELECT "Stage","WarningMinutes" FROM "SlaDefinition" WHERE "Module"=\'Estimate\' AND "Active"=TRUE')).rows;
  const episodes = approvalEpisodes(events);
  const queue = headers.map(row => currentApproval(row, episodes, now, definitions.find(d => d.Stage === row.CurrentOwnerRole)?.WarningMinutes ?? null)).filter(Boolean);
  return { sql, headers, events, episodes, queue, now, scoped };
}

function recordsFor(data, query) {
  const { headers, events, queue } = data;
  const queueById = new Map(queue.map(row => [row.estimateId,row]));
  let rows = headers;
  const historical = new Set(events.filter(e => e.Action === 'FinalApprove').map(e => e.EstimateID));
  switch (query.metric || 'total') {
    case 'total': break;
    case 'pending': rows = rows.filter(r => PENDING.includes(r.Status)); break;
    case 'historical-approved': rows = rows.filter(r => historical.has(r.EstimateID)); break;
    case 'reverted': rows = rows.filter(r => r.Status === 'Reverted'); break;
    case 'overdue': rows = rows.filter(r => queueById.get(r.EstimateID)?.sla === 'Overdue'); break;
    case 'status': rows = rows.filter(r => r.Status === query.bucket); break;
    case 'month': rows = rows.filter(r => monthKey(r.CreatedDate) === query.bucket); break;
    case 'submission-month':
    case 'approval-month': {
      const ids = new Set(events.filter(e => e.Action === (query.metric === 'submission-month' ? 'Submit' : 'FinalApprove') && monthKey(e.DateTime) === query.bucket && (!query.dateFrom || instant(e.DateTime) >= instant(query.dateFrom + 'T00:00:00+05:30')) && (!query.dateTo || instant(e.DateTime) < instant(query.dateTo + 'T00:00:00+05:30') + 86400000)).map(e => e.EstimateID));
      rows = rows.filter(r => ids.has(r.EstimateID));
      break;
    }
    case 'bottleneck': rows = rows.filter(r => queueById.get(r.EstimateID)?.stage === query.bucket); break;
    case 'ageing': rows = rows.filter(r => queueById.get(r.EstimateID)?.ageBand === query.bucket); break;
    case 'sla': rows = rows.filter(r => queueById.get(r.EstimateID)?.sla === query.bucket); break;
    default: throw badFilter('Unknown analytics drill-down');
  }
  if (query.search) {
    const search = String(query.search).toLowerCase().slice(0, 120);
    rows = rows.filter(r => `${r.EstimateNo} ${r.NameOfWork} ${r.EstimateID}`.toLowerCase().includes(search));
  }
  return simpleRows(rows).map(row => {
    const approval = queueById.get(row.EstimateID);
    return { ...row, ApprovalStage: approval?.stage || 'Not applicable', ApprovalAgeMinutes: approval?.minutes ?? null, ApprovalAgeState: !approval ? 'not-applicable' : approval.minutes == null ? 'unavailable' : 'available', ApprovalSla: approval?.sla || 'Not applicable' };
  });
}

async function moduleSla(data, table, receipt, openCondition) {
  const rows = await data.sql(`SELECT r."SlaStartedAt",r."SlaDueAt",r."SlaStatus",${receipt} AS "ReceiptAt" FROM "${table}" r JOIN authorized e ON e."EstimateID"=r."EstimateID" WHERE ${openCondition}`);
  const tracked = rows.filter(row => {
    const start = instant(row.SlaStartedAt), due = instant(row.SlaDueAt), received = instant(row.ReceiptAt);
    return Number.isFinite(start) && Number.isFinite(due) && Number.isFinite(received) && due > start && Math.abs(start - received) <= 60000 && row.SlaStatus !== 'Resolved';
  });
  return { cases: rows.length, tracked: tracked.length, overdue: tracked.filter(row => instant(row.SlaDueAt) < data.now).length, recordedWarnings: tracked.filter(row => instant(row.SlaDueAt) >= data.now && row.SlaStatus === 'Warning').length, unavailable: rows.length - tracked.length };
}

async function advanced(data, user) {
  const result = {};
  if (moduleAllowed(user, ['tender.view'])) {
    const tenders = await data.sql('SELECT t.*,(t."PublishedDate" AT TIME ZONE \'Asia/Kolkata\') AS "PublishedDate" FROM "Tender" t JOIN authorized e ON e."EstimateID"=t."EstimateID"');
    const groups = new Map();
    for (const tender of tenders) {
      const status = tender.Status === 'Awarded' ? 'WorkAwarded' : ['Published', 'BidSubmissionOpen'].includes(tender.Status) ? effectiveStatusForDisplay(tender) : tender.Status;
      groups.set(status, (groups.get(status) || 0) + 1);
    }
    const times = tenders.filter(t => t.PublishedDate && t.AwardedAt && instant(t.AwardedAt) >= instant(t.PublishedDate)).map(t => (instant(t.AwardedAt) - instant(t.PublishedDate)) / 60000);
    const currentSla = await moduleSla(data, 'Tender', `CASE r."Status" WHEN 'Published' THEN r."PublishedDate" WHEN 'BidSubmissionOpen' THEN r."BidSubmissionOpenedAt" WHEN 'BidsClosed' THEN r."BidsClosedAt" WHEN 'BidOpeningInProgress' THEN r."BidOpeningStartedAt" WHEN 'UnderTechnicalEvaluation' THEN r."TechnicalEvaluationStartedAt" WHEN 'FinancialEvaluation' THEN r."FinancialEvaluationAt" WHEN 'WorkAwarded' THEN r."AwardedAt" WHEN 'WorkOrderIssued' THEN r."WorkOrderIssuedAt" END`, `r."Status" NOT IN ('Draft','TenderDraft','AgreementExecuted','Cancelled')`);
    const comparison = (await data.sql(`, pairs AS (SELECT t."TenderID",MAX(t."EstimatedCost") AS estimated,MAX(a."TenderValue") AS agreement FROM "Tender" t JOIN authorized e ON e."EstimateID"=t."EstimateID" LEFT JOIN "Agency" a ON a."TenderID"=t."TenderID" GROUP BY t."TenderID" HAVING COUNT(a."AgencyID")=1 AND COUNT(a."TenderValue")=1) SELECT COUNT(*)::int AS coverage,SUM(estimated) AS "estimatedValue",SUM(agreement) AS "agreementValue" FROM pairs`))[0];
    result.tender = { state: tenders.length ? 'available' : 'empty', count: tenders.length, distribution: [...groups].map(([label, count]) => ({ label, count })), processing: duration(times), missingPublicationDates: tenders.filter(t => !t.PublishedDate).length, currentSla, comparison, values: (await data.sql('SELECT SUM(t."EstimatedCost") AS "estimatedValue" FROM "Tender" t JOIN authorized e ON e."EstimateID"=t."EstimateID"'))[0] };
  } else result.tender = unavailable('Requires tender.view in addition to reports.view');
  if (moduleAllowed(user, ['agency.view'])) {
    const rows = await data.sql(`SELECT COALESCE(a."AgencyName",'Unnamed agency') AS label,COUNT(DISTINCT a."EstimateID")::int AS count,SUM(a."TenderValue") AS "agreementValue",COUNT(*) FILTER(WHERE e."Status" IN ('WorkCompleted','Billing','Completed'))::int AS completed,COUNT(*) FILTER(WHERE a."CompletionDate" IS NOT NULL AND a."CompletionDate"<CURRENT_DATE AND e."Status" NOT IN ('WorkCompleted','Billing','Completed'))::int AS delayed FROM "Agency" a JOIN authorized e ON e."EstimateID"=a."EstimateID" GROUP BY a."AgencyName" ORDER BY count DESC`);
    result.agency = { state: rows.length ? 'available' : 'empty', rows, note: 'Delayed only where an explicit completion date exists' };
  } else result.agency = unavailable('Requires agency.view in addition to reports.view');
  if (moduleAllowed(user, ['work.progress'])) {
    const latest = await data.sql('SELECT DISTINCT ON (wp."EstimateID") wp.*,e."EstimateNo",e."NameOfWork" FROM "WorkProgress" wp JOIN authorized e ON e."EstimateID"=wp."EstimateID" WHERE wp."Date" IS NOT NULL ORDER BY wp."EstimateID",wp."Date" DESC,wp."ProgressID" DESC');
    const progressCoverage = (await data.sql('SELECT COUNT(*)::int AS entries,COUNT(DISTINCT wp."EstimateID")::int AS works,COUNT(DISTINCT wp."EstimateID") FILTER(WHERE wp."Date" IS NOT NULL)::int AS "datedWorks" FROM "WorkProgress" wp JOIN authorized e ON e."EstimateID"=wp."EstimateID"'))[0];
    const stages = await data.sql('SELECT COALESCE(wp."Stage",\'Unspecified\') AS label,COUNT(*)::int AS count FROM "WorkProgress" wp JOIN authorized e ON e."EstimateID"=wp."EstimateID" GROUP BY 1');
    const history = await data.sql('SELECT wp."EstimateID",wp."Stage",wp."Percentage",wp."Date" FROM "WorkProgress" wp JOIN authorized e ON e."EstimateID"=wp."EstimateID" ORDER BY wp."Date",wp."ProgressID"');
    const measurements = await data.sql('SELECT mb."Status" AS label,COUNT(*)::int AS count FROM "MeasurementBook" mb JOIN authorized e ON e."EstimateID"=mb."EstimateID" GROUP BY 1');
    const workStatuses = await data.sql(`SELECT "Status" AS label,COUNT(*)::int AS count FROM authorized WHERE "Status" IN ('AgencySelected','WorkStarted','WorkCompleted','Billing','Completed') GROUP BY 1`);
    result.progress = { state: !progressCoverage.entries ? 'empty' : latest.length ? 'available' : 'unavailable', latest, stages, history, measurements, workStatuses, coverage: progressCoverage, portfolioPercentage: null, reason: latest.length ? 'No approved portfolio weighting definition' : 'Progress entries have no recorded dates; latest physical progress is unavailable' };
  } else result.progress = unavailable('Requires work.progress in addition to reports.view');
  if (moduleAllowed(user, ['bill.create', 'bill.check', 'bill.submit'])) {
    const distribution = await data.sql('SELECT b."Status" AS label,COUNT(*)::int AS count,SUM(b."BillAmount") AS gross,SUM(b."NetAmount") AS net,SUM(b."ApprovedAmount") AS approved FROM "Billing" b JOIN authorized e ON e."EstimateID"=b."EstimateID" GROUP BY 1');
    const types = await data.sql('SELECT b."BillType" AS label,COUNT(*)::int AS count FROM "Billing" b JOIN authorized e ON e."EstimateID"=b."EstimateID" GROUP BY 1');
    const processing = await data.sql(`, movements AS (SELECT w.*,LAG(w."DateTime") OVER(PARTITION BY w."BillID" ORDER BY w."DateTime",w."WorkflowID") AS receipt FROM "BillWorkflow" w JOIN "Billing" b ON b."BillID"=w."BillID" JOIN authorized e ON e."EstimateID"=b."EstimateID") SELECT "Stage" AS label,COUNT(*)::int AS samples,AVG(EXTRACT(EPOCH FROM ("DateTime"-receipt))/60) AS "meanMinutes" FROM movements WHERE receipt IS NOT NULL AND "DateTime">=receipt GROUP BY 1`);
    const bottlenecks = await data.sql(`SELECT COALESCE(b."CurrentStep",b."Status") AS label,COUNT(*)::int AS count FROM "Billing" b JOIN authorized e ON e."EstimateID"=b."EstimateID" WHERE b."Status" NOT IN ('Paid','Cancelled') GROUP BY 1`);
    const currentSla = await moduleSla(data, 'Billing', `(SELECT CASE WHEN w."ToUserID"=r."CurrentOwner" THEN w."DateTime" END FROM "BillWorkflow" w WHERE w."BillID"=r."BillID" ORDER BY w."DateTime" DESC,w."WorkflowID" DESC LIMIT 1)`, `r."Status" NOT IN ('Paid','Cancelled')`);
    result.billing = { state: distribution.length ? 'available' : 'empty', distribution, types, processing, bottlenecks, currentSla, durationBasis: 'Elapsed time between recorded bill workflow events; not verified desk episodes' };
  } else result.billing = unavailable('Requires an existing bill workflow permission in addition to reports.view');
  if (moduleAllowed(user, ['finance.inward', 'finance.verify', 'finance.recommend', 'finance.approve', 'finance.cheque'])) {
    const distribution = await data.sql('SELECT fw."Status" AS label,COUNT(*)::int AS count,SUM(fw."Amount") AS amount FROM "FinanceWorkflow" fw JOIN authorized e ON e."EstimateID"=fw."EstimateID" GROUP BY 1');
    const payments = await data.sql('SELECT bp."PaymentDate" AS date,COUNT(*)::int AS count,SUM(bp."PaymentAmount") AS amount FROM "BillingPayments" bp JOIN "Billing" b ON b."BillID"=bp."BillID" JOIN authorized e ON e."EstimateID"=b."EstimateID" GROUP BY 1 ORDER BY 1');
    const outstanding = await data.sql(`SELECT COUNT(*) FILTER(WHERE b."ApprovedAmount" IS NOT NULL)::int AS covered,COUNT(*)::int AS bills,SUM(CASE WHEN b."ApprovedAmount" IS NOT NULL THEN GREATEST(b."ApprovedAmount"-COALESCE(p.paid,0),0) END) AS amount FROM "Billing" b JOIN authorized e ON e."EstimateID"=b."EstimateID" LEFT JOIN (SELECT "BillID",SUM("PaymentAmount") paid FROM "BillingPayments" GROUP BY 1) p ON p."BillID"=b."BillID" WHERE b."Status"<>'Cancelled'`);
    const cheque = await data.sql('SELECT COUNT(*)::int AS count,SUM(fw."Amount") AS amount FROM "FinanceWorkflow" fw JOIN authorized e ON e."EstimateID"=fw."EstimateID" WHERE fw."ChequeNumber" IS NOT NULL');
    const processing = (await data.sql(`SELECT COUNT(*)::int AS "sampleCount",AVG(EXTRACT(EPOCH FROM(fw."ApprovedDate"-fw."InwardDate"))/60)::float8 AS "meanMinutes",percentile_cont(0.5) WITHIN GROUP(ORDER BY EXTRACT(EPOCH FROM(fw."ApprovedDate"-fw."InwardDate"))/60)::float8 AS "medianMinutes" FROM "FinanceWorkflow" fw JOIN authorized e ON e."EstimateID"=fw."EstimateID" WHERE fw."ApprovedDate">=fw."InwardDate"`))[0];
    const currentSla = await moduleSla(data, 'FinanceWorkflow', `(CASE r."Status" WHEN 'Inward' THEN r."InwardDate" WHEN 'Verification' THEN r."VerifiedDate" WHEN 'Recommended' THEN r."RecommendedDate" WHEN 'Approved' THEN r."ApprovedDate" END) AT TIME ZONE 'Asia/Kolkata'`, `r."Status" NOT IN ('ChequeIssued','Cancelled')`);
    result.finance = { state: distribution.length || payments.length ? 'available' : 'empty', distribution, payments, outstanding: outstanding[0], cheque: cheque[0], processing, processingBasis: 'Finance inward to recorded approval', currentSla, note: 'Recorded payments only; cheque issuance is not settlement' };
  } else result.finance = unavailable('Requires an existing finance workflow permission in addition to reports.view');
  return result;
}

async function inSnapshot(req, res, next, work) {
  let client;
  try {
    client = await db.pool.connect();
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await client.query("SET LOCAL TIME ZONE 'Asia/Kolkata'");
    await work(client);
    await client.query('COMMIT');
  } catch (error) {
    if (client) await client.query('ROLLBACK');
    if (error.status === 400) res.status(400).json({ error: error.message });
    else {
      console.error('[analytics] Query unavailable:', error.code || 'QUERY_FAILED');
      res.status(503).json({ error: 'Analytics is temporarily unavailable. Please retry.' });
    }
  } finally { client?.release(); }
}

exports.summary = (req, res, next) => inSnapshot(req, res, next, async client => {
  const data = await population(client, req.user, req.query);
  const kpis = (await data.sql(`SELECT COUNT(*)::int AS total,COUNT(*) FILTER(WHERE "Status" IN (${PENDING.map(s => `'${s}'`).join(',')}))::int AS pending,COUNT(*) FILTER(WHERE "Status"='Reverted')::int AS reverted,COUNT(*) FILTER(WHERE "Status" IN (${APPROVED.map(s => `'${s}'`).join(',')}))::int AS "currentlyApproved",COALESCE(SUM("GrandTotal"),0) AS "totalValue",COUNT("GrandTotal")::int AS "valueCoverage" FROM authorized`))[0];
  const historical = (await data.sql(`, finals AS (SELECT DISTINCT ON(w."EstimateID") w."EstimateID",w."Version",w."DateTime" FROM "Workflow" w JOIN authorized e ON e."EstimateID"=w."EstimateID" WHERE w."Action"='FinalApprove' ORDER BY w."EstimateID",w."DateTime" DESC,w."WorkflowID" DESC), amounts AS (SELECT f."EstimateID",CASE WHEN v.amount ~ '^[-]?[0-9]+([.][0-9]+)?$' THEN v.amount::numeric END AS amount FROM finals f LEFT JOIN LATERAL(SELECT vr."Data"->'abstract'->>'GrandTotal' AS amount FROM "Versions" vr WHERE vr."EstimateID"=f."EstimateID" AND vr."VersionNumber"=f."Version" AND vr."CreatedDate"<=f."DateTime" ORDER BY vr."CreatedDate" DESC,vr."VersionID" DESC LIMIT 1) v ON TRUE) SELECT COUNT(*)::int AS count,COUNT(amount)::int AS coverage,SUM(amount) AS value FROM amounts`))[0];
  const statuses = await data.sql('SELECT "Status" AS label,COUNT(*)::int AS count FROM authorized GROUP BY 1 ORDER BY 1');
  const monthly = await data.sql(`SELECT to_char("CreatedDate",'YYYY-MM') AS label,COUNT(*)::int AS count,COALESCE(SUM("GrandTotal"),0) AS value FROM authorized GROUP BY 1 ORDER BY 1`);
  // Event trend has its own explicit date window in addition to cohort selection.
  const from = data.scoped.filters.dateFrom;
  const to = data.scoped.filters.dateTo;
  const trendParams = [...data.scoped.params];
  let eventWindow = '';
  if (from) { trendParams.push(from); eventWindow += ` AND w."DateTime">=$${trendParams.length}::date`; }
  if (to) { trendParams.push(to); eventWindow += ` AND w."DateTime"<($${trendParams.length}::date+INTERVAL '1 day')`; }
  const scoped = await reportFilters(req.user, req.query);
  const trend = (await client.query(`WITH authorized AS (SELECT eh."EstimateID" FROM "EstimateHeader" eh${scoped.where}) SELECT to_char(w."DateTime",'YYYY-MM') AS label,COUNT(DISTINCT w."EstimateID") FILTER(WHERE w."Action"='Submit')::int AS submissions,COUNT(DISTINCT w."EstimateID") FILTER(WHERE w."Action"='FinalApprove')::int AS approvals FROM "Workflow" w JOIN authorized e ON e."EstimateID"=w."EstimateID" WHERE w."Action" IN ('Submit','FinalApprove')${eventWindow} GROUP BY 1 ORDER BY 1`, trendParams)).rows;
  const bottlenecks = [...new Set(data.queue.map(q => q.stage))].map(label => {
    const rows = data.queue.filter(q => q.stage === label);
    const ages = rows.map(q => q.minutes).filter(v => v != null);
    return { label, count: rows.length, ageCoverage: ages.length, oldestMinutes: ages.length ? Math.max(...ages) : null, medianMinutes: median(ages) };
  });
  const ageing = ['Under 1 day', '1–3 days', '3–7 days', '7+ days', 'Unavailable'].map(label => ({ label, count: data.queue.filter(q => q.ageBand === label).length }));
  const sla = ['Normal', 'Warning', 'Overdue', 'Unavailable'].map(label => ({ label, count: data.queue.filter(q => q.sla === label).length }));
  const completed = data.episodes.completed.filter(e => e.outcome === 'approved' && (!from || e.finishedAt >= instant(from + 'T00:00:00+05:30')) && (!to || e.finishedAt < instant(to + 'T00:00:00+05:30') + 86400000));
  const processing = [...new Set(completed.map(e => e.userId))].map(userId => ({ userId, ...duration(completed.filter(e => e.userId === userId).map(e => e.minutes)) }));
  kpis.historicallyApproved = historical.count;
  kpis.verifiedApprovedValue = historical.value;
  kpis.approvedValueCoverage = historical.coverage;
  kpis.overdue = data.queue.filter(q => q.sla === 'Overdue').length;
  const priorityCases = recordsFor(data, { metric: 'pending' }).sort((a,b) => Number(b.ApprovalSla === 'Overdue') - Number(a.ApprovalSla === 'Overdue') || (b.ApprovalAgeMinutes ?? -1) - (a.ApprovalAgeMinutes ?? -1)).slice(0,10);
  res.json({ asOf: new Date(data.now).toISOString(), timezone: 'Asia/Kolkata', filters: data.scoped.filters, kpis, monthly: numericCount(monthly), movements: trend, statuses, bottlenecks, ageing, sla, priorityCases, processing: { ...duration(completed.map(e => e.minutes)), byUser: processing, unmatchedActions: data.episodes.unmatchedActions, historicalRoleBasis: 'Actor IDs; historical role snapshots are unavailable' }, coverage: { pending: data.queue.length, aged: data.queue.filter(q => q.minutes != null).length, slaTracked: data.queue.filter(q => q.sla !== 'Unavailable').length, historicalSlaCompliance: unavailable('Approval-episode SLA targets were not snapshotted') }, modules: await advanced(data, req.user) });
});

exports.records = (req, res, next) => inSnapshot(req, res, next, async client => {
  const page = Number(req.query.page || 1);
  const pageSize = Number(req.query.pageSize || 20);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw badFilter('Invalid pagination');
  const data = await population(client, req.user, req.query);
  const rows = recordsFor(data, req.query);
  if (req.query.format === 'csv') {
    const fields = ['EstimateID','EstimateNo','NameOfWork','Status','FinancialYear','GrandTotal','CurrentOwnerName','ApprovalStage','ApprovalAgeMinutes','ApprovalAgeState','ApprovalSla'];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="authorized-analytics-records.csv"');
    return res.send('\uFEFF' + [fields.join(','), ...rows.map(row => fields.map(key => csvCell(row[key])).join(','))].join('\r\n'));
  }
  res.json({ rows: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page, pageSize });
});

exports.options = (req, res, next) => inSnapshot(req, res, next, async client => {
  const scoped = await reportFilters(req.user);
  const rows = (await client.query(`SELECT DISTINCT eh."FinancialYear",eh."Status",eh."RegionID",r."Name" AS "RegionName",eh."ZoneID",z."Name" AS "ZoneName",eh."DivisionID",d."Name" AS "DivisionName",eh."CircleID",c."Name" AS "CircleName",eh."WardID",w."Name" AS "WardName" FROM "EstimateHeader" eh LEFT JOIN "Regions" r ON r."RegionID"=eh."RegionID" LEFT JOIN "Zones" z ON z."ZoneID"=eh."ZoneID" LEFT JOIN "Divisions" d ON d."DivisionID"=eh."DivisionID" LEFT JOIN "Circles" c ON c."CircleID"=eh."CircleID" LEFT JOIN "Wards" w ON w."WardID"=eh."WardID"${scoped.where}`, scoped.params)).rows;
  const options = { financialYears: [...new Set(rows.map(r => r.FinancialYear).filter(Boolean))].sort().reverse(), statuses: [...new Set(rows.map(r => r.Status))].sort() };
  for (const level of ['Region','Zone','Division','Circle','Ward']) options[level.toLowerCase() + 's'] = [...new Map(rows.filter(r => r[level+'ID'] != null).map(r => [r[level+'ID'], { id: r[level+'ID'], name: r[level+'Name'] || String(r[level+'ID']) }])).values()];
  res.json(options);
});

module.exports.recordsFor = recordsFor;
