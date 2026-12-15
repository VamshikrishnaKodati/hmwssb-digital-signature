const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PENDING, APPROVED, validateFilters, approvalEpisodes, currentApproval, median, instant } = require('../utils/analyticsMetrics');
const event = (id, action, from, to, minute, version = 1) => ({ WorkflowID: id, EstimateID: 1, Action: action, FromUserID: from, ToUserID: to, DateTime: new Date(Date.UTC(2026, 3, 1, 0, minute)), Version: version });

test('canonical approval states separate pending, reverted and downstream work', () => {
  assert.equal(PENDING.length, 6);
  assert.ok(!PENDING.some(status => APPROVED.includes(status)));
  assert.ok(APPROVED.includes('Billing') && APPROVED.includes('FinalApproved'));
  assert.ok(!APPROVED.includes('Reverted'));
});
test('filter validation rejects impossible dates, inverted ranges, forged basis and geography', () => {
  for (const query of [{ dateFrom: '2026-02-30' }, { dateFrom: '2026-04-02', dateTo: '2026-04-01' }, { dateBasis: 'anything' }, { circleId: "1 OR TRUE" }, { financialYear: '2026-28' }, { status: "Submitted' OR TRUE" }]) assert.throws(() => validateFilters(query), error => error.status === 400);
  assert.equal(validateFilters({ financialYear: '2026-27', dateFrom: '2026-04-01', dateTo: '2027-03-31' }).dateBasis, 'created');
});
test('India date semantics preserve midnight, financial-year and inclusive-end boundaries', () => {
  assert.equal(instant('2026-04-01 00:00:00'), Date.parse('2026-03-31T18:30:00Z'));
  assert.equal(instant('2027-03-31 23:59:59'), Date.parse('2027-03-31T18:29:59Z'));
  assert.ok(Number.isNaN(instant(null)));
});
test('returns, resubmission and reassignment never bridge approval episodes', () => {
  const episodes = approvalEpisodes([event(1, 'Submit', 1, 2, 0), event(2, 'Revert', 2, 1, 10), event(3, 'Submit', 1, 2, 20, 2), event(4, 'Reassign', 2, 3, 25, 2), event(5, 'Approve', 3, 4, 30, 2)]);
  assert.deepEqual(episodes.completed.map(row => [row.outcome, row.minutes]), [['returned', 10], ['approved', 5]]);
  assert.equal(episodes.open.get(1).userId, 4);
});
test('missing receipt, version mismatch, changed owner and future receipt yield unavailable ageing', () => {
  const episodes = approvalEpisodes([event(1, 'Approve', 2, 3, 10)]);
  assert.equal(episodes.completed.length, 0);
  assert.equal(episodes.unmatchedActions, 1);
  const estimate = { EstimateID: 1, Status: 'DGM_Approved', Version: 2, CurrentOwner: 3 };
  assert.equal(currentApproval(estimate, episodes, Date.UTC(2026, 3, 1, 1)).minutes, null);
});
test('stale/resolved SLA timers are excluded; aligned current timers are measurable', () => {
  const episodes = approvalEpisodes([event(1, 'Submit', 1, 2, 0)]);
  const estimate = { EstimateID: 1, Status: 'Submitted', Version: 1, CurrentOwner: 2, SlaStartedAt: '2026-04-01T00:00:01Z', SlaDueAt: '2026-04-01T00:20:00Z', SlaStatus: 'Normal' };
  assert.equal(currentApproval(estimate, episodes, Date.UTC(2026, 3, 1, 0, 30)).sla, 'Overdue');
  assert.equal(currentApproval({ ...estimate, SlaStatus: 'Resolved' }, episodes, Date.UTC(2026, 3, 1, 0, 30)).sla, 'Unavailable');
  assert.equal(currentApproval({ ...estimate, SlaStartedAt: '2026-03-01T00:00:00Z' }, episodes, Date.UTC(2026, 3, 1, 0, 30)).sla, 'Unavailable');
});
test('zero duration is measurable; no samples is unavailable', () => {
  assert.equal(median([]), null);
  assert.equal(median([0]), 0);
  assert.equal(median([20, 10, 30, 0]), 15);
});
test('event-month drill-down honors the same inclusive event date window as the chart', () => {
  const { recordsFor } = require('../controllers/analyticsController');
  const headers = [{ EstimateID: 1 }, { EstimateID: 2 }];
  const events = [{ EstimateID: 1, Action: 'Submit', DateTime: new Date('2026-12-01T00:00:00+05:30') }, { EstimateID: 2, Action: 'Submit', DateTime: new Date('2026-12-07T23:59:59+05:30') }];
  const records = recordsFor({ headers, events, queue: [] }, { metric: 'submission-month', bucket: '2026-12', dateFrom: '2026-12-05', dateTo: '2026-12-07' });
  assert.deepEqual(records.map(row => row.EstimateID), [2]);
});
