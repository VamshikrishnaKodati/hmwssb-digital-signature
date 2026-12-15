# Current permission matrix

Read-only database evidence, 7 December 2026: 16 active roles, 60 permission definitions, 128 role-permission links. This is the current DB grant matrix, not the static convenience map in rbac.js. No grants were changed. A grant alone is insufficient where role, state, entity owner or configured authority checks also apply.

| Role | estimate.view | estimate.create | tender.view | tender.create | bid.submit | bid.open | tender.evaluate | tender.award | agency.create | work.progress | measurement.create | bill.create | finance.approve | reports.view | users.manage |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Administrator | Yes | No | Yes | No | No | No | No | No | No | No | No | No | No | Yes | Yes |
| BillingOfficer | Yes | No | No | No | No | No | No | No | No | No | No | Yes | No | No | No |
| CGM | Yes | Yes | No | No | No | No | No | No | No | No | No | No | No | No | No |
| DGM | Yes | Yes | No | No | No | No | No | No | No | No | No | No | No | No | No |
| DirectorOfAdministration | No | No | Yes | No | No | No | No | Yes | Yes | No | No | No | No | No | No |
| DOP | Yes | Yes | No | No | No | No | No | No | No | No | No | No | No | No | No |
| ED | Yes | Yes | No | No | No | No | No | No | No | No | No | No | No | No | No |
| FinanceClerk | Yes | No | No | No | No | No | No | No | No | No | No | No | No | No | No |
| FinanceHead | Yes | No | No | No | No | No | No | No | No | No | No | No | Yes | No | No |
| FinanceManager | Yes | No | No | No | No | No | No | No | No | No | No | No | No | No | No |
| GM | Yes | Yes | No | No | No | No | No | No | No | No | No | No | No | No | No |
| Manager | Yes | Yes | Yes | No | No | No | No | No | No | No | No | No | No | No | No |
| MD | Yes | No | No | No | No | No | No | No | No | No | No | No | No | No | No |
| SiteEngineer | Yes | No | No | No | No | No | No | No | No | Yes | Yes | No | No | No | No |
| SoRAdmin | Yes | No | No | No | No | No | No | No | No | No | No | No | No | Yes | No |
| TenderOfficer | Yes | No | Yes | Yes | Yes | Yes | Yes | No | No | No | No | No | No | No | No |

## Complete grants by role

### Administrator

`agency.view`, `audit.view`, `estimate.delete`, `estimate.fcnAssign`, `estimate.restore`, `estimate.view`, `notifications.view`, `reports.view`, `tender.view`, `users.manage`

### BillingOfficer

`bill.check`, `bill.create`, `bill.return`, `bill.submit`, `estimate.view`, `measurement.verify`, `notifications.view`

### CGM

`estimate.create`, `estimate.edit`, `estimate.submit`, `estimate.submitApproval`, `estimate.view`, `notifications.view`

### DGM

`bill.check`, `bill.recommend`, `bill.return`, `estimate.approve`, `estimate.create`, `estimate.delete`, `estimate.edit`, `estimate.reviewForward`, `estimate.submit`, `estimate.tsApprove`, `estimate.tsReturn`, `estimate.verify`, `estimate.view`, `notifications.view`, `procurement.return`

### DirectorOfAdministration

`agency.create`, `agency.select`, `agency.view`, `bid.view`, `estimate.generateFCN`, `estimate.generateSanction`, `estimate.tsApprove`, `estimate.tsAssign`, `estimate.tsReturn`, `estimate.verifyFCN`, `estimate.verifySanction`, `procurement.return`, `tender.agreement`, `tender.award`, `tender.view`, `tender.workOrder`

### DOP

`estimate.approve`, `estimate.create`, `estimate.edit`, `estimate.submit`, `estimate.view`, `notifications.view`

### ED

`estimate.approve`, `estimate.create`, `estimate.edit`, `estimate.submit`, `estimate.view`, `notifications.view`

### FinanceClerk

`estimate.view`, `finance.inward`, `finance.verify`, `notifications.view`

### FinanceHead

`estimate.view`, `finance.approve`, `finance.cheque`, `notifications.view`

### FinanceManager

`estimate.view`, `finance.recommend`, `finance.verify`, `notifications.view`

### GM

`bill.check`, `bill.recommend`, `bill.return`, `estimate.create`, `estimate.edit`, `estimate.recommend`, `estimate.reviewForward`, `estimate.submit`, `estimate.tsApprove`, `estimate.tsReturn`, `estimate.view`, `notifications.view`, `procurement.return`

### Manager

`bill.check`, `bill.recommend`, `bill.return`, `estimate.create`, `estimate.edit`, `estimate.submit`, `estimate.view`, `notifications.view`, `tender.view`

### MD

`estimate.fcnAssign`, `estimate.finalApprove`, `estimate.view`, `notifications.view`

### SiteEngineer

`estimate.view`, `measurement.create`, `notifications.view`, `work.complete`, `work.progress`, `work.start`

### SoRAdmin

`estimate.view`, `notifications.view`, `reports.view`

### TenderOfficer

`bid.open`, `bid.submit`, `bid.view`, `estimate.tender`, `estimate.view`, `notifications.view`, `tender.close`, `tender.create`, `tender.evaluate`, `tender.finEval`, `tender.l1`, `tender.publish`, `tender.techEval`, `tender.update`, `tender.view`

## Scope and effective authorization

Manager: assigned circles; DGM: assigned divisions; GM: assigned zones; CGM: assigned corporations. For scoped estimates, creator historical access is retained. DOP corporation assignment does not narrow deliberate board-wide access. Other staff retain their existing scope behavior. These rules must never be applied to a contractor by inventing a staff designation.

Reports/exports re-read current active identity and grants; several older module routes do not. The route catalog and GAP_ANALYSIS describe those differences. Registration-review permissions are proposed and **unassigned**; no existing role receives them by inference.

Source: `server/services/locationScope.js:3`, `server/middleware/rbac.js:8`, `server/middleware/reportAccess.js:1`; [raw grants](../../artifacts/tender-discovery/database-schema.json).
