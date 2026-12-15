# Physical database ERD

Generated from a read-only local PostgreSQL catalog snapshot on 7 December 2026. All 64 public tables and 139 foreign-key constraints are represented. Entity attributes show primary/foreign keys and selected business fields; the complete 660-column dictionary, 241 constraints, 142 indexes and triggers are in [database-schema.json](../../artifacts/tender-discovery/database-schema.json). Nullable FK endpoints and declared UNIQUE/PK relationships are reflected; an undeclared application convention is not presented as a database guarantee. `_migrations` is included as an isolated entity.

```mermaid
erDiagram
  Abstract {
    int EstimateID FK, PK
    decimal GrandTotal
  }
  AdministrativeSanction {
    int SanctionID PK
    int EstimateID FK
    int GeneratedBy FK
    int VerifiedBy FK
    text Status
  }
  Agency {
    int AgencyID PK
    int EstimateID FK
    int TenderID FK
    text ContractorName
  }
  AgencyEvaluation {
    int EvaluationID PK
    int TenderID FK
    int EvaluatedBy FK
  }
  AssignmentAudit {
    int AuditID PK
    int UserID FK
    int ChangedBy FK
  }
  AuditLog {
    int AuditID PK
    int EstimateID FK
    int UserID FK
  }
  Bid {
    int BidID PK
    int TenderID FK
    int ContractorID FK
    decimal FinancialBidAmount
    text Status
    text SubmissionReference
    int SubmittedBy FK
    int OpenedBy FK
    int TechnicalEvaluatedBy FK
    int FinancialEvaluatedBy FK
  }
  BidDocument {
    int BidDocumentID PK
    int BidID FK
    text FilePath
    int UploadedBy FK
  }
  BidOpening {
    int BidOpeningID PK
    int TenderID FK
    int OpenedBy FK
    text Status
    int CompletedBy FK
  }
  BillDocuments {
    int DocumentID PK
    int BillID FK
    text FilePath
    int UploadedBy FK
  }
  BillItems {
    int BillItemID PK
    int BillID FK
    int DetailID FK
    decimal CurrentQty
    decimal Amount
  }
  BillWorkflow {
    int WorkflowID PK
    int BillID FK
    int FromUserID FK
    int ToUserID FK
  }
  Billing {
    int BillID PK
    int EstimateID FK
    decimal NetAmount
    text Status
    int SubmittedBy FK
    int CurrentOwner FK
    int ReturnedBy FK
    timestamptz SlaDueAt
  }
  BillingPayments {
    int PaymentID PK
    int BillID FK
    decimal PaymentAmount
  }
  CGMCorporationAssignment {
    int AssignmentID PK
    int UserID FK
    int RegionID FK
    int AssignedBy FK
  }
  Circles {
    int CircleID PK
    int DivisionID FK
    text Name
  }
  Contractor {
    int ContractorID PK
    text ContractorName
  }
  DGMDivisionAssignment {
    int AssignmentID PK
    int UserID FK
    int DivisionID FK
    int AssignedBy FK
  }
  DOPCorporationAssignment {
    int AssignmentID PK
    int UserID FK
    int RegionID FK
    int AssignedBy FK
  }
  DeletedEstimates {
    int DeletedEstimateID PK
    int DeletedBy FK
    int RestoredBy FK
  }
  Divisions {
    int DivisionID PK
    int ZoneID FK
    text Name
  }
  EscalationLog {
    int EscalationID PK
  }
  EscalationRule {
    int RuleID PK
  }
  EstimateAdditionalItem {
    int ID PK
    int EstimateID FK
    decimal Amount
  }
  EstimateDetails {
    int DetailID PK
    int EstimateID FK
    int ItemID FK
    decimal Amount
  }
  EstimateDocuments {
    int DocumentID PK
    int EstimateID FK
  }
  EstimateHeader {
    int EstimateID PK
    int RegionID FK
    int ZoneID FK
    int DivisionID FK
    int CircleID FK
    int WardID FK
    text Status
    int Version
    int CreatedBy FK
    int CurrentOwner FK
    int DigitallySignedBy FK
    int LastModifiedBy FK
    int StartedBy FK
    int CompletedBy FK
    timestamptz SlaDueAt
    int FCNID FK
    int AdminSanctionID FK
    int ReturnedBy FK
    int TSID FK
    int FCNAuthorityUserID FK
  }
  EstimateLSProvision {
    int ID PK
    int EstimateID FK
    decimal Amount
  }
  EstimateSequence {
    text FinancialYear PK
    text WardCode PK
  }
  FCN {
    int FCNID PK
    int EstimateID FK
    int GeneratedBy FK
    int VerifiedBy FK
    text Status
  }
  FinanceWorkflow {
    int FinanceID PK
    int BillID FK
    int EstimateID FK
    int ReceivedBy FK
    int VerifiedBy FK
    int RecommendedBy FK
    int ApprovedBy FK
    decimal Amount
    text Status
    int CurrentOwner FK
    timestamptz SlaDueAt
  }
  GMZoneAssignment {
    int AssignmentID PK
    int UserID FK
    int ZoneID FK
    int AssignedBy FK
  }
  ItemMaster {
    int ItemID PK
  }
  ItemMasterRateHistory {
    int RateHistoryID PK
    int ItemID FK
  }
  LetterOfAward {
    int LOAID PK
    int TenderID FK
    int EstimateID FK
    int BidID FK
    int AgencyID FK
    text Status
    int GeneratedBy FK
    int PrintedBy FK
  }
  LoginAudit {
    int AuditID PK
  }
  ManagerCircleAssignment {
    int AssignmentID PK
    int UserID FK
    int CircleID FK
    int AssignedBy FK
  }
  MeasurementBook {
    int MeasurementID PK
    int EstimateID FK
    int DetailID FK
    decimal CurrentQty
    int MeasuredBy FK
    int VerifiedBy FK
    text Status
  }
  Notification {
    int NotificationID PK
    int EstimateID FK
    int ToUserID FK
  }
  PasswordChangeAudit {
    int AuditID PK
    int UserID FK
    int ActorID FK
  }
  Permission {
    int PermissionID PK
    text PermissionKey
  }
  PermissionChangeAudit {
    int AuditID PK
    int UserID FK
    text RoleName
    text PermissionKey
  }
  Regions {
    int RegionID PK
    text Name
  }
  Role {
    int RoleID PK
    text RoleName
  }
  RolePermission {
    int RoleID FK, PK
    int PermissionID FK, PK
  }
  SanctionSequence {
    text Type PK
    text FinancialYear PK
  }
  SignatureOTP {
    int OTPID PK
    int EstimateID FK
    int UserID FK
  }
  SlaDefinition {
    int SlaID PK
    int CreatedBy FK
  }
  TechnicalSanction {
    int TSID PK
    int EstimateID FK
    int AuthorityUserID FK
    int AssignedBy FK
    text Status
    int ApprovedBy FK
  }
  Tender {
    int TenderID PK
    int EstimateID FK
    text Status
    int PublishedBy FK
    int Version
    timestamptz SlaDueAt
    int TechnicalEvaluationStartedBy FK
    int FinancialEvaluationBy FK
    int AwardedBy FK
    int WorkOrderIssuedBy FK
    int AgreementExecutedBy FK
    int EvaluationAuthorityID FK
  }
  TenderConfig {
    text ConfigKey PK
  }
  TenderDocuments {
    int DocumentID PK
    int TenderID FK
    text FilePath
    int Version
  }
  TenderEvaluation {
    int TenderEvaluationID PK
    int TenderID FK
    int SelectedBidID FK
    int IdentifiedBy FK
  }
  TenderVersion {
    int VersionID PK
    int TenderID FK
    int Version
    jsonb Snapshot
  }
  Units {
    int UnitID PK
  }
  Users {
    int UserID PK
    text Name
    int RegionID FK
    int ZoneID FK
    int DivisionID FK
    int CircleID FK
    int WardID FK
  }
  Versions {
    int VersionID PK
    int EstimateID FK
    int VersionNumber
    jsonb Data
    int CreatedBy FK
  }
  Wards {
    int WardID PK
    int CircleID FK
    text Name
  }
  WorkProgress {
    int ProgressID PK
    int EstimateID FK
    int Percentage
  }
  WorkProgressImages {
    int PhotoID PK
    int EstimateID FK
    int UploadedBy FK
  }
  WorkProgressPhotos {
    int PhotoID PK
    int ProgressID FK
    text FilePath
  }
  Workflow {
    int WorkflowID PK
    int EstimateID FK
    int FromUserID FK
    int ToUserID FK
    int Version
  }
  Zones {
    int ZoneID PK
    int RegionID FK
    text Name
  }
  _migrations {
    text Name PK
  }
  EstimateHeader ||--o| Abstract : "EstimateID"
  EstimateHeader ||--o| AdministrativeSanction : "EstimateID"
  Users |o--o{ AdministrativeSanction : "GeneratedBy"
  Users |o--o{ AdministrativeSanction : "VerifiedBy"
  EstimateHeader |o--o{ Agency : "EstimateID"
  Tender |o--o{ Agency : "TenderID"
  Users |o--o{ AgencyEvaluation : "EvaluatedBy"
  Tender |o--o{ AgencyEvaluation : "TenderID"
  Users |o--o{ AssignmentAudit : "ChangedBy"
  Users ||--o{ AssignmentAudit : "UserID"
  EstimateHeader |o--o{ AuditLog : "EstimateID"
  Users |o--o{ AuditLog : "UserID"
  Contractor |o--o{ Bid : "ContractorID"
  Users |o--o{ Bid : "FinancialEvaluatedBy"
  Users |o--o{ Bid : "OpenedBy"
  Users |o--o{ Bid : "SubmittedBy"
  Users |o--o{ Bid : "TechnicalEvaluatedBy"
  Tender |o--o{ Bid : "TenderID"
  Bid ||--o{ BidDocument : "BidID"
  Users |o--o{ BidDocument : "UploadedBy"
  Users |o--o{ BidOpening : "CompletedBy"
  Users |o--o{ BidOpening : "OpenedBy"
  Tender ||--o| BidOpening : "TenderID"
  Billing ||--o{ BillDocuments : "BillID"
  Users |o--o{ BillDocuments : "UploadedBy"
  Billing ||--o{ BillItems : "BillID"
  EstimateDetails |o--o{ BillItems : "DetailID"
  Billing ||--o{ BillWorkflow : "BillID"
  Users |o--o{ BillWorkflow : "FromUserID"
  Users |o--o{ BillWorkflow : "ToUserID"
  Users |o--o{ Billing : "CurrentOwner"
  EstimateHeader |o--o{ Billing : "EstimateID"
  Users |o--o{ Billing : "ReturnedBy"
  Users |o--o{ Billing : "SubmittedBy"
  Billing |o--o{ BillingPayments : "BillID"
  Users |o--o{ CGMCorporationAssignment : "AssignedBy"
  Regions ||--o{ CGMCorporationAssignment : "RegionID"
  Users ||--o{ CGMCorporationAssignment : "UserID"
  Divisions |o--o{ Circles : "DivisionID"
  Users |o--o{ DGMDivisionAssignment : "AssignedBy"
  Divisions ||--o{ DGMDivisionAssignment : "DivisionID"
  Users ||--o{ DGMDivisionAssignment : "UserID"
  Users |o--o{ DOPCorporationAssignment : "AssignedBy"
  Regions ||--o{ DOPCorporationAssignment : "RegionID"
  Users ||--o{ DOPCorporationAssignment : "UserID"
  Users |o--o{ DeletedEstimates : "DeletedBy"
  Users |o--o{ DeletedEstimates : "RestoredBy"
  Zones |o--o{ Divisions : "ZoneID"
  EstimateHeader ||--o{ EstimateAdditionalItem : "EstimateID"
  EstimateHeader ||--o{ EstimateDetails : "EstimateID"
  ItemMaster ||--o{ EstimateDetails : "ItemID"
  EstimateHeader |o--o{ EstimateDocuments : "EstimateID"
  AdministrativeSanction |o--o{ EstimateHeader : "AdminSanctionID"
  Circles |o--o{ EstimateHeader : "CircleID"
  Users |o--o{ EstimateHeader : "CompletedBy"
  Users |o--o{ EstimateHeader : "CreatedBy"
  Users |o--o{ EstimateHeader : "CurrentOwner"
  Users |o--o{ EstimateHeader : "DigitallySignedBy"
  Divisions |o--o{ EstimateHeader : "DivisionID"
  Users |o--o{ EstimateHeader : "FCNAuthorityUserID"
  FCN |o--o{ EstimateHeader : "FCNID"
  Users |o--o{ EstimateHeader : "LastModifiedBy"
  Regions |o--o{ EstimateHeader : "RegionID"
  Users |o--o{ EstimateHeader : "ReturnedBy"
  Users |o--o{ EstimateHeader : "StartedBy"
  TechnicalSanction |o--o{ EstimateHeader : "TSID"
  Wards |o--o{ EstimateHeader : "WardID"
  Zones |o--o{ EstimateHeader : "ZoneID"
  EstimateHeader ||--o{ EstimateLSProvision : "EstimateID"
  EstimateHeader ||--o| FCN : "EstimateID"
  Users |o--o{ FCN : "GeneratedBy"
  Users |o--o{ FCN : "VerifiedBy"
  Users |o--o{ FinanceWorkflow : "ApprovedBy"
  Billing ||--o{ FinanceWorkflow : "BillID"
  Users |o--o{ FinanceWorkflow : "CurrentOwner"
  EstimateHeader ||--o{ FinanceWorkflow : "EstimateID"
  Users |o--o{ FinanceWorkflow : "ReceivedBy"
  Users |o--o{ FinanceWorkflow : "RecommendedBy"
  Users |o--o{ FinanceWorkflow : "VerifiedBy"
  Users |o--o{ GMZoneAssignment : "AssignedBy"
  Users ||--o{ GMZoneAssignment : "UserID"
  Zones ||--o{ GMZoneAssignment : "ZoneID"
  ItemMaster ||--o{ ItemMasterRateHistory : "ItemID"
  Agency |o--o{ LetterOfAward : "AgencyID"
  Bid |o--o{ LetterOfAward : "BidID"
  EstimateHeader |o--o{ LetterOfAward : "EstimateID"
  Users |o--o{ LetterOfAward : "GeneratedBy"
  Users |o--o{ LetterOfAward : "PrintedBy"
  Tender ||--o| LetterOfAward : "TenderID"
  Users |o--o{ ManagerCircleAssignment : "AssignedBy"
  Circles ||--o{ ManagerCircleAssignment : "CircleID"
  Users ||--o{ ManagerCircleAssignment : "UserID"
  EstimateDetails |o--o{ MeasurementBook : "DetailID"
  EstimateHeader ||--o{ MeasurementBook : "EstimateID"
  Users ||--o{ MeasurementBook : "MeasuredBy"
  Users |o--o{ MeasurementBook : "VerifiedBy"
  EstimateHeader |o--o{ Notification : "EstimateID"
  Users |o--o{ Notification : "ToUserID"
  Users ||--o{ PasswordChangeAudit : "ActorID"
  Users ||--o{ PasswordChangeAudit : "UserID"
  Users ||--o{ PermissionChangeAudit : "UserID"
  Permission ||--o{ RolePermission : "PermissionID"
  Role ||--o{ RolePermission : "RoleID"
  EstimateHeader |o--o{ SignatureOTP : "EstimateID"
  Users |o--o{ SignatureOTP : "UserID"
  Users |o--o{ SlaDefinition : "CreatedBy"
  Users |o--o{ TechnicalSanction : "ApprovedBy"
  Users ||--o{ TechnicalSanction : "AssignedBy"
  Users ||--o{ TechnicalSanction : "AuthorityUserID"
  EstimateHeader ||--o| TechnicalSanction : "EstimateID"
  Users |o--o{ Tender : "AgreementExecutedBy"
  Users |o--o{ Tender : "AwardedBy"
  EstimateHeader |o--o| Tender : "EstimateID"
  Users |o--o{ Tender : "EvaluationAuthorityID"
  Users |o--o{ Tender : "FinancialEvaluationBy"
  Users |o--o{ Tender : "PublishedBy"
  Users |o--o{ Tender : "TechnicalEvaluationStartedBy"
  Users |o--o{ Tender : "WorkOrderIssuedBy"
  Tender |o--o{ TenderDocuments : "TenderID"
  Users |o--o{ TenderEvaluation : "IdentifiedBy"
  Bid |o--o{ TenderEvaluation : "SelectedBidID"
  Tender ||--o| TenderEvaluation : "TenderID"
  Tender ||--o{ TenderVersion : "TenderID"
  Circles |o--o{ Users : "CircleID"
  Divisions |o--o{ Users : "DivisionID"
  Regions |o--o{ Users : "RegionID"
  Wards |o--o{ Users : "WardID"
  Zones |o--o{ Users : "ZoneID"
  Users |o--o{ Versions : "CreatedBy"
  EstimateHeader ||--o{ Versions : "EstimateID"
  Circles |o--o{ Wards : "CircleID"
  EstimateHeader |o--o{ WorkProgress : "EstimateID"
  EstimateHeader ||--o{ WorkProgressImages : "EstimateID"
  Users |o--o{ WorkProgressImages : "UploadedBy"
  WorkProgress |o--o{ WorkProgressPhotos : "ProgressID"
  EstimateHeader ||--o{ Workflow : "EstimateID"
  Users |o--o{ Workflow : "FromUserID"
  Users |o--o{ Workflow : "ToUserID"
  Regions |o--o{ Zones : "RegionID"
```

The proposed extension ERD and migration compatibility strategy are in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md).
