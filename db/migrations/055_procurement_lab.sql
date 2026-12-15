-- Additive practice-only domain. No existing records become public and no role receives a grant here.
BEGIN;
ALTER TABLE "Tender" ADD COLUMN IF NOT EXISTS "ProcurementChannel" TEXT NOT NULL DEFAULT 'INTERNAL'
  CHECK ("ProcurementChannel" IN ('INTERNAL','PRACTICE','OFFICIAL'));
CREATE TABLE IF NOT EXISTS "PracticeEnvironment" (
  "ID" INTEGER PRIMARY KEY CHECK ("ID"=1),
  "Mode" TEXT NOT NULL CHECK ("Mode"='SYNTHETIC_ONLY')
);
CREATE TABLE IF NOT EXISTS "PracticeReviewerScope" (
  "UserID" INTEGER REFERENCES "Users"("UserID"),
  "RegionID" INTEGER REFERENCES "Regions"("RegionID"), PRIMARY KEY ("UserID","RegionID")
);
CREATE TABLE IF NOT EXISTS "PracticeAccount" (
  "AccountID" UUID PRIMARY KEY,
  "ContractorID" INTEGER UNIQUE REFERENCES "Contractor"("ContractorID"),
  "Email" TEXT NOT NULL UNIQUE, "PasswordHash" TEXT NOT NULL,
  "CompanyName" TEXT NOT NULL, "RegionID" INTEGER NOT NULL REFERENCES "Regions"("RegionID"),
  "VerifiedAt" TIMESTAMPTZ, "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "Decision" TEXT NOT NULL DEFAULT 'Draft' CHECK ("Decision" IN ('Draft','Submitted','Approved','Rejected','ChangesRequested')),
  "Version" INTEGER NOT NULL DEFAULT 1, "SubmittedAt" TIMESTAMPTZ,
  "VerificationHash" TEXT, "VerificationExpiresAt" TIMESTAMPTZ,
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS "PracticeSession" (
  "TokenHash" TEXT PRIMARY KEY, "AccountID" UUID NOT NULL REFERENCES "PracticeAccount"("AccountID"),
  "CsrfHash" TEXT NOT NULL, "ExpiresAt" TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS "PracticeDocument" (
  "DocumentID" UUID PRIMARY KEY, "AccountID" UUID NOT NULL REFERENCES "PracticeAccount"("AccountID"),
  "Category" TEXT NOT NULL CHECK ("Category" IN ('Registration','Technical','Financial','EMD','Declaration')),
  "MediaType" TEXT NOT NULL, "Bytes" BYTEA NOT NULL CHECK (octet_length("Bytes") BETWEEN 1 AND 5242880),
  "Sha256" TEXT NOT NULL, "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS "PracticeRegistrationReview" (
  "ReviewID" BIGSERIAL PRIMARY KEY, "AccountID" UUID NOT NULL REFERENCES "PracticeAccount"("AccountID"),
  "Version" INTEGER NOT NULL, "Decision" TEXT NOT NULL CHECK ("Decision" IN ('Approved','Rejected','ChangesRequested')),
  "Remarks" TEXT NOT NULL CHECK (length(btrim("Remarks"))>0),
  "Snapshot" JSONB NOT NULL, "ReviewerID" INTEGER NOT NULL REFERENCES "Users"("UserID"),
  "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(), UNIQUE ("AccountID","Version")
);
CREATE TABLE IF NOT EXISTS "PracticePublication" (
  "PublicationID" UUID PRIMARY KEY, "TenderID" INTEGER NOT NULL UNIQUE REFERENCES "Tender"("TenderID"),
  "RegionID" INTEGER NOT NULL REFERENCES "Regions"("RegionID"), "Version" INTEGER NOT NULL,
  "Snapshot" JSONB NOT NULL, "PublishedAt" TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  "OpensAt" TIMESTAMPTZ NOT NULL, "ClosesAt" TIMESTAMPTZ NOT NULL,
  "TechnicalOpensAt" TIMESTAMPTZ NOT NULL, "FinancialOpensAt" TIMESTAMPTZ NOT NULL,
  "TechnicalOpenedAt" TIMESTAMPTZ, "TechnicalOpenedBy" INTEGER REFERENCES "Users"("UserID"),
  "TechnicalFinalizedAt" TIMESTAMPTZ, "TechnicalFinalizedBy" INTEGER REFERENCES "Users"("UserID"),
  "FinancialOpenedAt" TIMESTAMPTZ, "FinancialOpenedBy" INTEGER REFERENCES "Users"("UserID"),
  CHECK ("OpensAt"<"ClosesAt" AND "TechnicalOpensAt">="ClosesAt" AND "FinancialOpensAt">="TechnicalOpensAt")
);
CREATE TABLE IF NOT EXISTS "PracticeSubmission" (
  "SubmissionID" UUID PRIMARY KEY, "BidID" INTEGER NOT NULL UNIQUE REFERENCES "Bid"("BidID"),
  "AccountID" UUID NOT NULL REFERENCES "PracticeAccount"("AccountID"),
  "PublicationID" UUID NOT NULL REFERENCES "PracticePublication"("PublicationID"),
  "Version" INTEGER NOT NULL, "IdempotencyKey" TEXT NOT NULL, "RequestHash" TEXT NOT NULL,
  "AcceptedAt" TIMESTAMPTZ NOT NULL, "ReceiptID" UUID NOT NULL UNIQUE, "Manifest" JSONB NOT NULL,
  UNIQUE ("AccountID","PublicationID"), UNIQUE ("AccountID","IdempotencyKey")
);
CREATE TABLE IF NOT EXISTS "PracticeSubmissionDocument" (
  "SubmissionID" UUID REFERENCES "PracticeSubmission"("SubmissionID"),
  "DocumentID" UUID REFERENCES "PracticeDocument"("DocumentID"), PRIMARY KEY ("SubmissionID","DocumentID")
);
CREATE TABLE IF NOT EXISTS "PracticeAudit" (
  "EventID" BIGSERIAL PRIMARY KEY, "ActorKind" TEXT NOT NULL CHECK ("ActorKind" IN ('Staff','Contractor','System')),
  "ActorID" TEXT NOT NULL, "Action" TEXT NOT NULL, "EntityID" TEXT NOT NULL,
  "Details" JSONB NOT NULL DEFAULT '{}', "CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS "PracticePublicationDocument" (
  "DocumentID" UUID PRIMARY KEY, "PublicationID" UUID NOT NULL REFERENCES "PracticePublication"("PublicationID"),
  "Kind" TEXT NOT NULL CHECK ("Kind" IN ('NIT','BOQ')), "MediaType" TEXT NOT NULL,
  "Bytes" BYTEA NOT NULL, "Sha256" TEXT NOT NULL, UNIQUE ("PublicationID","Kind")
);
CREATE TABLE IF NOT EXISTS "PracticeContractEvent" (
  "EventID" UUID PRIMARY KEY, "PublicationID" UUID NOT NULL REFERENCES "PracticePublication"("PublicationID"),
  "Stage" TEXT NOT NULL CHECK ("Stage" IN ('AWARD','LOA','WORK_ORDER','AGREEMENT','ASSIGN_ENGINEER','COMMENCE')),
  "ActorID" INTEGER NOT NULL REFERENCES "Users"("UserID"), "Reference" TEXT NOT NULL,
  "Data" JSONB NOT NULL, "Sha256" TEXT NOT NULL, "OccurredAt" TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE ("PublicationID","Stage")
);
INSERT INTO "Permission" ("PermissionKey","Description","Module") VALUES
 ('contractor.review','Review fictional practice contractor registrations','ProcurementLab') ON CONFLICT DO NOTHING;

-- Practice evidence is append-only; internal rows are never subject to these rules.
CREATE OR REPLACE FUNCTION practice_evidence_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Practice evidence is immutable' USING ERRCODE='23514'; END;
$$;
CREATE TRIGGER practice_contract_immutable BEFORE UPDATE OR DELETE ON "PracticeContractEvent"
  FOR EACH ROW EXECUTE FUNCTION practice_evidence_immutable();
CREATE TRIGGER practice_audit_immutable BEFORE UPDATE OR DELETE ON "PracticeAudit"
  FOR EACH ROW EXECUTE FUNCTION practice_evidence_immutable();

CREATE OR REPLACE FUNCTION practice_contract_sequence() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE sequence text[]:=ARRAY['AWARD','LOA','WORK_ORDER','AGREEMENT','ASSIGN_ENGINEER','COMMENCE'];
  stage_index integer; prior_count integer; tender_status text; actor_role text;
BEGIN
  SELECT t."Status" INTO tender_status FROM "PracticePublication" p JOIN "Tender" t ON t."TenderID"=p."TenderID"
    WHERE p."PublicationID"=NEW."PublicationID" AND t."ProcurementChannel"='PRACTICE' FOR UPDATE OF t,p;
  IF NOT FOUND THEN RAISE EXCEPTION 'Practice publication required' USING ERRCODE='23514'; END IF;
  stage_index:=array_position(sequence,NEW."Stage");
  SELECT count(*) INTO prior_count FROM "PracticeContractEvent" WHERE "PublicationID"=NEW."PublicationID";
  IF prior_count<>stage_index-1 OR EXISTS (SELECT 1 FROM unnest(sequence[1:stage_index-1]) s
    WHERE NOT EXISTS (SELECT 1 FROM "PracticeContractEvent" e WHERE e."PublicationID"=NEW."PublicationID" AND e."Stage"=s))
    THEN RAISE EXCEPTION 'Complete preceding practice contract stages' USING ERRCODE='23514'; END IF;
  SELECT "Designation" INTO actor_role FROM "Users" WHERE "UserID"=NEW."ActorID" AND "IsActive"=TRUE;
  IF (NEW."Stage"='COMMENCE' AND (actor_role IS DISTINCT FROM 'SiteEngineer' OR NOT EXISTS (
      SELECT 1 FROM "PracticeContractEvent" WHERE "PublicationID"=NEW."PublicationID" AND "Stage"='ASSIGN_ENGINEER' AND "Data"->>'engineerId'=NEW."ActorID"::text)))
    OR (NEW."Stage"<>'COMMENCE' AND actor_role IS DISTINCT FROM 'DirectorOfAdministration')
    THEN RAISE EXCEPTION 'Unauthorized practice contract actor' USING ERRCODE='23514'; END IF;
  IF NEW."Stage"='AWARD' AND tender_status<>'L1Identified' THEN
    RAISE EXCEPTION 'L1 identification required' USING ERRCODE='23514'; END IF;
  IF length(btrim(NEW."Reference"))=0 THEN RAISE EXCEPTION 'Document reference required' USING ERRCODE='23514'; END IF;
  NEW."OccurredAt":=clock_timestamp();
  RETURN NEW;
END;
$$;
CREATE TRIGGER practice_contract_order BEFORE INSERT ON "PracticeContractEvent"
  FOR EACH ROW EXECUTE FUNCTION practice_contract_sequence();

-- Deferred checks also stop a legacy request that started before practice publication.
CREATE OR REPLACE FUNCTION practice_contract_state_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tid integer; p uuid; t record; e record;
BEGIN
  IF TG_TABLE_NAME='Tender' THEN tid:=NEW."TenderID";
  ELSIF TG_TABLE_NAME='Agency' THEN tid:=NEW."TenderID";
  ELSE SELECT "TenderID" INTO tid FROM "Tender" WHERE "EstimateID"=NEW."EstimateID" AND "ProcurementChannel"='PRACTICE'; END IF;
  SELECT * INTO t FROM "Tender" WHERE "TenderID"=tid AND "ProcurementChannel"='PRACTICE';
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT "PublicationID" INTO p FROM "PracticePublication" WHERE "TenderID"=tid;
  SELECT * INTO e FROM "EstimateHeader" WHERE "EstimateID"=t."EstimateID";
  IF (t."Status" IN ('WorkAwarded','WorkOrderIssued','AgreementExecuted') AND NOT EXISTS (SELECT 1 FROM "PracticeContractEvent" WHERE "PublicationID"=p AND "Stage"='AWARD'))
    OR ((t."WorkOrderIssuedAt" IS NOT NULL OR t."Status" IN ('WorkOrderIssued','AgreementExecuted')) AND NOT EXISTS (SELECT 1 FROM "PracticeContractEvent" WHERE "PublicationID"=p AND "Stage"='WORK_ORDER'))
    OR ((t."AgreementExecutedAt" IS NOT NULL OR t."Status"='AgreementExecuted') AND NOT EXISTS (SELECT 1 FROM "PracticeContractEvent" WHERE "PublicationID"=p AND "Stage"='AGREEMENT'))
    OR (e."Status"='AgencySelected' AND NOT EXISTS (SELECT 1 FROM "PracticeContractEvent" WHERE "PublicationID"=p AND "Stage"='ASSIGN_ENGINEER' AND "Data"->>'engineerId'=e."CurrentOwner"::text))
    OR (e."Status" IN ('WorkStarted','WorkCompleted','BillSubmitted','Archived') AND NOT EXISTS (SELECT 1 FROM "PracticeContractEvent" WHERE "PublicationID"=p AND "Stage"='COMMENCE'))
    OR EXISTS (SELECT 1 FROM "Agency" a WHERE a."TenderID"=tid AND a."StartDate" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "PracticeContractEvent" WHERE "PublicationID"=p AND "Stage"='COMMENCE'))
    THEN RAISE EXCEPTION 'Practice contract sequence cannot be bypassed' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER practice_tender_contract_state AFTER INSERT OR UPDATE ON "Tender"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION practice_contract_state_guard();
CREATE CONSTRAINT TRIGGER practice_estimate_contract_state AFTER UPDATE ON "EstimateHeader"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION practice_contract_state_guard();
CREATE CONSTRAINT TRIGGER practice_agency_contract_state AFTER INSERT OR UPDATE ON "Agency"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION practice_contract_state_guard();

CREATE OR REPLACE FUNCTION practice_physical_work_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Tender" t WHERE t."EstimateID"=NEW."EstimateID" AND t."ProcurementChannel"='PRACTICE')
    AND NOT EXISTS (SELECT 1 FROM "Tender" t JOIN "PracticePublication" p ON p."TenderID"=t."TenderID"
      JOIN "PracticeContractEvent" e ON e."PublicationID"=p."PublicationID" AND e."Stage"='COMMENCE'
      WHERE t."EstimateID"=NEW."EstimateID") THEN
    RAISE EXCEPTION 'Practice commencement required before physical progress' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER practice_progress_commencement BEFORE INSERT OR UPDATE ON "WorkProgress"
  FOR EACH ROW EXECUTE FUNCTION practice_physical_work_guard();
CREATE TRIGGER practice_measurement_commencement BEFORE INSERT OR UPDATE ON "MeasurementBook"
  FOR EACH ROW EXECUTE FUNCTION practice_physical_work_guard();
COMMIT;
