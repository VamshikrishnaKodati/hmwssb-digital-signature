# Reports and analytics API

Every endpoint requires authentication. Report endpoints additionally read current account activity, active role and database permission grants on **every request**. Authorization is not trusted from the token role, local storage or a stale permission cache. Responses use `Cache-Control: no-store`.

## Endpoints

| Method/path | Required grant | Response |
| --- | --- | --- |
| GET `/api/reports/analytics` | reports.view | KPIs, monthly creation and event series, current status, bottlenecks, ageing, SLA coverage, completed processing samples and permission-gated advanced modules |
| GET `/api/reports/analytics/records` | reports.view | Matching authorized estimate records, total, page and pageSize |
| GET `/api/reports/options` | reports.view | FY, current statuses and geographic options derived only from authorized estimates |
| GET `/api/reports/estimate-register` | reports.view | Existing estimate register array |
| GET `/api/reports/pending` | reports.view | Current pending financial approvals array |
| GET `/api/reports/approved` | reports.view | Current final-approved/downstream lifecycle array |
| GET `/api/reports/tender` | reports.view | Existing tender report array |
| GET `/api/reports/agency` | reports.view | Existing agency report array |
| GET `/api/reports/work-progress` | reports.view | Existing progress report array |
| GET `/api/reports/billing` | reports.view | Existing billing report array |
| GET `/api/reports/estimate-movement` | reports.view | Existing workflow history report array |
| GET `/api/exports/estimates?search=...` | estimate.view | Up to 25 safe estimate search results with ID, number, work name, status and FY |
| GET `/api/exports/:id/pdf` | estimate.view | Existing complete PDF generator and filename headers |
| GET `/api/exports/:id/excel` | estimate.view | Existing complete workbook generator and filename headers |

Document permissions do not grant analytics access. All eight existing report URLs and array response contracts remain supported. Existing PDF and Excel generators are preserved.

## Shared filters

`financialYear=2026-27`, `dateFrom=2026-04-01`, `dateTo=2027-03-31`, `dateBasis=created|submitted|approved`, `status`, `regionId`, `zoneId`, `divisionId`, `circleId`, `wardId`.

All filters intersect scope; no filter can widen access. Invalid dates, date basis, FY, status and IDs return 400. Date-to includes the full local day in Asia/Kolkata. FY uses stored estimate FY, not a substituted browser year. See ANALYTICS_METRIC_DEFINITIONS.md for cohort and event-window semantics.

## Drill-downs and CSV

`metric=total|pending|historical-approved|reverted|overdue|status|month|submission-month|approval-month|bottleneck|ageing|sla`.

Category metrics take `bucket` (exact status, YYYY-MM, stage, age band or SLA category). Pagination accepts positive `page` and `pageSize` from 1 through 100; default size 20. `search` narrows number, work name or ID. `format=csv` exports all matching authorized records with the same filters and metric selection; CSV cells are quoted and formula-prefix escaped. No unrelated aggregate is included in a record response.

## Availability and coverage

Module state is `available`, `empty` (no source rows), or `unavailable` (no module grant or required evidence). Null duration/value is unavailable, never silently zero. Core summary includes value snapshot coverage, current age/SLA coverage, sample counts and unmatched workflow actions. Historical SLA compliance remains unavailable.

Analytics uses a repeatable-read, read-only PostgreSQL snapshot. Counts, money and monthly series are SQL aggregates; episode calculations run on server-side authorized history. Amounts remain NUMERIC decimal strings through the API.

## Failures

- 401: missing/invalid authentication.
- 403: missing current grant, inactive account/role, or out-of-scope document.
- 400: invalid filters, pagination or document ID.
- 404: missing document record.
- 503: authorization/database/document service unavailable. Server logs receive error codes; responses do not expose SQL, paths or configuration.

## Performance boundary

The current small dataset is reconciled directly. Approval history is fetched only for the authorized filtered cohort; it is not sent to the browser. Large deployments should profile the history and header scans and may need maintained episode materialization after historical-role/target recording rules are approved. No speculative index migration or dependency is added.
