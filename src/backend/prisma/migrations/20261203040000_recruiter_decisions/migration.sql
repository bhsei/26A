-- One decision per recruiter and like, so recruiters of the same company decide
-- independently (REQ-FUNC-017). swipes.decision and swipes.decided_at stay until
-- the recruiter routes use this table; a later migration drops them.

-- CreateTable
CREATE TABLE "recruiter_decisions" (
    "swipe_id" UUID NOT NULL,
    "recruiter_id" UUID NOT NULL,
    "decision" "recruiter_decision" NOT NULL,
    "decided_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruiter_decisions_pkey" PRIMARY KEY ("swipe_id","recruiter_id")
);

-- CreateIndex
CREATE INDEX "recruiter_decisions_recruiter_id_idx" ON "recruiter_decisions"("recruiter_id");

-- AddForeignKey
ALTER TABLE "recruiter_decisions" ADD CONSTRAINT "recruiter_decisions_swipe_id_fkey" FOREIGN KEY ("swipe_id") REFERENCES "swipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruiter_decisions" ADD CONSTRAINT "recruiter_decisions_recruiter_id_fkey" FOREIGN KEY ("recruiter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Integrity rules Prisma cannot express in schema.prisma.
-- A recruiter who has not decided has no row.
ALTER TABLE "recruiter_decisions" ADD CONSTRAINT "recruiter_decisions_decision_check" CHECK ("decision" <> 'PENDING');
