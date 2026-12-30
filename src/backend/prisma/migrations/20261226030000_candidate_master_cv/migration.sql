-- Add master CV storage fields to candidate_profiles
ALTER TABLE "candidate_profiles" ADD COLUMN IF NOT EXISTS "cv_storage_key" VARCHAR(300);
ALTER TABLE "candidate_profiles" ADD COLUMN IF NOT EXISTS "cv_size_bytes" INTEGER;
