-- Keep a match when one party deletes their account, so the other party sees it
-- as "Account deleted" (REQ-FUNC-004).

-- DropForeignKey
ALTER TABLE "matches" DROP CONSTRAINT "matches_candidate_id_fkey";

-- DropForeignKey
ALTER TABLE "matches" DROP CONSTRAINT "matches_recruiter_id_fkey";

-- AlterTable
ALTER TABLE "matches" ALTER COLUMN "candidate_id" DROP NOT NULL,
ALTER COLUMN "recruiter_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_recruiter_id_fkey" FOREIGN KEY ("recruiter_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RenameIndex: the name Prisma expects; migration 20261121180737 used another.
ALTER INDEX "matches_candidateId_recruiterId_cardId_key" RENAME TO "matches_candidate_id_recruiter_id_card_id_key";


-- Integrity rules Prisma cannot express in schema.prisma.
-- A match with no party left must be deleted: before deleting a user, the
-- backend deletes the matches whose other party is already null.
ALTER TABLE "matches" ADD CONSTRAINT "matches_party_check" CHECK ("candidate_id" IS NOT NULL OR "recruiter_id" IS NOT NULL);
