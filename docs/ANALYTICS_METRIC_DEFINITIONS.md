# Reports and analytics metric definitions

All populations require an active account, active role and current `reports.view` grant. SQL applies the shared estimate scope before filtering, aggregation, history lookup, drill-down or CSV export. Documents and document search instead require `estimate.view`. No grants are added.

## Population and dates

- Financial year is the stored estimate `FinancialYear`; the business year is April–March.
- Dates use Asia/Kolkata. A to-date includes the entire local day: `< dateTo + 1 day`. SQL compares local timestamp columns against date boundaries, not browser UTC midnight.
- Analytics explicitly converts naive estimate/workflow/publication timestamps to Asia/Kolkata instants before Node calculations, and sets the reporting transaction timezone locally. Host timezone never defines an approval episode or month bucket.
- Date basis is estimate creation (default), any recorded submission (`Submit`), or any recorded final approval (`FinalApprove`). FY, date range, status and all geographic filters intersect the authorized estimate cohort.
- Monthly creation counts group that cohort by creation month. Submission/approval trends count distinct estimates per event month, additionally within the selected event-date window. Repeat submissions in one month count once; an estimate may occur in several months.
- Only recorded months are plotted. No forecasts, fabricated timestamps, extrapolated activity or percentage changes are inferred.
- Deleted estimates are outside the current population. Their preserved snapshots are not silently merged into current totals.

## Status and approvals

- Pending approvals: Submitted, DGM_Approved, GM_Recommended, CGM_Submitted, DOP_Approved, ED_Approved.
- Current approved report: final approval and downstream lifecycle states in `analyticsMetrics.APPROVED`, including legacy Approved/Signed and sanction, tender, execution, billing and completed states. Draft/Reverted are excluded.
- Historically approved: distinct authorized estimates with a recorded `FinalApprove`, regardless of their current state. Reapproval does not duplicate the estimate KPI.
- Current reverted: `Status = Reverted`.
- Status distribution counts each estimate once. The total reconciles to the cohort count.

## Money

- Total estimate value sums one Abstract row per estimate in PostgreSQL NUMERIC. Missing abstracts are disclosed through value coverage; they are not fabricated records.
- Verified approved value uses the latest final-approval event and the latest saved version snapshot at or before that event, matching its version number. The value is `Versions.Data.abstract.GrandTotal`. It is **not** today's potentially changed abstract. Missing snapshots produce unavailable/partial coverage.
- Bill amounts are aggregated before payment joins. Recorded payments sum BillingPayments independently; cheque issuance is shown separately.
- Outstanding amounts are approved bill amounts less recorded payments, floored at zero per bill, excluding cancelled bills. Bills without an approved amount are excluded and coverage is exposed. This is not proof of bank settlement.
- API amounts remain decimal strings; the UI formats them in INR. SQL, not floating-point JavaScript arithmetic, performs financial sums.

## Approval episodes and durations

- An episode begins at a recorded submission or recognized approval handoff to an actor ID. An explicit approval reassignment starts a fresh episode.
- A completed approval requires a matching acting user, estimate version and non-negative elapsed time. Return outcomes are kept separate from successful approvals. Resubmission never bridges to an older receipt.
- A current episode must match CurrentOwner and current Version. Missing, future or inconsistent receipts yield unavailable age, never a fallback to CreatedDate.
- Current stage labels use the current owner role, falling back to the status-implied approval desk. Historical duration groups use actor IDs because historical role snapshots are absent; no historical role identity is invented.
- Mean/median processing durations include identifiable successful completed episodes. Sample counts, unmatched actions and current age coverage are displayed. Reassigned, superseded and unpaired episodes are not treated as completed samples.
- Age bands: under one day, 1–3 days, 3–7 days, 7+ days; unavailable is a separate category. Elapsed time is calendar time, not working days.

## SLA reliability

- Current SLA metrics cover pending approvals whose timer is unresolved, has a valid increasing start/due pair and starts within 60 seconds of the matching current receipt. This is a synchronization check, not a new deadline policy.
- Overdue means server time is later than the reliable due date. Warning uses the active stage's recorded WarningMinutes where available.
- Resolved or stale prior-stage timers are excluded and shown as unavailable coverage. No timers are reset, histories rewritten, targets backfilled or policies changed.
- Historical completed-episode SLA compliance is unavailable because episode-specific historical targets were not snapshotted. Current policies are not applied retroactively.

## Advanced modules

- Analytics requires both reports.view and the module's existing permission: tender.view; agency.view; work.progress; bill.create/bill.check/bill.submit; or a finance workflow permission. A report grant is not a new module grant.
- Tender status uses the existing server tender-state helper. Publication-to-award durations require both timestamps in chronological order. Missing publication dates are disclosed.
- Agency groups count distinct assigned estimates and sum recorded agreement values. Delay is only reported against an explicit completion date for incomplete work.
- Progress uses the latest dated record per work, breaking same-day ties by ProgressID. Stage rows/history and verified measurement distributions remain distinct. No portfolio completion percentage is calculated without an approved weighting rule.
- Bill elapsed durations are explicitly labelled inter-event intervals, not verified approval desk episodes. Missing event pairs yield no samples.
- No source rows means empty. Missing required evidence means unavailable. Partial evidence carries numerator/denominator coverage. Unauthorized modules expose no totals or records.
