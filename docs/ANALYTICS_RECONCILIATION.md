# Analytics reconciliation

Read-only local PostgreSQL snapshot: 7 December 2026. Reproduce with `node server/tests/reconcile-analytics.cjs`. Machine-readable evidence: `artifacts/reports-analytics/reconciliation.json`.

| Metric | Database / analytics | Matching drill-down |
| --- | --- | --- |
| Current estimate population | 5 | 5 |
| Pending financial approvals | 3 | 3 |
| Current approved/downstream lifecycle | 2 | Status distribution |
| Recorded historical final approvals | 3 distinct estimates | 3 |
| Current reverted | 0 | 0 |
| Reliable overdue current approvals | 0 of 2 tracked cases | 0 |
| Total saved estimate value | ₹2,43,564.68 | One abstract per estimate |
| Verified historical approval value | ₹2,12,844.12 | 3/3 matching version snapshots |

Current statuses: Submitted 2; DGM_Approved 1; AgencySelected 1; Billing 1. Monthly creation: September 2026 = 3, December 2026 = 2. Both partitions sum to 5.

Age coverage is 3/3 pending estimates. Reliable SLA coverage is 2/3: one resolved prior-stage timer is excluded. Historical episode compliance remains unavailable; no historical target was fabricated or backfilled.

Administrator can see tender and agency analytics under existing grants. Progress, billing and finance analytics are unavailable to that account under current module grants; report-only roles receive no unauthorized module totals. Under explicitly simulated test grants, empty finance records stay empty, undated progress stays unavailable and multiple payment rows do not multiply bill amounts.

The financial fan-out test inserts two isolated payments of ₹2.05 and ₹3.10 against a bill with ₹10 approved. Recorded payments reconcile to ₹5.15; outstanding reconciles to ₹4.85, while total bill net amounts remain unchanged. All fixtures roll back.

The latest measured local summary call took approximately 141 ms for this small cohort, including database setup overhead. This is not a production load test. No orphan abstracts or persisted security-test estimates were found.

## Reconciliation rules

- Counts use distinct estimate identities where an event can repeat.
- Money uses PostgreSQL NUMERIC aggregation; payment/bill tables are aggregated independently.
- The current approved report and historical approval KPI intentionally differ.
- Date-window, status, month, queue and age drill-downs use the same authorized cohort as the chart/KPI.
- A recorded event month's drill-down also respects the selected inclusive event window.
- No unauthenticated API request can obtain these results; standalone reconciliation explicitly selects an active, currently report-authorized local account.
