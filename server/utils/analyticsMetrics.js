const PENDING = ['Submitted', 'DGM_Approved', 'GM_Recommended', 'CGM_Submitted', 'DOP_Approved', 'ED_Approved'];
const APPROVED = ['Approved', 'MD_Approved', 'FinalApproved', 'Signed', 'FCNGenerated', 'AdminSanctionGenerated', 'GMReviewed', 'DGMReviewed', 'TSPending', 'TSApproved', 'TenderPublished', 'TenderClosed', 'TechnicalEvaluation', 'FinancialEvaluation', 'L1Identified', 'WorkAwarded', 'WorkOrderIssued', 'AgreementExecuted', 'AgencySelected', 'WorkStarted', 'WorkCompleted', 'Billing', 'Completed'];
const STATUSES = ['Draft', 'Reverted', ...PENDING, ...APPROVED];
const STAGES = { Submitted: 'DGM', DGM_Approved: 'GM', GM_Recommended: 'CGM', CGM_Submitted: 'DOP', DOP_Approved: 'ED', ED_Approved: 'MD' };
const APPROVAL_ACTIONS = ['Approve', 'Recommend', 'SubmitForApproval', 'ApproveAtDOP', 'ApproveAtED', 'FinalApprove'];
const HANDOFF_ACTIONS = ['Submit', ...APPROVAL_ACTIONS.filter(a => a !== 'FinalApprove'), 'Reassign', 'ReassignApproval'];
const RETURN_ACTIONS = ['Revert', 'ReturnToGM', 'ReturnToDGM', 'ReturnToCGM'];

function badFilter(message) { return Object.assign(new Error(message), { status: 400 }); }
function dateValue(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1 || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) throw badFilter('Dates must be valid YYYY-MM-DD values');
  return value;
}
function validateFilters(query) {
  const filters = {};
  for (const key of ['dateFrom', 'dateTo']) if (query[key]) filters[key] = dateValue(String(query[key]));
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) throw badFilter('From date must not be after to date');
  filters.dateBasis = query.dateBasis || 'created';
  if (!['created', 'submitted', 'approved'].includes(filters.dateBasis)) throw badFilter('Unknown date basis');
  if (query.financialYear) {
    const fy = String(query.financialYear);
    if (!/^\d{4}-\d{2}$/.test(fy) || Number(fy.slice(-2)) !== (Number(fy.slice(0, 4)) + 1) % 100) throw badFilter('Financial year must be consecutive YYYY-YY');
    filters.financialYear = fy;
  }
  if (query.status) {
    if (!STATUSES.includes(query.status)) throw badFilter('Unknown estimate status');
    filters.status = query.status;
  }
  for (const key of ['regionId', 'zoneId', 'divisionId', 'circleId', 'wardId']) if (query[key]) {
    if (!/^\d+$/.test(String(query[key])) || Number(query[key]) < 1 || Number(query[key]) > 2147483647) throw badFilter('Invalid organization filter');
    filters[key] = Number(query[key]);
  }
  return filters;
}

// Datetimes without an offset are local Asia/Kolkata database timestamps.
function instant(value) {
  if (value == null || value === '') return NaN;
  if (value instanceof Date) return value.getTime();
  const text = String(value);
  return Date.parse(/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(text) && !/(Z|[+-]\d\d:\d\d)$/.test(text) ? text.replace(' ', 'T') + '+05:30' : text);
}
function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function approvalEpisodes(events) {
  const open = new Map();
  const completed = [];
  let unmatchedActions = 0;
  const ordered = [...events].sort((a, b) => instant(a.DateTime) - instant(b.DateTime) || a.WorkflowID - b.WorkflowID);
  for (const event of ordered) {
    const time = instant(event.DateTime);
    if (!Number.isFinite(time)) { unmatchedActions++; continue; }
    const previous = open.get(event.EstimateID);
    if (APPROVAL_ACTIONS.includes(event.Action) || RETURN_ACTIONS.includes(event.Action)) {
      if (previous && previous.userId === event.FromUserID && previous.version === event.Version && time >= previous.startedAt) {
        completed.push({ ...previous, finishedAt: time, minutes: (time - previous.startedAt) / 60000, outcome: RETURN_ACTIONS.includes(event.Action) ? 'returned' : 'approved', action: event.Action });
      } else unmatchedActions++;
      open.delete(event.EstimateID);
    }
    if (HANDOFF_ACTIONS.includes(event.Action) && event.ToUserID != null) {
      // A fresh submission/reassignment starts a new episode; never bridge it
      // to an earlier version or count a superseded episode as completed.
      open.set(event.EstimateID, { estimateId: event.EstimateID, userId: event.ToUserID, startedAt: time, version: event.Version, receiptAction: event.Action });
    }
  }
  return { open, completed, unmatchedActions };
}

function currentApproval(estimate, episodes, now, warningMinutes = null) {
  if (!PENDING.includes(estimate.Status)) return null;
  const episode = episodes.open.get(estimate.EstimateID);
  const valid = episode && episode.userId === estimate.CurrentOwner && episode.version === estimate.Version && episode.startedAt <= now;
  const minutes = valid ? (now - episode.startedAt) / 60000 : null;
  const started = instant(estimate.SlaStartedAt);
  const due = instant(estimate.SlaDueAt);
  const tracked = Boolean(valid && Number.isFinite(started) && Number.isFinite(due) && due > started && Math.abs(started - episode.startedAt) <= 60000 && estimate.SlaStatus !== 'Resolved');
  const sla = !tracked ? 'Unavailable' : due < now ? 'Overdue' : warningMinutes != null && due - now <= warningMinutes * 60000 ? 'Warning' : 'Normal';
  return { estimateId: estimate.EstimateID, stage: estimate.CurrentOwnerRole || STAGES[estimate.Status], owner: estimate.CurrentOwnerName || 'Unassigned', minutes, ageBand: minutes == null ? 'Unavailable' : minutes < 1440 ? 'Under 1 day' : minutes < 4320 ? '1–3 days' : minutes < 10080 ? '3–7 days' : '7+ days', sla };
}

module.exports = { PENDING, APPROVED, STATUSES, STAGES, APPROVAL_ACTIONS, validateFilters, badFilter, instant, median, approvalEpisodes, currentApproval };
