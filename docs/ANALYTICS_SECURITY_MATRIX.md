# Permission and geographic scope matrix

No production role grants were added or removed. Current grants were inspected in PostgreSQL, not inferred from navigation labels.

| Role | Reports/analytics | Estimate documents | Geographic rule |
| --- | --- | --- | --- |
| Administrator | reports.view: yes | estimate.view: yes | Existing board-wide access |
| SoRAdmin | yes | yes | Existing board-wide access |
| Manager | no | yes | Active circle assignments OR creator historical access |
| DGM | no | yes | Active division descendants OR creator historical access |
| GM | no | yes | Active zone descendants OR creator historical access |
| CGM | no | yes | Active corporation descendants OR creator historical access |
| DOP | no | yes | Deliberately board-wide; corporation assignment storage does not restrict visibility |
| ED | no | yes | Existing board-wide estimate visibility |
| MD | no | yes | Existing board-wide estimate visibility |
| TenderOfficer | no | yes | Existing estimate visibility |
| DirectorOfAdministration | no | no | Neither required grant exists |
| SiteEngineer | no | yes | Existing estimate visibility |
| BillingOfficer | no | yes | Existing estimate visibility |
| FinanceClerk | no | yes | Existing estimate visibility |
| FinanceManager | no | yes | Existing estimate visibility |
| FinanceHead | no | yes | Existing estimate visibility |

Every grant is re-read against the current account designation and active Role row. Unknown/deleted/disabled accounts fail closed. Geographic scope comes from the existing locationScope service. An account without current assignments retains its own created estimates only, not other estimates.

## Advanced module restrictions

Reports.view alone preserves access to all eight pre-existing report projections. It does not invent additional operational module permissions for **new advanced analytics**.

- Administrator currently has tender.view and agency.view, so tender and agency analytics are available.
- SoRAdmin has neither, so its advanced module panels do not expose counts or values.
- Neither report-enabled role currently has work.progress, a bill workflow permission or a finance workflow permission. Those new analytic panels are unavailable under current grants. Implementation and permission-scoped tests exist for explicitly granted combinations; this change adds no such grants.
- Finance/work/billing staff retain existing document access, but no restricted report payload is returned without reports.view.

## Verified boundaries

Server tests exercise all 16 roles, stale token designations, disabled accounts, missing/revoked grants, database errors, forged filters and record IDs. All eight report projections, new analytics/record/options endpoints and both document formats are tested. Synthetic test records and temporary account/assignment edits roll back; role-grant snapshots remain unchanged.

Browser tests intercept API traffic with explicit fixtures, and verify direct URL denial, navigation visibility, fresh grants, focus-time revocation, no document tab without estimate.view, keyboard operation and scoped chart-record/export flows. They do not substitute for server authorization tests.
