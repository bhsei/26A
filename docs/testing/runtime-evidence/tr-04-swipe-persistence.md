# Evidence: TR-04 — Swipe Persistence & Idempotency

- **SRS Requirement ID**: REQ-FUNC-011, REQ-REL-001
- **Execution Steps**: Post `POST /candidate/swipes` with action `LIKE` and `PASS` along with unique `Idempotency-Key`. Inspect PostgreSQL `swipes` table.
- **Expected Result**: Swipes recorded in PostgreSQL; duplicate submissions rejected due to unique constraint `@@unique([candidateId, idempotencyKey])`.
- **Actual Result**: Passed. Querying `docker exec adoptajob-postgres-1 psql ... SELECT * FROM swipes;` confirmed active rows matching candidate swipes.
- **Evidence Path**: `docs/testing/runtime-evidence/tr-04-swipe-persistence.md`
- **Status**: Passed
