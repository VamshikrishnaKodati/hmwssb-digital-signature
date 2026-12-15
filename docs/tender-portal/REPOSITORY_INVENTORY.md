# Repository discovery inventory

A structural scan read 394 first-party text files (65,369 lines at the initial inventory), including application code, all migrations, seeds, tests, documentation and developer tools. This is repository-wide coverage, not a claim that every stylesheet line or binary asset received a manual security review. Deep review focused on business and security execution paths, cross-checked with runtime tests. Dependencies, generated builds, .git, installed skill data, uploaded binary evidence and environment secret values were excluded from business-source review. Existing assets were preserved.

| File | Lines | Exported handlers / referenced DB tables |
|---|---|---|
| `client/src/components/ReportPermissionGate.jsx` | 10 |  |
| `client/src/components/reports/AnalyticsChart.jsx` | 42 |  |
| `client/src/styles/reports-analytics.css` | 176 |  |
| `docs/ANALYTICS_API.md` | 54 |  |
| `docs/ANALYTICS_IMPLEMENTATION_CHECKLIST.md` | 15 |  |
| `docs/ANALYTICS_METRIC_DEFINITIONS.md` | 54 |  |
| `docs/ANALYTICS_PRODUCTION_READINESS.md` | 41 |  |
| `docs/ANALYTICS_RECONCILIATION.md` | 33 |  |
| `docs/ANALYTICS_SECURITY_MATRIX.md` | 39 |  |
| `docs/ANALYTICS_VISUAL_AUDIT.md` | 46 |  |
| `server/controllers/analyticsController.js` | 195 | summary, records, options, recordsFor |
| `server/middleware/reportAccess.js` | 39 | Permission, Role, RolePermission, Users |
| `server/tests/analytics-metrics.test.js` | 51 |  |
| `server/tests/browser-fixtures.cjs` | 63 |  |
| `server/tests/isolated-mailer.cjs` | 4 |  |
| `server/tests/reconcile-analytics.cjs` | 45 | Abstract, EstimateHeader, Permission, Role, RolePermission, Users |
| `server/tests/reports-security.test.js` | 317 | Abstract, Agency, Billing, BillingPayments, Circles, EstimateDetails, EstimateHeader, FinanceWorkflow, ManagerCircleAssignment, Permission, Role, RolePermission, Tender, Users, WorkProgress, Workflow |
| `server/tests/run-isolated-regression.cjs` | 116 |  |
| `server/utils/analyticsMetrics.js` | 86 |  |
| `server/utils/reportFilters.js` | 23 | Workflow |
| `tests/e2e/13-reports-access.spec.js` | 106 |  |
| `.dockerignore` | 23 |  |
| `.env.example` | 48 |  |
| `.github/workflows/ci.yml` | 120 |  |
| `.gitignore` | 57 |  |
| `AGENTS.md` | 30 |  |
| `CLAUDE.md` | 30 |  |
| `IMPLEMENTATION_PLAN.md` | 824 |  |
| `README.md` | 166 |  |
| `TODO.md` | 38 |  |
| `client/.dockerignore` | 30 |  |
| `client/.gitignore` | 24 |  |
| `client/.oxlintrc.json` | 9 |  |
| `client/Dockerfile` | 33 |  |
| `client/README.md` | 16 |  |
| `client/index.html` | 24 |  |
| `client/nginx.conf` | 26 |  |
| `client/package.json` | 30 |  |
| `client/postcss.config.js` | 6 |  |
| `client/src/App.jsx` | 136 |  |
| `client/src/assets/logo/hmwssb-logo.svg` | 3 |  |
| `client/src/components/ActionFan.jsx` | 109 |  |
| `client/src/components/Breadcrumb.jsx` | 34 |  |
| `client/src/components/EstimateRowActions.jsx` | 19 |  |
| `client/src/components/Layout.jsx` | 284 |  |
| `client/src/components/Logo.jsx` | 53 |  |
| `client/src/components/NavigationDrawer.jsx` | 417 |  |
| `client/src/components/NumericInput.jsx` | 32 |  |
| `client/src/components/billing/BillFinancialSummary.jsx` | 35 |  |
| `client/src/components/billing/BillQuantityReconciliation.jsx` | 64 |  |
| `client/src/components/billing/BillingResponsibilityHero.jsx` | 75 |  |
| `client/src/components/billing/BillingWorkflowPipeline.jsx` | 74 |  |
| `client/src/components/billing/OtpModal.jsx` | 180 |  |
| `client/src/components/billing/SlaProgress.jsx` | 52 |  |
| `client/src/components/dashboard/AttentionRequired.jsx` | 41 |  |
| `client/src/components/dashboard/BillingQueueSection.jsx` | 116 |  |
| `client/src/components/dashboard/EmptyState.jsx` | 11 |  |
| `client/src/components/dashboard/EstimatePipeline.jsx` | 36 |  |
| `client/src/components/dashboard/GenericDashboard.jsx` | 25 |  |
| `client/src/components/dashboard/ManagerApprovalPipeline.jsx` | 45 |  |
| `client/src/components/dashboard/MetricCard.jsx` | 28 |  |
| `client/src/components/dashboard/QueueTable.jsx` | 49 |  |
| `client/src/components/dashboard/QuickActions.jsx` | 27 |  |
| `client/src/components/dashboard/SectionHeader.jsx` | 11 |  |
| `client/src/components/dashboard/utils.js` | 38 |  |
| `client/src/components/estimate/ActionPanel.jsx` | 62 |  |
| `client/src/components/estimate/EstimateDocuments.jsx` | 102 |  |
| `client/src/components/estimate/EstimateItemDialog.jsx` | 320 |  |
| `client/src/components/estimate/ItemRow.jsx` | 312 |  |
| `client/src/components/estimate/ItemSearchDropdown.jsx` | 56 |  |
| `client/src/components/estimate/WorkProgressPhotos.jsx` | 206 |  |
| `client/src/components/login/DemoAccounts.jsx` | 130 |  |
| `client/src/components/login/InputField.jsx` | 40 |  |
| `client/src/components/login/LoadingButton.jsx` | 16 |  |
| `client/src/components/login/PasswordField.jsx` | 50 |  |
| `client/src/components/login/ValidationMessage.jsx` | 11 |  |
| `client/src/components/print/CivilEstimatePrint.jsx` | 86 |  |
| `client/src/components/print/EstimateDraftPrint.jsx` | 180 |  |
| `client/src/components/print/GeneralAbstractPrint.jsx` | 112 |  |
| `client/src/components/print/LOADocument.jsx` | 96 |  |
| `client/src/components/print/MaterialEstimatePrint.jsx` | 86 |  |
| `client/src/components/shared/LogoutConfirmationDialog.jsx` | 95 |  |
| `client/src/components/shared/OtpInput.jsx` | 68 |  |
| `client/src/components/shared/StatusBadge.jsx` | 70 |  |
| `client/src/components/shared/WorkStagePipeline.jsx` | 151 |  |
| `client/src/components/shared/WorkflowProgress.jsx` | 234 |  |
| `client/src/components/shared/WorkflowStepper.jsx` | 158 |  |
| `client/src/components/tender/TenderDocumentChecklist.jsx` | 86 |  |
| `client/src/components/ui/data-table.jsx` | 157 |  |
| `client/src/components/ui/table.jsx` | 63 |  |
| `client/src/config/navConfig.js` | 71 |  |
| `client/src/contexts/AuthContext.jsx` | 46 |  |
| `client/src/hooks/useNavigation.js` | 88 |  |
| `client/src/index.css` | 1851 |  |
| `client/src/main.jsx` | 19 |  |
| `client/src/pages/AbstractWorkspace.jsx` | 247 |  |
| `client/src/pages/AdminItems.jsx` | 217 |  |
| `client/src/pages/AgencyList.jsx` | 127 |  |
| `client/src/pages/AuditLogs.jsx` | 81 |  |
| `client/src/pages/BillDetail.jsx` | 425 |  |
| `client/src/pages/BillingList.jsx` | 281 |  |
| `client/src/pages/Dashboard.jsx` | 50 |  |
| `client/src/pages/DeletedEstimates.jsx` | 391 |  |
| `client/src/pages/EstimateDetail.jsx` | 2149 |  |
| `client/src/pages/EstimateForm.jsx` | 1393 |  |
| `client/src/pages/EstimateList.jsx` | 766 |  |
| `client/src/pages/EstimatePreview.jsx` | 185 |  |
| `client/src/pages/EstimatePrint.jsx` | 65 |  |
| `client/src/pages/FinanceList.jsx` | 302 |  |
| `client/src/pages/LoaDetail.jsx` | 109 |  |
| `client/src/pages/LoaPrint.jsx` | 50 |  |
| `client/src/pages/Login.jsx` | 178 |  |
| `client/src/pages/MeasurementList.jsx` | 310 |  |
| `client/src/pages/Notifications.jsx` | 93 |  |
| `client/src/pages/PendingApprovals.jsx` | 98 |  |
| `client/src/pages/ProgressList.jsx` | 134 |  |
| `client/src/pages/Reports.jsx` | 225 |  |
| `client/src/pages/RolePermissions.jsx` | 226 |  |
| `client/src/pages/TenderDetail.jsx` | 729 |  |
| `client/src/pages/TenderForm.jsx` | 378 |  |
| `client/src/pages/TenderList.jsx` | 136 |  |
| `client/src/pages/TenderPreview.jsx` | 176 |  |
| `client/src/pages/UserDetail.jsx` | 372 |  |
| `client/src/pages/UserManagement.jsx` | 376 |  |
| `client/src/pages/dashboards/AdminDashboard.jsx` | 62 |  |
| `client/src/pages/dashboards/BillingDashboard.jsx` | 73 |  |
| `client/src/pages/dashboards/CGMDashboard.jsx` | 52 |  |
| `client/src/pages/dashboards/DGMDashboard.jsx` | 64 |  |
| `client/src/pages/dashboards/DOPDashboard.jsx` | 52 |  |
| `client/src/pages/dashboards/DirectorDashboard.jsx` | 166 |  |
| `client/src/pages/dashboards/EDDashboard.jsx` | 52 |  |
| `client/src/pages/dashboards/FinanceClerkDashboard.jsx` | 74 |  |
| `client/src/pages/dashboards/FinanceHeadDashboard.jsx` | 81 |  |
| `client/src/pages/dashboards/FinanceManagerDashboard.jsx` | 74 |  |
| `client/src/pages/dashboards/GMDashboard.jsx` | 63 |  |
| `client/src/pages/dashboards/MDDashboard.jsx` | 52 |  |
| `client/src/pages/dashboards/ManagerDashboard.jsx` | 71 |  |
| `client/src/pages/dashboards/RoleDashboardRouter.jsx` | 57 |  |
| `client/src/pages/dashboards/SiteEngineerDashboard.jsx` | 83 |  |
| `client/src/pages/dashboards/SoRAdminDashboard.jsx` | 55 |  |
| `client/src/pages/dashboards/TenderOfficerDashboard.jsx` | 130 |  |
| `client/src/pages/dashboards/pipelineConfig.js` | 92 |  |
| `client/src/styles/enterprise.css` | 216 |  |
| `client/src/styles/estimate-form.css` | 85 |  |
| `client/src/styles/login-option-a.css` | 62 |  |
| `client/src/styles/manager-dashboard.css` | 121 |  |
| `client/src/styles/pilot.css` | 209 |  |
| `client/src/styles/print.css` | 403 |  |
| `client/src/utils/api.js` | 39 |  |
| `client/src/utils/billStatus.jsx` | 92 |  |
| `client/src/utils/breadcrumbs.js` | 54 |  |
| `client/src/utils/download.js` | 22 |  |
| `client/src/utils/estimateUtils.js` | 36 |  |
| `client/src/utils/locationUtils.js` | 164 |  |
| `client/src/utils/permissions.js` | 46 |  |
| `client/src/utils/useCurrentUser.js` | 34 |  |
| `client/src/utils/workflowMapping.js` | 479 |  |
| `client/tailwind.config.js` | 26 |  |
| `client/vite.config.js` | 15 |  |
| `db/migrate.mjs` | 71 |  |
| `db/migrations/001_schema.sql` | 196 | Abstract, Agency, Billing, Circles, Divisions, EstimateDetails, EstimateHeader, ItemMaster, ItemMasterRateHistory, Notification, Regions, Sections, Tender, Users, Wards, WorkProgress, Workflow, Zones |
| `db/migrations/002_workflow_complete.sql` | 36 | EstimateHeader, Versions, Workflow |
| `db/migrations/003_role_workflow.sql` | 75 | AgencyEvaluation, BillingPayments, EstimateHeader, TenderDocuments, Users, WorkProgressPhotos, Workflow |
| `db/migrations/003a_migrate_statuses.sql` | 11 | EstimateHeader |
| `db/migrations/004_item_master_enhancement.sql` | 104 | ItemMaster, Units |
| `db/migrations/005_remove_sections.sql` | 5 | EstimateHeader |
| `db/migrations/006_workflow_sign_audit.sql` | 19 | EstimateHeader, Workflow |
| `db/migrations/007_estimate_id_sequence.sql` | 43 | EstimateHeader, EstimateSequence, Wards |
| `db/migrations/008_work_category_dropdown.sql` | 20 | EstimateHeader |
| `db/migrations/009_abstract_gst_subtotal.sql` | 21 | Abstract, EstimateHeader |
| `db/migrations/010_edit_version_history.sql` | 9 | Versions |
| `db/migrations/011_edit_guard_trigger.sql` | 23 |  |
| `db/migrations/012_estimate_audit_tracking.sql` | 16 | AuditLog, EstimateHeader |
| `db/migrations/013_abstract_gst_on_estimate.sql` | 16 | Abstract, EstimateHeader |
| `db/migrations/014_drop_material_required.sql` | 4 | EstimateHeader |
| `db/migrations/015_ls_provisions.sql` | 14 | EstimateLSProvision |
| `db/migrations/016_additional_items.sql` | 21 | Abstract, EstimateAdditionalItem |
| `db/migrations/017_phase2_workflow.sql` | 40 | Agency, Billing, EstimateHeader, SignatureOTP, WorkProgress |
| `db/migrations/018_start_work_tracking.sql` | 3 | EstimateHeader |
| `db/migrations/019_bids_evaluation.sql` | 52 | Bid, Contractor, Tender |
| `db/migrations/020_tender_single_per_estimate.sql` | 23 | Agency, AgencyEvaluation, Bid, Tender, TenderDocuments |
| `db/migrations/021_measurement_book.sql` | 26 | MeasurementBook |
| `db/migrations/022_completed_by.sql` | 2 | EstimateHeader |
| `db/migrations/023_deleted_estimates.sql` | 28 | DeletedEstimates |
| `db/migrations/024_stage1_new_designations.sql` | 9 | Users |
| `db/migrations/025_users_isactive.sql` | 6 | Users |
| `db/migrations/026_approval_chain_cgm_to_md.sql` | 39 | EstimateHeader, Workflow |
| `db/migrations/027_finance_workflow.sql` | 56 | FinanceWorkflow, Users, Workflow |
| `db/migrations/028_rbac_sla_escalation.sql` | 215 | EscalationLog, EscalationRule, EstimateHeader, FinanceWorkflow, LoginAudit, PasswordChangeAudit, Permission, Role, RolePermission, SlaDefinition |
| `db/migrations/029_fix_edit_guard_sla.sql` | 19 |  |
| `db/migrations/030_post_approval_workflow.sql` | 159 | AdministrativeSanction, EstimateHeader, FCN, Permission, Role, RolePermission, SlaDefinition, Users, Workflow |
| `db/migrations/030b_rbac_fix.sql` | 29 | Role, RolePermission |
| `db/migrations/031_procurement_responsibility.sql` | 95 | EstimateHeader, Permission, Role, RolePermission, SlaDefinition, Workflow |
| `db/migrations/032_billing_workflow.sql` | 99 | BillDocuments, BillItems, BillWorkflow, Billing, Permission, Role, RolePermission, SlaDefinition |
| `db/migrations/033_tech_sanction_authority_routing.sql` | 134 | EscalationRule, EstimateHeader, Permission, Role, RolePermission, SlaDefinition, TechnicalSanction, Workflow |
| `db/migrations/034_fcn_director_responsibility.sql` | 19 | Role, RolePermission |
| `db/migrations/035_tender_foundation.sql` | 19 | Tender |
| `db/migrations/036_tender_draft_management.sql` | 61 | Tender, TenderConfig, TenderDocuments, TenderVersion |
| `db/migrations/037_t3_bid_submission_opening.sql` | 94 | Bid, BidDocument, BidOpening, EscalationRule, Permission, Role, RolePermission, SlaDefinition, Tender |
| `db/migrations/038_remove_procurement_officer.sql` | 50 | EscalationRule, Role, RolePermission, Users |
| `db/migrations/039_reassign_orphaned_tender_owners.sql` | 75 | EstimateHeader, Users |
| `db/migrations/040_tender_type_modeling_config.sql` | 43 | TenderConfig |
| `db/migrations/041_tender_pipeline_hardening.sql` | 83 | Bid, Role, RolePermission, Tender, TenderEvaluation |
| `db/migrations/042_director_tender_view.sql` | 20 | Role, RolePermission |
| `db/migrations/043_evaluation_authority_checklist.sql` | 10 | Bid, Tender |
| `db/migrations/044_location_scope.sql` | 74 | AssignmentAudit, CGMCorporationAssignment, DGMDivisionAssignment, GMZoneAssignment, ManagerCircleAssignment, Users |
| `db/migrations/045_role_permission_management.sql` | 54 | Permission, PermissionChangeAudit, Role, RolePermission |
| `db/migrations/046_dgm_forward_permission.sql` | 12 | Role, RolePermission |
| `db/migrations/047_dgm_edit_permission.sql` | 11 | Role, RolePermission |
| `db/migrations/048_chain_authoring_permissions.sql` | 11 | Role, RolePermission |
| `db/migrations/049_as_ts_sanction_numbers.sql` | 57 | AdministrativeSanction, SanctionSequence, TechnicalSanction |
| `db/migrations/050_work_progress_photos.sql` | 24 | WorkProgressImages |
| `db/migrations/051_dop_corporation_assignment.sql` | 32 | DOPCorporationAssignment, Users |
| `db/migrations/052_work_execution_hardening.sql` | 43 | MeasurementBook, SlaDefinition, WorkProgress |
| `db/migrations/053_letter_of_award.sql` | 40 | LetterOfAward |
| `db/migrations/054_agency_work_order_no.sql` | 19 | Agency |
| `db/seeds/seed.js` | 179 | ItemMaster, ItemMasterRateHistory, Users |
| `docker-compose.yml` | 66 |  |
| `docker-start.sh` | 27 |  |
| `docker-stop.sh` | 5 |  |
| `docs/COMPREHENSIVE_PROJECT_DOCUMENTATION.md` | 2075 |  |
| `docs/DEVELOPER_HANDOFF_PLAN.md` | 112 |  |
| `docs/EXECUTIVE_SUMMARY.md` | 25 |  |
| `docs/HMWSSB_FINAL_PRODUCTION_READINESS_REVIEW.md` | 458 |  |
| `docs/HMWSSB_FINAL_REPORT.md` | 127 |  |
| `docs/HMWSSB_FINAL_WORKFLOW_IMPLEMENTATION_REVIEW.md` | 1366 |  |
| `docs/MASTER_IMPLEMENTATION_BLUEPRINT.md` | 155 |  |
| `docs/MASTER_IMPLEMENTATION_PLAN.md` | 113 |  |
| `docs/PHASE2_DATA_FLOW_AUDIT.md` | 124 |  |
| `docs/PHASE2_GAP_MATRIX.md` | 70 |  |
| `docs/PROCUREMENT_WORKFLOW_GAP_ANALYSIS.md` | 474 |  |
| `docs/PRODUCTION_REVIEW_REPORT.md` | 330 |  |
| `docs/PROJECT_PROGRESS_DOCUMENT.md` | 92 |  |
| `docs/Reservoir_Work_E2E_Test_Report.md` | 152 |  |
| `docs/T3_ACCEPTANCE_REPORT.md` | 156 |  |
| `docs/T4_TENDER_PIPELINE_ACCEPTANCE_REPORT.md` | 155 |  |
| `docs/TECHNICAL_DESIGN_DOCUMENT.md` | 2495 |  |
| `e2e/README.md` | 98 |  |
| `e2e/helpers.js` | 226 |  |
| `e2e/package.json` | 16 |  |
| `e2e/ref-server.js` | 69 |  |
| `e2e/references.js` | 54 |  |
| `e2e/report.js` | 104 |  |
| `e2e/runner.js` | 301 |  |
| `e2e/self-test.js` | 50 |  |
| `e2e/steps.js` | 712 |  |
| `figma-plugin/README.md` | 26 |  |
| `figma-plugin/code.js` | 245 |  |
| `figma-plugin/manifest.json` | 11 |  |
| `figma-plugin/test.js` | 48 |  |
| `figma-plugin/ui.html` | 115 |  |
| `package.json` | 22 |  |
| `playwright.config.js` | 19 |  |
| `server/.dockerignore` | 12 |  |
| `server/.env.example` | 36 |  |
| `server/.gitignore` | 40 |  |
| `server/Dockerfile` | 33 |  |
| `server/README.md` | 19 |  |
| `server/_inspect_tmp.js` | 14 | Billing, Users |
| `server/app.js` | 100 |  |
| `server/config/db.js` | 15 |  |
| `server/controllers/agencyController.js` | 106 | listAgencies, createAgency, updateAgency, deleteAgency |
| `server/controllers/auditController.js` | 16 | listAuditLogs |
| `server/controllers/authController.js` | 165 | login, logout, getDemoAccounts, getProfile, changePassword |
| `server/controllers/bidController.js` | 739 | listContractors, createContractor, updateContractor, listBids, submitBid, evaluateTechnical, evaluateFinancial, identifyL1, awardTender, issueWorkOrder, recordAgreement, getBidOpening, startBidOpening, openBid, completeBidOpening |
| `server/controllers/billingController.js` | 765 | listBillings, getBilling, previewItems, createBilling, prepareBilling, updateBilling, deleteBilling, addBillDocument, deleteBillDocument, requestSubmitOtp, submitBilling, requestCheckOtp, checkBilling, returnBilling |
| `server/controllers/dashboardController.js` | 1084 | getStats |
| `server/controllers/deletedEstimateController.js` | 624 | requestDeleteOtp, verifyDelete, listDeletedEstimates, getDeletedEstimate, requestRestoreOtp, verifyRestore |
| `server/controllers/estimateController.js` | 874 | createEstimate, updateEstimate, getEstimate, listEstimates, getMyEstimates, recalculateItem, getVersions, getFormulaFields, calcQtyByFormula, upsertAbstract, getFullEstimate, createVersion |
| `server/controllers/estimateDocumentController.js` | 172 | upload, assign, list, file, remove |
| `server/controllers/exportController.js` | 125 | searchEstimates, exportCompletePDF, exportCompleteWorkbook |
| `server/controllers/financeController.js` | 381 | listFinance, getFinanceQueue, listAwaitingInward, createInward, verifyFinance, recommendFinance, approveFinance, issueCheque |
| `server/controllers/itemController.js` | 210 | listItems, getItem, createItem, updateItem, getRateHistory, listCategories, listUnits |
| `server/controllers/loaController.js` | 168 | getLoaByTender, generateLoa, markPrinted |
| `server/controllers/lookupController.js` | 85 | getRegions, getZones, getDivisions, getCircles, getWards, searchWards, getUsersByDesignation |
| `server/controllers/measurementController.js` | 202 | listMeasurements, createMeasurement, verifyMeasurement, updateMeasurement, deleteMeasurement |
| `server/controllers/notificationController.js` | 55 | getNotifications, markAsRead, markAllAsRead, getUnreadCount |
| `server/controllers/progressController.js` | 124 | listProgress, createProgress, updateProgress, deleteProgress |
| `server/controllers/progressPhotoController.js` | 176 | upload, list, file, remove |
| `server/controllers/reportController.js` | 35 | estimateRegister, pendingEstimates, approvedEstimates, tenderReport, agencyReport, workProgressReport, billingReport, estimateMovementReport |
| `server/controllers/rolePermissionController.js` | 117 | Permission, PermissionChangeAudit, Role, RolePermission, Users |
| `server/controllers/tenderController.js` | 581 | listTenders, getTender, publishTender, closeTender, getReadyList, getConfig, createTender, updateTender, getTenderPreview, getTenderDocuments, addTenderDocument, deleteTenderDocument, getTenderVersions, deleteTender, getBOQ, generateNIT, DRAFT_FIELD_COLS |
| `server/controllers/userController.js` | 334 | listUsers, getUser, createUser, updateUser, setUserStatus, assignScope, updateScope, removeScope, getScopeAudit, getAssignments, getMyScope |
| `server/controllers/workflowController.js` | 2718 | requestSubmitOtp, submitEstimate, revertEstimate, approveEstimate, requestDgmApproveOtp, verifyDgmApprove, requestSignatureOtp, signAndAuditEstimate, requestCgmSubmitOtp, verifyCgmSubmit, requestDopApproveOtp, verifyDopApprove, requestEdApproveOtp, verifyEdApprove, requestMdFinalOtp, verifyMdFinal, publishTender, selectAgency, startWork, completeWork, submitBill, archiveComplete, getWorkflow, getPendingApprovals, generateFCN, generateAdminSanction, assignTsAuthority, approveTs, returnTs, reviewForwardGm, reviewForwardDgm, closeTender, technicalEval, financialEval, identifyL1, createAward, issueWorkOrder, recordAgreement, returnToFCN, returnToDirector, returnToGM, returnToDGM, sendNotification, formatIstTime |
| `server/jobs/sla-checker.js` | 30 |  |
| `server/middleware/auth.js` | 31 |  |
| `server/middleware/rbac.js` | 219 | Permission, Role, RolePermission, Users |
| `server/package.json` | 30 |  |
| `server/routes/agency.js` | 11 |  |
| `server/routes/audit.js` | 9 |  |
| `server/routes/auth.js` | 12 |  |
| `server/routes/bids.js` | 23 |  |
| `server/routes/billing.js` | 21 |  |
| `server/routes/dashboard.js` | 8 |  |
| `server/routes/deletedEstimates.js` | 11 |  |
| `server/routes/estimateDocuments.js` | 13 |  |
| `server/routes/estimates.js` | 15 |  |
| `server/routes/exports.js` | 13 |  |
| `server/routes/finance.js` | 15 |  |
| `server/routes/items.js` | 14 |  |
| `server/routes/loa.js` | 15 |  |
| `server/routes/lookups.js` | 14 |  |
| `server/routes/measurement.js` | 12 |  |
| `server/routes/notifications.js` | 11 |  |
| `server/routes/progress.js` | 11 |  |
| `server/routes/progressPhotos.js` | 11 |  |
| `server/routes/reports.js` | 22 |  |
| `server/routes/roles.js` | 14 |  |
| `server/routes/tender.js` | 32 |  |
| `server/routes/users.js` | 18 |  |
| `server/routes/workflow.js` | 52 |  |
| `server/sclean.js` | 21 | EstimateHeader |
| `server/scounts.js` | 19 | EstimateHeader |
| `server/seeds/seed-locations.js` | 408 | Circles, Divisions, EstimateHeader, Regions, Users, Wards, Zones |
| `server/seeds/seed-scope.js` | 290 | AssignmentAudit, CGMCorporationAssignment, Circles, DGMDivisionAssignment, Divisions, GMZoneAssignment, ManagerCircleAssignment, Regions, Users, Wards, Zones |
| `server/seeds/seed-sla.js` | 83 | EscalationRule, SlaDefinition |
| `server/seeds/seed-sor-items-v4.js` | 425 | ItemMaster, ItemMasterRateHistory |
| `server/server.js` | 18 |  |
| `server/services/locationScope.js` | 617 | AssignmentAudit, CGMCorporationAssignment, Circles, DGMDivisionAssignment, Divisions, GMZoneAssignment, ManagerCircleAssignment, Regions, Users, Wards, Zones |
| `server/sfks.js` | 17 |  |
| `server/sinspect.js` | 13 |  |
| `server/slist.js` | 7 | EstimateHeader |
| `server/tests/agreement-reconcile.test.js` | 413 | Agency, AuditLog, EstimateHeader, Notification, Tender, Users, Workflow |
| `server/tests/billingdashboard.test.js` | 313 | Users |
| `server/tests/cleanup.js` | 77 | Abstract, AdministrativeSanction, Agency, AgencyEvaluation, AuditLog, Bid, Billing, BillingPayments, Contractor, EstimateAdditionalItem, EstimateDetails, EstimateDocuments, EstimateHeader, EstimateLSProvision, FCN, FinanceWorkflow, LetterOfAward, MeasurementBook, Notification, SignatureOTP, TechnicalSanction, Tender, TenderDocuments, TenderEvaluation, Users, Versions, WorkProgress, WorkProgressImages, WorkProgressPhotos, Workflow |
| `server/tests/dashboard.test.js` | 283 | EstimateHeader |
| `server/tests/dgm-forward.test.js` | 209 | AuditLog, EstimateHeader, Notification, Users, Workflow |
| `server/tests/estimate-edit-permission.test.js` | 212 | Circles, Divisions, ManagerCircleAssignment, Users, Wards, Zones |
| `server/tests/estimateDocuments.test.js` | 177 |  |
| `server/tests/evalauthority.test.js` | 243 | Bid, Tender, Users |
| `server/tests/golden.test.js` | 896 |  |
| `server/tests/helpers.js` | 10 |  |
| `server/tests/loa.test.js` | 257 | AuditLog, LetterOfAward |
| `server/tests/locationscope.test.js` | 177 | EstimateHeader |
| `server/tests/mdfinal.test.js` | 238 | Abstract, AuditLog, EstimateDetails, EstimateHeader, Notification, SignatureOTP, Tender, Users, Versions, Workflow |
| `server/tests/measurement.test.js` | 293 |  |
| `server/tests/new-endpoints.test.js` | 101 |  |
| `server/tests/notification.test.js` | 274 |  |
| `server/tests/otp-delivery.test.js` | 248 | EstimateHeader, Users, Workflow |
| `server/tests/pdfparity.test.js` | 89 |  |
| `server/tests/permissions.test.js` | 132 |  |
| `server/tests/phase3c.test.js` | 333 |  |
| `server/tests/phase4.test.js` | 748 | Agency, AuditLog, Billing, EscalationRule, EstimateHeader, FinanceWorkflow, LoginAudit, Notification, PasswordChangeAudit, Permission, Role, RolePermission, SignatureOTP, SlaDefinition, Tender, Users, Workflow |
| `server/tests/pipeline.test.js` | 344 | EstimateHeader, Users |
| `server/tests/procurement.test.js` | 572 |  |
| `server/tests/progress-photos.test.js` | 187 |  |
| `server/tests/regression.test.js` | 618 | Agency, SignatureOTP, Tender, Workflow |
| `server/tests/regression500.test.js` | 108 |  |
| `server/tests/runtime-audit.cjs` | 292 |  |
| `server/tests/sanction-number.test.js` | 186 |  |
| `server/tests/t3.test.js` | 355 | AuditLog, BidDocument, Notification, Tender, Users |
| `server/tests/tenderdraft.test.js` | 323 |  |
| `server/tests/tenderpipeline.test.js` | 351 | Agency, AuditLog, Bid, Notification, Tender, TenderEvaluation, Users |
| `server/tests/ts.test.js` | 289 | Permission, Role, RolePermission, Users |
| `server/tests/workexecution.test.js` | 238 | Agency, AuditLog, EstimateHeader, MeasurementBook, Users, WorkProgress, Workflow |
| `server/tests/workflow-transitions.test.js` | 373 | EstimateHeader, Users |
| `server/utils/calc.js` | 58 |  |
| `server/utils/completePdfExporter.js` | 431 |  |
| `server/utils/devOtpLog.js` | 35 |  |
| `server/utils/emailTemplate.js` | 380 |  |
| `server/utils/estimateScope.js` | 156 | EstimateHeader, Users, Workflow |
| `server/utils/fcnNo.js` | 17 |  |
| `server/utils/format.js` | 28 |  |
| `server/utils/locations.js` | 28 | Circles, Divisions, Regions, Wards, Zones |
| `server/utils/mailer.js` | 105 | Users |
| `server/utils/nitPdfExporter.js` | 108 |  |
| `server/utils/numberToWords.js` | 63 |  |
| `server/utils/otp.js` | 11 |  |
| `server/utils/otpDelivery.js` | 36 | SignatureOTP |
| `server/utils/sanctionNo.js` | 78 | SanctionSequence |
| `server/utils/security.js` | 102 | LoginAudit, PasswordChangeAudit |
| `server/utils/sla.js` | 281 | AuditLog, EscalationLog, EscalationRule, Notification, SlaDefinition, Users |
| `server/utils/tenderNo.js` | 51 | Tender |
| `server/utils/tenderReady.js` | 78 | Abstract, AdministrativeSanction, EstimateHeader, FCN, TechnicalSanction, Tender, Users |
| `server/utils/tenderState.js` | 145 | PUBLISHED, BID_OPEN, BIDS_CLOSED, OPENING, TECH_EVAL_PENDING, TECH_EVAL, FIN_EVAL_PENDING, FIN_EVAL, L1_IDENTIFIED, WORK_AWARDED, WORK_ORDER_ISSUED, AGREEMENT_EXECUTED, effectiveStatus, effectiveStatusForDisplay, persistExpiry, notifyOpeningAuthority, isEvalAuthority, capabilities |
| `server/utils/tsNo.js` | 26 | TechnicalSanction |
| `server/utils/workbookExporter.js` | 702 |  |
| `setup.ps1` | 45 |  |
| `setup.sh` | 40 |  |
| `start.ps1` | 32 |  |
| `start.sh` | 35 |  |
| `tests/e2e/01-login.spec.js` | 82 |  |
| `tests/e2e/02-tender-draft.spec.js` | 415 |  |
| `tests/e2e/03-tender-bid.spec.js` | 355 |  |
| `tests/e2e/04-golden-lifecycle.spec.js` | 597 |  |
| `tests/e2e/05-error-states.spec.js` | 35 |  |
| `tests/e2e/06-dashboard-integrity.spec.js` | 76 |  |
| `tests/e2e/07-workflow-progress.spec.js` | 96 |  |
| `tests/e2e/08-officer-data-flow.spec.js` | 103 |  |
| `tests/e2e/09-director-agency-selection.spec.js` | 31 |  |
| `tests/e2e/10-award-pipeline.spec.js` | 109 |  |
| `tests/e2e/11-eval-award-negatives.spec.js` | 149 |  |
| `tests/e2e/12-p1-critical-journeys.spec.js` | 141 |  |
| `tests/e2e/helpers.js` | 129 |  |

Machine-readable inventories: [files](../../artifacts/tender-discovery/repository-inventory.json), [migrations](../../artifacts/tender-discovery/migration-inventory.json), [documentation claims](../../artifacts/tender-discovery/documentation-inventory.json).

Legacy documentation is versioned evidence, not current truth. Notable contradictions: README retains ProcurementOfficer/short chain; old procurement gap analysis says TS and L1 are missing though current schema/controllers implement them; PRODUCTION_REVIEW_REPORT references Mongoose despite PostgreSQL code; old production-ready statements predate the reproduced confidentiality/transaction gaps.
