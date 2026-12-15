ALTER TABLE "EstimateHeader"
  ADD COLUMN IF NOT EXISTS "SiteLocation" jsonb;
