-- When the user last opened their matches list, so the app can show an
-- indicator for matches created since then (REQ-FUNC-018).

-- AlterTable
ALTER TABLE "users" ADD COLUMN "matches_seen_at" TIMESTAMPTZ(3);
