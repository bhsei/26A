-- Last successful sign-in of each user, for the 12-month inactivity rule
-- (REQ-COMP-001, SRS v1.1; database.md open issue 9). The backend sets it at
-- registration (default) and at every successful login.

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "last_sign_in_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Existing users: their sign-in history is unknown, so count from registration
-- instead of from the day of this migration.
UPDATE "users" SET "last_sign_in_at" = "created_at";

-- CreateIndex
CREATE INDEX "users_last_sign_in_at_idx" ON "users"("last_sign_in_at");
