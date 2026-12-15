-- Per-recruiter read checkpoint for new Job Card likes (REQ-FUNC-024).
ALTER TABLE "users" ADD COLUMN "interests_seen_at" TIMESTAMPTZ(3);
