# Database verification record, 2026-12-22

Owner: Alba (Qiu Runxiao). Covers the SAD release gates G-06 (database),
G-10 (graph synchronization) and G-12 (recruiter workflow, database side), and
the integration items INT-10, INT-11 and INT-14 of the
[SAD](../design/SAD.md). Commit under test: `dev` after `4489169`, plus the
changes committed with this record.

All runs used a separate Compose project (`docker compose -p adoptajob-check`,
PostgreSQL on port 55433, Neo4j on 57474/57687), so the normal local volumes
were not touched. Data is the synthetic seed (`npm run db:seed`, REQ-ML-005).

## Environment

| Component | Version |
|-----------|---------|
| PostgreSQL | 16.13 (`postgres:16.13`, as in `docker-compose.yml`) |
| Neo4j | 5.26 community |
| Prisma | 7.10.1 |
| Node.js | 22.20.0 |
| Graph sync | `adoptajob-graph-sync` image with the current `graph_sync.py` mounted |

## 1. Clean migration and seed (G-06, INT-10)

| Check | Result |
|-------|--------|
| `prisma migrate deploy` on an empty volume | All 10 migrations applied |
| `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | Exit 0: the migrated database equals `schema.prisma` |
| `prisma migrate status` | "Database schema is up to date" |
| `npm run db:seed` | 24 users (14 recruiters, 10 candidates), 63 cards, 116 swipes, 16 recruiter decisions, 10 matches (1 ended, 1 with a deleted account), 36 messages, 6 applications, 2 reports |
| `npm run db:validate`, `npm run typecheck`, `npm test` | Pass (60 tests) |
| `tests/fixtures/synthetic/mock-data.sql` with `ON_ERROR_STOP=1` | Loads; the previous version failed on the dropped `swipes.decision` |

Result: **pass**.

## 2. Graph synchronization (G-10, INT-14)

Steps of [NEO4J_GRAPH_TEST.md](NEO4J_GRAPH_TEST.md), checklist items 2 to 6.

| # | Check | Result |
|---|-------|--------|
| 2 | First sync | Role `matching_readonly (read-only)`, no warning, "counts OK", exit 0, 2.25 s. Graph: 10 candidates, 10 companies, 62 cards, 45 tags, 62 `BELONGS_TO`, 352 `TAGGED_WITH`, 63 `INTERESTED_IN`, 50 `LIKED`, 37 `PASSED`, 14 `GREEN_FLAGGED`, 13 `RED_FLAGGED` |
| 3 | Second run (idempotency) | Same counts, "differential deletion: 0", "sweep: 0 stale relationship(s), 0 stale node(s)" |
| 5 | Candidate deleted in PostgreSQL, then sync | "differential deletion: 1"; the candidate has 0 nodes and 0 relationships |
| 6 | Another candidate deleted, sync with `GRAPH_SYNC_FAIL_REBUILD=1` | "differential deletion: 1", 4 failed attempts, "previous graph kept", exit 1; the candidate has 0 nodes and 0 relationships; 62 cards before and after (graph not wiped). The next normal run: "counts OK" |
| – | Minimisation (database.md 7.2, 7.5) | Node properties: `Candidate {id}`, `Company {id}`, `Card {id, kind, status, publishedAt}`, `Tag {id, type, label}`, plus `syncId`; relationships carry only `syncId`. No email, name or text |
| – | Account removed by the retention cleanup (section 4), then sync | "differential deletion: 1", "counts OK" |

Result: **pass** for REQ-ML-008 deletion-first, retry, no-wipe and
reconciliation. Not run here: checklist items 7 to 11 (ranking, cold start,
timing, fallback, combination), which need the matching service image
(Nils, Levis).

## 3. Concurrent recruiter decisions (G-12, INT-11)

Backend run from source against the same database; two recruiters of one
company (`recruiter.demo@example.test`, `recruiter001@example.test`). Script
sends the requests of each scenario at the same time; five rounds, each on new
likes.

| Scenario | Before the fix | After the fix (5 rounds) |
|----------|----------------|--------------------------|
| Two recruiters accept the same like | 200, 200 | 200, 200 in every round |
| One recruiter sends ACCEPT five times | One request 500 (`P2002` unique violation on `recruiter_decisions`) | 200 × 5 in every round, one match |
| One recruiter sends ACCEPT and DECLINE | Loser 500 (`P2002`) | One 200 and one 409 in every round |
| Malformed swipe id | 500 (PostgreSQL rejects the UUID) | 404, no query |

Database checks after the rounds: no duplicate `(swipe_id, recruiter_id)` in
`recruiter_decisions`, no duplicate `(candidate_id, recruiter_id, card_id)` in
`matches`, no accepted decision without its match, no match for a declined
decision. The data was consistent before the fix too; only the HTTP answer
was wrong. Fix: `src/backend/src/routes/recruiter.ts` retries the decision
once after a unique violation; tests in `tests/v2-routes.test.ts`.

Result: **pass** after the fix.

## 4. Retention cleanup (REQ-COMP-001, TC-COMP-001)

Acceptance criterion: "a cleanup run on synthetic data with shifted
timestamps deletes the inactive accounts, the CVs of ended matches and the old
reports, and nothing else."

Setup on a fresh seed: the seed's inactive candidate (last sign-in more than
12 months ago); one report moved to 13 months ago; CV files on two
applications, one of whose matches was then ended. The backend was started,
which runs the cleanup (`src/retention.ts`).

| Table or item | Before | After |
|---------------|--------|-------|
| `users` | 24 | 23 (the inactive candidate) |
| `candidate_profiles` | 10 | 9 |
| `candidate_tags` | 63 | 56 (that candidate's 7 tags) |
| `reports` | 2 | 1 (the 13-month-old report) |
| Applications with a CV | 2 | 1 (the ended match's CV cleared, file deleted) |
| Every other table | unchanged | unchanged |
| CV file of the active match | present | present |

Log: `"retention":{"accountsDeleted":1,"cvsRemoved":1,"reportsDeleted":1}`.

Result: **pass**.

## 5. Problems found

| # | Problem | Status |
|---|---------|--------|
| 1 | Concurrent decisions answered 500 (section 3) | Fixed |
| 2 | Malformed swipe id answered 500 | Fixed |
| 3 | **The backend does not start**, in Docker or with `npm run dev`: `dist/database.js` and `src/database.ts` import `node_modules/.generated/prisma/client.js`, but Prisma 7 generates only `.ts` files there, which `tsc` does not compile and Node loads as CommonJS. The seed works around it (`prisma/seed.ts`); the server does not. For the runs above the backend was started with a temporary `{"type":"module"}` file in that folder | Fixed: the client is now generated into `src/generated/prisma` (git-ignored), so `tsc` compiles it into `dist` and Node loads it as ESM; `/health` and `/ready` answer 200 in Docker |
