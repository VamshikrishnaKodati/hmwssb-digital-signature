# WMS engineering discovery and design report

**Estimate-to-cheque acceptance:** [DOCX report and all-role user guide](../workflow/WMS_Estimate_to_Cheque_Test_Report_and_User_Guide.docx), with the [editable issue register and operating guide](../workflow/WORKFLOW_GUIDE_AND_ISSUE_REGISTER.md). It records the completed local journey, finance transaction corrections, test evidence and remaining policy/UI gaps.

**Latest interface increment:** [institutional WMS design, backend boundaries, reference traceability and verification](GOVERNMENT_MODERN_IMPLEMENTATION.md). It combines the Telangana reference structure with the WMS interface across public, contractor and staff workspaces.

**7 December 2026 · Discovery completed; implementation approved and in progress**

The latest practice-only contract decision is **L1 → Award → mandatory LOA → Work Order → Agreement → Site Engineer Assignment → Commencement**. It supersedes the earlier agreement-first reply. See [implemented contract controls and verification](PRACTICE_CONTRACT_IMPLEMENTATION.md). Historical discovery findings below remain the recorded baseline; they are not a current implementation acceptance claim.

**8 December update:** the public tender, contractor registration/bidding/receipt and Tender Officer operations pages are implemented in the isolated practice channel. See the [portal guide, URLs and complete estimate-to-bill verification](PRACTICE_PORTAL_GUIDE.md). Official procurement integration remains disabled.

The current interface uses **WMS Procurement Portal**, **Tender notices**, **Contractor registration**, **Bid submission** and **Contracts**. See the [presentation terminology update](PORTAL_TERMINOLOGY.md); implementation URLs and historical records remain stable.

The current WMS already implements substantial estimate, sanction, tender, execution, billing, finance, reporting and role-specific functionality. Extend that application with a separate, explicitly labelled **WMS Procurement Lab**; do not replace it or expose staff APIs as a public bidder interface. A future official integration remains disabled until authorized documentation/access is provided.

The engineering specification was read completely and copied from the supplied attachment to [the requested repository path](../WMS_Codex_Master_Engineering_Specification.docx). Its source hash is `6c64d14bb3c30db418caa329396e80e2c00313adc2333310351f754581e06f66`. Document instructions are treated as project requirements within the user's discovery-only request, not as permission to implement, expand grants, deploy, push or interact with the official platform beyond public research.

## Read the report

| Deliverable | Contents |
|---|---|
| [AS-IS workflows](AS_IS_WORKFLOW.md) | Organization/SoR, maker-checker approvals and exceptions, sanctions, both procurement paths, tender states, execution, bills, finance, reports and retained behavior |
| [Workflow verification](WORKFLOW_VERIFICATION.md) | Exact commands, actual results, isolation, five runtime observations and limitations |
| [Official/open-source reference review](TELANGANA_EPROCUREMENT_REFERENCE.md) | Public Playwright captures, official manuals, comparison, license/maintenance/stack checks and unverified API capabilities |
| [Gap analysis](GAP_ANALYSIS.md) | Ranked reproduced/static gaps, missing capabilities and preserved business functionality |
| [TO-BE workflows](TO_BE_WORKFLOW.md) | Practice/official boundary, registration, participation/receipts, evaluation/award and UX proposal |
| [System design](SYSTEM_DESIGN.md) | Current/target architecture, proposed data relationships, transactions, time/money and additive migration strategy |
| [Physical ERD](ER_DIAGRAM.md) | All 64 tables and 139 foreign keys, with [Mermaid source](AS_IS_ERD.mmd) and complete schema evidence |
| [API contracts](API_CONTRACTS.md) | Critical current contracts and proposed public/contractor/review/publication operations; [complete 187-route catalog](EXISTING_API_CATALOG.md) |
| [Security model](SECURITY_AND_COMPLIANCE.md) | Identity audiences, ownership, geography, financial/document confidentiality, audit and release gates |
| [Actual permission matrix](PERMISSION_MATRIX.md) | All 16 roles/current grants; no newly assigned permissions |
| [Implementation plan](IMPLEMENTATION_PLAN.md) | Small, reversible phases with dependencies, approval/rollback/verification gates |
| [Test plan](TEST_PLAN.md) | Positive, negative, concurrency, confidentiality, reconciliation, UX and operational acceptance |
| [Open decisions](DECISIONS.md) | Policy ambiguities and who must resolve them before affected implementation |
| [Repository inventory](REPOSITORY_INVENTORY.md) | Repository-wide structural scan and documentation/migration/source evidence |

## Findings that matter before implementation

1. Current list masking is insufficient: opening and technical-evaluation action responses disclose financial amounts. Synthetic legacy document content also remains in a masked list response.
2. A role without tender.view can read a tender preview; published document metadata can be deleted; attachment failure can leave a persisted bid after a failed submission response. All were reproduced with isolated synthetic data.
3. Contract sequencing differs across UI/capabilities and API guards. Both orderings work today. Preserve compatibility and obtain an explicit new-channel decision.
4. Contractor identity/review/ownership, a public allowlist, channel separation, immutable external receipts and a protected external document system do not yet exist.
5. Official public screens/guides establish reference concepts, not an authorized API or permission to conduct real procurement. The named open-source repositories are reference material, not compatible dependencies to import.

All **478 backend tests** and the fresh production build passed. The complete browser run produced **100 passed / 32 failed / 0 skipped**; failure groups and limits are recorded in WORKFLOW_VERIFICATION. The separate behavioral probe reproduced five control findings; its pass is not a security acceptance pass. No application implementation is authorized by these results.

## Specification traceability

| Specification section | Report coverage |
|---|---|
| 01 Purpose / two models | TO_BE, SYSTEM_DESIGN, official-reference review |
| 02 Current WMS | AS_IS, WORKFLOW_VERIFICATION, full API/DB/permission inventories |
| 03 Practice portal | TO_BE and IMPLEMENTATION_PLAN |
| 04 Registration / bids | TO_BE, proposed API/data contracts, security and test plan |
| 05 Evaluation / award | AS_IS state/actor matrix, gaps D01/D04/D05, TO_BE |
| 06 Future official integration | Reference review, disabled official boundary, D09 and Phase 7 |
| 07 Architecture / data | SYSTEM_DESIGN, physical/proposed ERDs, API_CONTRACTS |
| 08 Trade-offs / decisions | GAP_ANALYSIS, DECISIONS, architecture/dependency rationale |
| 09 Implementation / verification | WORKFLOW_VERIFICATION, IMPLEMENTATION_PLAN, TEST_PLAN |
| 10 Execution contract | Preserved working tree, evidence classes, no implementation, approval gate |
| 11 Complete architecture | Full upstream/downstream AS_IS, current/target system design and data model |
| 12 Scope / reference options | Official/open-source review, Option C, TO_BE public/contractor/staff UX |
| 13 Acceptance / security | Security model, executed probes, planned end-to-end/negative/concurrency tests |

## Skills and tooling

Verified actual `.agents/skills/ponytail/SKILL.md`, `unslop/SKILL.md` and `ui-ux-pro-max/SKILL.md`. Ponytail informed minimal changes/dependencies; UI UX Pro Max and Unslop informed selective design/accessibility review, not an unapproved redesign. Unslop is by Damir Sokolovsky (@heydamir), CC BY 4.0. Playwright is installed at version 1.62.1 and was used for public reference capture and local verification; no separate Playwright SKILL.md was listed. No unrelated skill or external runtime dependency was installed.

## Approval requested

All 94 pre-existing working-tree file hashes match and none are missing; the source DOCX and new report/evidence are additions. Original schema/grants and business-table counts match the initial read-only snapshot; LoginAudit changed by one during the observation window, with attribution unverified. Temporary test databases were removed. See [preservation-check.json](../../artifacts/tender-discovery/preservation-check.json).

Review this report, the security-first phase order and open decisions. Approve or amend the design and identify which decision-bound capabilities may proceed. Until that approval, application code, migrations, permissions and workflow behavior remain unchanged. Design approval does not itself authorize official integration, historical repair, destructive migration, deployment or push.
