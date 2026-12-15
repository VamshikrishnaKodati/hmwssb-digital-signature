BEGIN;
CREATE TRIGGER practice_document_immutable BEFORE UPDATE OR DELETE ON "PracticeDocument" FOR EACH ROW EXECUTE FUNCTION practice_evidence_immutable();
CREATE TRIGGER practice_receipt_immutable BEFORE UPDATE OR DELETE ON "PracticeSubmission" FOR EACH ROW EXECUTE FUNCTION practice_evidence_immutable();
CREATE TRIGGER practice_manifest_immutable BEFORE UPDATE OR DELETE ON "PracticeSubmissionDocument" FOR EACH ROW EXECUTE FUNCTION practice_evidence_immutable();
CREATE TRIGGER practice_review_immutable BEFORE UPDATE OR DELETE ON "PracticeRegistrationReview" FOR EACH ROW EXECUTE FUNCTION practice_evidence_immutable();
CREATE TRIGGER practice_published_document_immutable BEFORE UPDATE OR DELETE ON "PracticePublicationDocument" FOR EACH ROW EXECUTE FUNCTION practice_evidence_immutable();
CREATE OR REPLACE FUNCTION practice_frozen_publication() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Published practice notice cannot be deleted' USING ERRCODE='23514'; END IF;
  IF (to_jsonb(NEW)-ARRAY['TechnicalOpenedAt','TechnicalOpenedBy','TechnicalFinalizedAt','TechnicalFinalizedBy','FinancialOpenedAt','FinancialOpenedBy']) IS DISTINCT FROM
     (to_jsonb(OLD)-ARRAY['TechnicalOpenedAt','TechnicalOpenedBy','TechnicalFinalizedAt','TechnicalFinalizedBy','FinancialOpenedAt','FinancialOpenedBy']) THEN
    RAISE EXCEPTION 'Published practice notice is immutable; amendments require approved policy' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER practice_publication_frozen BEFORE UPDATE OR DELETE ON "PracticePublication" FOR EACH ROW EXECUTE FUNCTION practice_frozen_publication();
COMMIT;
