# Complete existing staff route catalog

Generated from the current route registration and route files. Existing contracts only. The proposed external contracts are in [API_CONTRACTS.md](API_CONTRACTS.md). Middleware shown here must be combined with controller checks; absence of route-level permission middleware does not prove absence of all checks.

| Method | Mounted path | Route middleware / handler | Source |
|---|---|---|---|
| GET | `/api/agency` | `authenticate, agencyController.listAgencies` | `server/routes/agency.js:6` |
| POST | `/api/agency` | `authenticate, agencyController.createAgency` | `server/routes/agency.js:7` |
| PUT | `/api/agency/:id` | `authenticate, agencyController.updateAgency` | `server/routes/agency.js:8` |
| DELETE | `/api/agency/:id` | `authenticate, agencyController.deleteAgency` | `server/routes/agency.js:9` |
| GET | `/api/audit-logs` | `authenticate, requireRole('Administrator'), auditController.listAuditLogs` | `server/routes/audit.js:7` |
| POST | `/api/auth/login` | `authController.login` | `server/routes/auth.js:6` |
| POST | `/api/auth/logout` | `authController.logout` | `server/routes/auth.js:7` |
| GET | `/api/auth/profile` | `authenticate, authController.getProfile` | `server/routes/auth.js:8` |
| PUT | `/api/auth/change-password` | `authenticate, authController.changePassword` | `server/routes/auth.js:9` |
| GET | `/api/auth/demo-accounts` | `authController.getDemoAccounts` | `server/routes/auth.js:11` |
| GET | `/api/bids/contractors` | `authenticate, bidController.listContractors` | `server/routes/bids.js:7` |
| POST | `/api/bids/contractors` | `authenticate, bidController.createContractor` | `server/routes/bids.js:8` |
| PUT | `/api/bids/contractors/:id` | `authenticate, bidController.updateContractor` | `server/routes/bids.js:9` |
| GET | `/api/bids/tender/:id` | `authenticate, bidController.listBids` | `server/routes/bids.js:11` |
| POST | `/api/bids/tender/:id` | `authenticate, bidController.submitBid` | `server/routes/bids.js:12` |
| POST | `/api/bids/tender/:id/evaluate/technical` | `authenticate, requireAnyPermission('tender.techEval', 'tender.evaluate'), bidController.evaluateTechnical` | `server/routes/bids.js:13` |
| POST | `/api/bids/tender/:id/evaluate/financial` | `authenticate, requireAnyPermission('tender.finEval', 'tender.evaluate'), bidController.evaluateFinancial` | `server/routes/bids.js:14` |
| POST | `/api/bids/tender/:id/l1` | `authenticate, requireAnyPermission('tender.l1', 'tender.evaluate'), bidController.identifyL1` | `server/routes/bids.js:15` |
| POST | `/api/bids/tender/:id/award` | `authenticate, requirePermission('tender.award'), bidController.awardTender` | `server/routes/bids.js:16` |
| POST | `/api/bids/tender/:id/work-order` | `authenticate, requirePermission('tender.workOrder'), bidController.issueWorkOrder` | `server/routes/bids.js:17` |
| POST | `/api/bids/tender/:id/agreement` | `authenticate, requirePermission('tender.agreement'), bidController.recordAgreement` | `server/routes/bids.js:18` |
| POST | `/api/bids/:bidId/open` | `authenticate, requirePermission('bid.open'), bidController.openBid` | `server/routes/bids.js:21` |
| GET | `/api/billing` | `authenticate, billingController.listBillings` | `server/routes/billing.js:6` |
| GET | `/api/billing/preview-items` | `authenticate, billingController.previewItems` | `server/routes/billing.js:7` |
| POST | `/api/billing` | `authenticate, billingController.createBilling` | `server/routes/billing.js:8` |
| POST | `/api/billing/prepare` | `authenticate, billingController.prepareBilling` | `server/routes/billing.js:9` |
| GET | `/api/billing/:id` | `authenticate, billingController.getBilling` | `server/routes/billing.js:10` |
| PUT | `/api/billing/:id` | `authenticate, billingController.updateBilling` | `server/routes/billing.js:11` |
| DELETE | `/api/billing/:id` | `authenticate, billingController.deleteBilling` | `server/routes/billing.js:12` |
| POST | `/api/billing/:id/documents` | `authenticate, billingController.addBillDocument` | `server/routes/billing.js:13` |
| DELETE | `/api/billing/:id/documents/:docId` | `authenticate, billingController.deleteBillDocument` | `server/routes/billing.js:14` |
| POST | `/api/billing/:id/submit/request-otp` | `authenticate, billingController.requestSubmitOtp` | `server/routes/billing.js:15` |
| POST | `/api/billing/:id/submit` | `authenticate, billingController.submitBilling` | `server/routes/billing.js:16` |
| POST | `/api/billing/:id/check/request-otp` | `authenticate, billingController.requestCheckOtp` | `server/routes/billing.js:17` |
| POST | `/api/billing/:id/check` | `authenticate, billingController.checkBilling` | `server/routes/billing.js:18` |
| POST | `/api/billing/:id/return` | `authenticate, billingController.returnBilling` | `server/routes/billing.js:19` |
| GET | `/api/dashboard/stats` | `authenticate, dashboardController.getStats` | `server/routes/dashboard.js:6` |
| GET | `/api/deleted-estimates` | `authenticate, controller.listDeletedEstimates` | `server/routes/deletedEstimates.js:6` |
| GET | `/api/deleted-estimates/:id` | `authenticate, controller.getDeletedEstimate` | `server/routes/deletedEstimates.js:7` |
| POST | `/api/deleted-estimates/:id/restore/request-otp` | `authenticate, controller.requestRestoreOtp` | `server/routes/deletedEstimates.js:8` |
| POST | `/api/deleted-estimates/:id/restore` | `authenticate, controller.verifyRestore` | `server/routes/deletedEstimates.js:9` |
| GET | `/api/estimate-documents` | `authenticate, docController.list` | `server/routes/estimateDocuments.js:7` |
| POST | `/api/estimate-documents/upload` | `authenticate, requireRole('Manager'), docController.upload` | `server/routes/estimateDocuments.js:8` |
| POST | `/api/estimate-documents/assign` | `authenticate, requireRole('Manager'), docController.assign` | `server/routes/estimateDocuments.js:9` |
| GET | `/api/estimate-documents/:docId/file` | `authenticate, docController.file` | `server/routes/estimateDocuments.js:10` |
| DELETE | `/api/estimate-documents/:docId` | `authenticate, requireRole('Manager'), docController.remove` | `server/routes/estimateDocuments.js:11` |
| GET | `/api/estimates` | `authenticate, estimateController.listEstimates` | `server/routes/estimates.js:7` |
| GET | `/api/estimates/my` | `authenticate, estimateController.getMyEstimates` | `server/routes/estimates.js:8` |
| POST | `/api/estimates` | `authenticate, requirePermission('estimate.create'), estimateController.createEstimate` | `server/routes/estimates.js:9` |
| GET | `/api/estimates/:id` | `authenticate, estimateController.getEstimate` | `server/routes/estimates.js:10` |
| PUT | `/api/estimates/:id` | `authenticate, requirePermission('estimate.edit'), estimateController.updateEstimate` | `server/routes/estimates.js:11` |
| PUT | `/api/estimates/recalculate/:detailId` | `authenticate, requirePermission('estimate.edit'), estimateController.recalculateItem` | `server/routes/estimates.js:12` |
| GET | `/api/estimates/:id/versions` | `authenticate, estimateController.getVersions` | `server/routes/estimates.js:13` |
| GET | `/api/exports/estimates` | `router.use(authenticate, requireCurrentPermission('estimate.view'));; exportController.searchEstimates` | `server/routes/exports.js:8` |
| GET | `/api/exports/:id/pdf` | `router.use(authenticate, requireCurrentPermission('estimate.view'));; exportController.exportCompletePDF` | `server/routes/exports.js:10` |
| GET | `/api/exports/:id/excel` | `router.use(authenticate, requireCurrentPermission('estimate.view'));; exportController.exportCompleteWorkbook` | `server/routes/exports.js:11` |
| GET | `/api/finance` | `authenticate, financeController.listFinance` | `server/routes/finance.js:6` |
| GET | `/api/finance/queue` | `authenticate, financeController.getFinanceQueue` | `server/routes/finance.js:7` |
| GET | `/api/finance/awaiting-inward` | `authenticate, financeController.listAwaitingInward` | `server/routes/finance.js:8` |
| POST | `/api/finance/inward` | `authenticate, financeController.createInward` | `server/routes/finance.js:9` |
| POST | `/api/finance/:id/verify` | `authenticate, financeController.verifyFinance` | `server/routes/finance.js:10` |
| POST | `/api/finance/:id/recommend` | `authenticate, financeController.recommendFinance` | `server/routes/finance.js:11` |
| POST | `/api/finance/:id/approve` | `authenticate, financeController.approveFinance` | `server/routes/finance.js:12` |
| POST | `/api/finance/:id/cheque` | `authenticate, financeController.issueCheque` | `server/routes/finance.js:13` |
| GET | `/api/items` | `authenticate, itemController.listItems` | `server/routes/items.js:6` |
| GET | `/api/items/categories` | `authenticate, itemController.listCategories` | `server/routes/items.js:7` |
| GET | `/api/items/units` | `authenticate, itemController.listUnits` | `server/routes/items.js:8` |
| GET | `/api/items/:id` | `authenticate, itemController.getItem` | `server/routes/items.js:9` |
| POST | `/api/items` | `authenticate, requireRole('SoRAdmin'), itemController.createItem` | `server/routes/items.js:10` |
| PUT | `/api/items/:id` | `authenticate, requireRole('SoRAdmin'), itemController.updateItem` | `server/routes/items.js:11` |
| GET | `/api/items/:id/rate-history` | `authenticate, itemController.getRateHistory` | `server/routes/items.js:12` |
| GET | `/api/loa/tender/:id` | `authenticate, requirePermission('tender.view'), loaController.getLoaByTender` | `server/routes/loa.js:8` |
| POST | `/api/loa/tender/:id/print` | `authenticate, requirePermission('tender.view'), loaController.markPrinted` | `server/routes/loa.js:9` |
| POST | `/api/loa/tender/:id/generate` | `authenticate, requirePermission('tender.workOrder'), loaController.generateLoa` | `server/routes/loa.js:13` |
| GET | `/api/lookups/regions` | `authenticate, lookupController.getRegions` | `server/routes/lookups.js:6` |
| GET | `/api/lookups/zones` | `authenticate, lookupController.getZones` | `server/routes/lookups.js:7` |
| GET | `/api/lookups/divisions` | `authenticate, lookupController.getDivisions` | `server/routes/lookups.js:8` |
| GET | `/api/lookups/circles` | `authenticate, lookupController.getCircles` | `server/routes/lookups.js:9` |
| GET | `/api/lookups/wards` | `authenticate, lookupController.getWards` | `server/routes/lookups.js:10` |
| GET | `/api/lookups/wards/search` | `authenticate, lookupController.searchWards` | `server/routes/lookups.js:11` |
| GET | `/api/lookups/users` | `authenticate, lookupController.getUsersByDesignation` | `server/routes/lookups.js:12` |
| GET | `/api/measurement` | `authenticate, measurementController.listMeasurements` | `server/routes/measurement.js:6` |
| POST | `/api/measurement` | `authenticate, measurementController.createMeasurement` | `server/routes/measurement.js:7` |
| PUT | `/api/measurement/:id` | `authenticate, measurementController.updateMeasurement` | `server/routes/measurement.js:8` |
| POST | `/api/measurement/:id/verify` | `authenticate, measurementController.verifyMeasurement` | `server/routes/measurement.js:9` |
| DELETE | `/api/measurement/:id` | `authenticate, measurementController.deleteMeasurement` | `server/routes/measurement.js:10` |
| GET | `/api/notifications` | `authenticate, notificationController.getNotifications` | `server/routes/notifications.js:6` |
| GET | `/api/notifications/unread-count` | `authenticate, notificationController.getUnreadCount` | `server/routes/notifications.js:7` |
| PUT | `/api/notifications/:id/read` | `authenticate, notificationController.markAsRead` | `server/routes/notifications.js:8` |
| PUT | `/api/notifications/read-all` | `authenticate, notificationController.markAllAsRead` | `server/routes/notifications.js:9` |
| GET | `/api/progress` | `authenticate, progressController.listProgress` | `server/routes/progress.js:6` |
| POST | `/api/progress` | `authenticate, progressController.createProgress` | `server/routes/progress.js:7` |
| PUT | `/api/progress/:id` | `authenticate, progressController.updateProgress` | `server/routes/progress.js:8` |
| DELETE | `/api/progress/:id` | `authenticate, progressController.deleteProgress` | `server/routes/progress.js:9` |
| GET | `/api/progress-photos` | `authenticate, photoController.list` | `server/routes/progressPhotos.js:6` |
| POST | `/api/progress-photos/upload` | `authenticate, photoController.upload` | `server/routes/progressPhotos.js:7` |
| GET | `/api/progress-photos/:photoId/file` | `authenticate, photoController.file` | `server/routes/progressPhotos.js:8` |
| DELETE | `/api/progress-photos/:photoId` | `authenticate, photoController.remove` | `server/routes/progressPhotos.js:9` |
| GET | `/api/reports/analytics` | `router.use(authenticate, requireCurrentPermission('reports.view'));; analyticsController.summary` | `server/routes/reports.js:9` |
| GET | `/api/reports/analytics/records` | `router.use(authenticate, requireCurrentPermission('reports.view'));; analyticsController.records` | `server/routes/reports.js:10` |
| GET | `/api/reports/options` | `router.use(authenticate, requireCurrentPermission('reports.view'));; analyticsController.options` | `server/routes/reports.js:11` |
| GET | `/api/reports/estimate-register` | `router.use(authenticate, requireCurrentPermission('reports.view'));; reportController.estimateRegister` | `server/routes/reports.js:13` |
| GET | `/api/reports/pending` | `router.use(authenticate, requireCurrentPermission('reports.view'));; reportController.pendingEstimates` | `server/routes/reports.js:14` |
| GET | `/api/reports/approved` | `router.use(authenticate, requireCurrentPermission('reports.view'));; reportController.approvedEstimates` | `server/routes/reports.js:15` |
| GET | `/api/reports/tender` | `router.use(authenticate, requireCurrentPermission('reports.view'));; reportController.tenderReport` | `server/routes/reports.js:16` |
| GET | `/api/reports/agency` | `router.use(authenticate, requireCurrentPermission('reports.view'));; reportController.agencyReport` | `server/routes/reports.js:17` |
| GET | `/api/reports/work-progress` | `router.use(authenticate, requireCurrentPermission('reports.view'));; reportController.workProgressReport` | `server/routes/reports.js:18` |
| GET | `/api/reports/billing` | `router.use(authenticate, requireCurrentPermission('reports.view'));; reportController.billingReport` | `server/routes/reports.js:19` |
| GET | `/api/reports/estimate-movement` | `router.use(authenticate, requireCurrentPermission('reports.view'));; reportController.estimateMovementReport` | `server/routes/reports.js:20` |
| GET | `/api/roles` | `router.use(authenticate, requireRole('SoRAdmin'));; roleController.listRoles` | `server/routes/roles.js:9` |
| GET | `/api/roles/audit` | `router.use(authenticate, requireRole('SoRAdmin'));; roleController.getAuditLog` | `server/routes/roles.js:10` |
| GET | `/api/roles/:roleId/permissions` | `router.use(authenticate, requireRole('SoRAdmin'));; roleController.getRolePermissions` | `server/routes/roles.js:11` |
| PUT | `/api/roles/:roleId/permissions` | `router.use(authenticate, requireRole('SoRAdmin'));; roleController.updateRolePermissions` | `server/routes/roles.js:12` |
| GET | `/api/tender` | `authenticate, requirePermission('tender.view'), tenderController.listTenders` | `server/routes/tender.js:8` |
| GET | `/api/tender/ready` | `authenticate, requirePermission('tender.view'), tenderController.getReadyList` | `server/routes/tender.js:9` |
| GET | `/api/tender/config` | `authenticate, requirePermission('tender.view'), tenderController.getConfig` | `server/routes/tender.js:10` |
| GET | `/api/tender/:id` | `authenticate, requirePermission('tender.view'), tenderController.getTender` | `server/routes/tender.js:11` |
| POST | `/api/tender` | `authenticate, requirePermission('tender.create'), tenderController.createTender` | `server/routes/tender.js:12` |
| PUT | `/api/tender/:id` | `authenticate, requirePermission('tender.update'), tenderController.updateTender` | `server/routes/tender.js:13` |
| DELETE | `/api/tender/:id` | `authenticate, requirePermission('tender.update'), tenderController.deleteTender` | `server/routes/tender.js:14` |
| GET | `/api/tender/:id/boq` | `authenticate, tenderController.getBOQ` | `server/routes/tender.js:15` |
| GET | `/api/tender/:id/nit` | `authenticate, tenderController.generateNIT` | `server/routes/tender.js:16` |
| GET | `/api/tender/:id/preview` | `authenticate, tenderController.getTenderPreview` | `server/routes/tender.js:17` |
| GET | `/api/tender/:id/documents` | `authenticate, tenderController.getTenderDocuments` | `server/routes/tender.js:18` |
| POST | `/api/tender/:id/documents` | `authenticate, requirePermission('tender.update'), tenderController.addTenderDocument` | `server/routes/tender.js:19` |
| DELETE | `/api/tender/:id/documents/:docId` | `authenticate, requirePermission('tender.update'), tenderController.deleteTenderDocument` | `server/routes/tender.js:20` |
| GET | `/api/tender/:id/versions` | `authenticate, tenderController.getTenderVersions` | `server/routes/tender.js:21` |
| POST | `/api/tender/:id/publish` | `authenticate, requirePermission('tender.publish'), tenderController.publishTender` | `server/routes/tender.js:24` |
| POST | `/api/tender/:id/close` | `authenticate, requirePermission('tender.publish'), tenderController.closeTender` | `server/routes/tender.js:25` |
| GET | `/api/tender/:id/bid-opening` | `authenticate, requirePermission('bid.view'), bidController.getBidOpening` | `server/routes/tender.js:28` |
| POST | `/api/tender/:id/bid-opening/start` | `authenticate, requirePermission('bid.open'), bidController.startBidOpening` | `server/routes/tender.js:29` |
| POST | `/api/tender/:id/bid-opening/complete` | `authenticate, requirePermission('bid.open'), bidController.completeBidOpening` | `server/routes/tender.js:30` |
| GET | `/api/users` | `authenticate, userController.listUsers` | `server/routes/users.js:6` |
| POST | `/api/users` | `authenticate, userController.createUser` | `server/routes/users.js:7` |
| GET | `/api/users/:id` | `authenticate, userController.getUser` | `server/routes/users.js:8` |
| PUT | `/api/users/:id` | `authenticate, userController.updateUser` | `server/routes/users.js:9` |
| PUT | `/api/users/:id/status` | `authenticate, userController.setUserStatus` | `server/routes/users.js:10` |
| POST | `/api/users/:id/scope` | `authenticate, userController.assignScope` | `server/routes/users.js:11` |
| PUT | `/api/users/:id/scope` | `authenticate, userController.updateScope` | `server/routes/users.js:12` |
| DELETE | `/api/users/:id/scope` | `authenticate, userController.removeScope` | `server/routes/users.js:13` |
| GET | `/api/users/:id/audit` | `authenticate, userController.getScopeAudit` | `server/routes/users.js:14` |
| GET | `/api/users/me/scope` | `authenticate, userController.getMyScope` | `server/routes/users.js:15` |
| GET | `/api/users/admin/assignments` | `authenticate, userController.getAssignments` | `server/routes/users.js:16` |
| POST | `/api/workflow/:id/submit/request-otp` | `authenticate, workflowController.requestSubmitOtp` | `server/routes/workflow.js:8` |
| POST | `/api/workflow/:id/submit` | `authenticate, workflowController.submitEstimate` | `server/routes/workflow.js:9` |
| POST | `/api/workflow/:id/revert` | `authenticate, workflowController.revertEstimate` | `server/routes/workflow.js:10` |
| POST | `/api/workflow/:id/approve/request-otp` | `authenticate, workflowController.requestDgmApproveOtp` | `server/routes/workflow.js:11` |
| POST | `/api/workflow/:id/approve` | `authenticate, workflowController.verifyDgmApprove` | `server/routes/workflow.js:12` |
| POST | `/api/workflow/:id/sign/request-otp` | `authenticate, workflowController.requestSignatureOtp` | `server/routes/workflow.js:13` |
| POST | `/api/workflow/:id/sign` | `authenticate, workflowController.signAndAuditEstimate` | `server/routes/workflow.js:14` |
| POST | `/api/workflow/:id/cgm-submit/request-otp` | `authenticate, workflowController.requestCgmSubmitOtp` | `server/routes/workflow.js:15` |
| POST | `/api/workflow/:id/cgm-submit` | `authenticate, workflowController.verifyCgmSubmit` | `server/routes/workflow.js:16` |
| POST | `/api/workflow/:id/dop-approve/request-otp` | `authenticate, workflowController.requestDopApproveOtp` | `server/routes/workflow.js:17` |
| POST | `/api/workflow/:id/dop-approve` | `authenticate, workflowController.verifyDopApprove` | `server/routes/workflow.js:18` |
| POST | `/api/workflow/:id/ed-approve/request-otp` | `authenticate, workflowController.requestEdApproveOtp` | `server/routes/workflow.js:19` |
| POST | `/api/workflow/:id/ed-approve` | `authenticate, workflowController.verifyEdApprove` | `server/routes/workflow.js:20` |
| POST | `/api/workflow/:id/md-final/request-otp` | `authenticate, workflowController.requestMdFinalOtp` | `server/routes/workflow.js:21` |
| POST | `/api/workflow/:id/md-final` | `authenticate, workflowController.verifyMdFinal` | `server/routes/workflow.js:22` |
| POST | `/api/workflow/:id/delete/request-otp` | `authenticate, deletedEstimateController.requestDeleteOtp` | `server/routes/workflow.js:23` |
| POST | `/api/workflow/:id/delete` | `authenticate, deletedEstimateController.verifyDelete` | `server/routes/workflow.js:24` |
| POST | `/api/workflow/:id/publish-tender` | `authenticate, workflowController.publishTender` | `server/routes/workflow.js:25` |
| POST | `/api/workflow/:id/select-agency` | `authenticate, workflowController.selectAgency` | `server/routes/workflow.js:26` |
| POST | `/api/workflow/:id/start-work` | `authenticate, workflowController.startWork` | `server/routes/workflow.js:27` |
| POST | `/api/workflow/:id/complete-work` | `authenticate, workflowController.completeWork` | `server/routes/workflow.js:28` |
| POST | `/api/workflow/:id/submit-bill` | `authenticate, workflowController.submitBill` | `server/routes/workflow.js:29` |
| POST | `/api/workflow/:id/archive` | `authenticate, workflowController.archiveComplete` | `server/routes/workflow.js:30` |
| POST | `/api/workflow/:id/generate-fcn` | `authenticate, workflowController.generateFCN` | `server/routes/workflow.js:31` |
| POST | `/api/workflow/:id/generate-admin-sanction` | `authenticate, workflowController.generateAdminSanction` | `server/routes/workflow.js:32` |
| POST | `/api/workflow/:id/assign-ts-authority` | `authenticate, workflowController.assignTsAuthority` | `server/routes/workflow.js:33` |
| POST | `/api/workflow/:id/approve-ts` | `authenticate, workflowController.approveTs` | `server/routes/workflow.js:34` |
| POST | `/api/workflow/:id/return-ts` | `authenticate, workflowController.returnTs` | `server/routes/workflow.js:35` |
| POST | `/api/workflow/:id/review-forward-gm` | `authenticate, workflowController.reviewForwardGm` | `server/routes/workflow.js:36` |
| POST | `/api/workflow/:id/review-forward-dgm` | `authenticate, workflowController.reviewForwardDgm` | `server/routes/workflow.js:37` |
| POST | `/api/workflow/:id/close-tender` | `authenticate, requireRole('TenderOfficer'), workflowController.closeTender` | `server/routes/workflow.js:38` |
| POST | `/api/workflow/:id/technical-eval` | `authenticate, requireRole('DirectorOfAdministration'), workflowController.technicalEval` | `server/routes/workflow.js:39` |
| POST | `/api/workflow/:id/financial-eval` | `authenticate, requireRole('DirectorOfAdministration'), workflowController.financialEval` | `server/routes/workflow.js:40` |
| POST | `/api/workflow/:id/identify-l1` | `authenticate, requireRole('DirectorOfAdministration'), workflowController.identifyL1` | `server/routes/workflow.js:41` |
| POST | `/api/workflow/:id/create-award` | `authenticate, requireRole('DirectorOfAdministration'), workflowController.createAward` | `server/routes/workflow.js:42` |
| POST | `/api/workflow/:id/issue-work-order` | `authenticate, requireRole('DirectorOfAdministration'), workflowController.issueWorkOrder` | `server/routes/workflow.js:43` |
| POST | `/api/workflow/:id/record-agreement` | `authenticate, requireRole('DirectorOfAdministration'), workflowController.recordAgreement` | `server/routes/workflow.js:44` |
| POST | `/api/workflow/:id/return-to-fcn` | `authenticate, workflowController.returnToFCN` | `server/routes/workflow.js:45` |
| POST | `/api/workflow/:id/return-to-director` | `authenticate, workflowController.returnToDirector` | `server/routes/workflow.js:46` |
| POST | `/api/workflow/:id/return-to-gm` | `authenticate, workflowController.returnToGM` | `server/routes/workflow.js:47` |
| POST | `/api/workflow/:id/return-to-dgm` | `authenticate, workflowController.returnToDGM` | `server/routes/workflow.js:48` |
| GET | `/api/workflow/:id/history` | `authenticate, workflowController.getWorkflow` | `server/routes/workflow.js:49` |
| GET | `/api/workflow/pending` | `authenticate, workflowController.getPendingApprovals` | `server/routes/workflow.js:50` |
| GET | `/api/health` | Public health, registered directly on app | `server/app.js:85` |

187 concrete method/path registrations. Full route-declaration evidence, including router.use, is in [route-catalog.txt](../../artifacts/tender-discovery/route-catalog.txt).
