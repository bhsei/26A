-- Migrate any legacy company-wide decision that was not already copied into
-- recruiter_decisions. Attribute it to the card creator when they are still a
-- recruiter in that company; otherwise use the oldest current company recruiter.
INSERT INTO "recruiter_decisions" ("swipe_id", "recruiter_id", "decision", "decided_at")
SELECT s."id", deciding_recruiter."id", s."decision", COALESCE(s."decided_at", CURRENT_TIMESTAMP)
FROM "swipes" s
JOIN "cards" c ON c."id" = s."card_id"
JOIN LATERAL (
    SELECT u."id"
    FROM "users" u
    WHERE u."role" = 'RECRUITER'
      AND u."company_id" = c."company_id"
    ORDER BY (u."id" = c."created_by_id") DESC, u."created_at", u."id"
    LIMIT 1
) AS deciding_recruiter ON true
WHERE s."decision" IN ('ACCEPTED', 'DECLINED')
  AND NOT EXISTS (
      SELECT 1 FROM "recruiter_decisions" rd WHERE rd."swipe_id" = s."id"
  )
ON CONFLICT ("swipe_id", "recruiter_id") DO NOTHING;

-- Recruiter decisions are now the only source of decision state.
ALTER TABLE "swipes"
    DROP CONSTRAINT IF EXISTS "swipes_decision_check",
    DROP CONSTRAINT IF EXISTS "swipes_decided_at_check";
DROP INDEX IF EXISTS "swipes_card_id_action_decision_idx";
CREATE INDEX "swipes_card_id_action_idx" ON "swipes"("card_id", "action");
ALTER TABLE "swipes"
    DROP COLUMN "decision",
    DROP COLUMN "decided_at";
