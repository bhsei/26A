# Runxiao Qiu - Individual Worklog

## 2026-10-10

### Repository creation

- **Commit:** `e7857e8`
- **Work:** Created the project repository with its initial README.
- **Evidence:** `README.md`

## 2026-10-11

### SRS first complete version

- **Commit:** `5ce738a`
- **Work:** Wrote the first complete version of the Software Requirements
  Specification (v0.1).
- **Evidence:** `docs/requirements/SRS.md`

## 2026-10-16

### Database foundation

- **Tasks:** DB-001, DB-002, DB-003
- **Commit:** `bbed6fb`
- **Work:** Added the Docker Compose service for local PostgreSQL, defined the
  Prisma relational schema and created the initial migration.
- **Evidence:** `docker-compose.yml`, `src/backend/prisma/schema.prisma`,
  `src/backend/prisma/migrations/20261016045740_init/migration.sql`,
  `src/backend/README.md`

### Database design document

- **Tasks:** DB-004, DB-005
- **Commit:** `284a8cb`
- **Work:** Documented the PostgreSQL model and its constraints, the planned
  Neo4j graph, and produced the database UML source and image.
- **Evidence:** `docs/design/database.md`, `docs/design/database-uml.mmd`,
  `docs/design/database-uml.png`

### Synthetic mock data

- **Task:** DB-006
- **Commit:** `671cb06`
- **Work:** Added deterministic synthetic fixtures for local development and
  tests.
- **Evidence:** `tests/fixtures/synthetic/mock-data.sql`,
  `tests/fixtures/synthetic/README.md`

### SRS v0.2 and v0.3

- **Commits:** `22eebb4`, `c95e77a`
- **Work:** Adjusted the requirements (v0.2) and updated the SRS to adopt the
  Neo4j graph store for ranking (v0.3).
- **Evidence:** `docs/requirements/SRS.md`

## 2026-10-28

### SRS v0.5 and v0.6

- **Commits:** `4583777`, `dffce51`, `40484bb`
- **Work:** Removed REQ-CM-001 and closed the open issues (v0.5), corrected
  typos, and revised the SRS after reviewing it against the product (v0.6).
- **Evidence:** `docs/requirements/SRS.md`

## 2026-10-29

### SRS v0.7

- **Commit:** `58bc095`
- **Work:** Added rationales to the requirements and aligned them with the
  template format.
- **Evidence:** `docs/requirements/SRS.md`

## 2026-11-02

### Team C SRS peer review

- **Task:** RECORD-001
- **Work:** Reviewed Team C's SRS v1.1 and recorded 15 findings: one severe,
  eight moderate and six minor.
- **Evidence:** `worklogs/individual/runxiao-qiu/Team_C_SRS_Review_Report.md`
- **Review issue:** `https://github.com/bhsei/26C/issues/10`
- **Result:** Revision recommended before Team C uses its SRS as the baseline
  for the next development phase.

## 2026-11-04

### SRS v0.8 peer review corrections

- **Commit:** `8dd4f84`
- **Work:** Checked the Group F (8 findings) and Team E (13 findings) reviews
  of SRS v0.7 against the SRS and applied the corrections that needed no team
  decision: REQ-SEC-004 raised to Must, privacy notice contents extended in
  REQ-COMP-001, measurable acceptance criteria for REQ-MAINT-002, REQ-OBS-003,
  REQ-REL-002, REQ-SEC-006, REQ-ML-004 and others, proxy review and scope
  limits for fairness and ranking, and versioned design references.
- **Evidence:** `docs/requirements/SRS.md`
- **Review issues:** `https://github.com/bhsei/26A/issues/1`,
  `https://github.com/bhsei/26A/issues/2`

### SRS v0.8 team decisions after peer review

- **Commit:** `4553fdf`
- **Work:** Recorded the team decisions on the reviews: only Job Cards create
  matches, each accepting recruiter gets a separate match and chat, and
  applications are for the match's Job Card (F-04); split REQ-FUNC-003 into
  company creation (Must) and the new REQ-FUNC-025 invitation code (Should)
  (F-03); opened Appendix B issues 5 to 13 for the findings still to be
  decided.
- **Evidence:** `docs/requirements/SRS.md`
- **Review issues:** `https://github.com/bhsei/26A/issues/1`,
  `https://github.com/bhsei/26A/issues/2`

## 2026-11-10

### MVP schema alignment with SRS v0.8

- **Commit:** `04d9eb9`
- **Work:** Checked every data-related requirement of SRS v0.8 against the
  PostgreSQL schema and added one migration for the MVP gaps: green and red
  flags became swipe actions so each card gets exactly one swipe
  (REQ-FUNC-011, 014, 015), likes on Company Cards carry no recruiter decision
  (REQ-FUNC-012), Job Cards require a location and contract type
  (REQ-FUNC-008), new `invitation_codes` table (REQ-FUNC-025), cards are
  soft-deleted with a `DELETED` status so matches stay visible (REQ-FUNC-009),
  and only recruiters can belong to a company (REQ-FUNC-003). Updated the mock
  data to the new schema. Verified the migrations on a fresh database and
  tested every new constraint with valid and invalid rows.
- **Evidence:** `src/backend/prisma/schema.prisma`,
  `src/backend/prisma/migrations/20261110042731_mvp_schema_alignment/migration.sql`,
  `tests/fixtures/synthetic/mock-data.sql`,
  `tests/fixtures/synthetic/README.md`

### Database design v0.2 and UML

- **Commit:** `ee833f8`
- **Work:** Updated the database design document to v0.2 with the new tables,
  modelling decisions, integrity rules and indexes, and recorded the gaps that
  need backend decisions as open issues 7 to 12 (token revocation, deleted
  accounts in matches, inactivity, age confirmation, one match per recruiter,
  notification state). Redrew the UML diagram with every column, one line per
  foreign key and all enumerations.
- **Evidence:** `docs/design/database.md`, `docs/design/database-uml.mmd`,
  `docs/design/database-uml.png`

### Synthetic seed data

- **Task:** SEED-001
- **Commit:** `3df0545`
- **Work:** Added `npm run db:seed`, a repeatable generator of synthetic demo
  data (REQ-INST-002, REQ-ML-005). By default it creates 10 companies in 5
  sectors, 14 recruiters, invitation codes, 10 candidates (including a demo
  account and a cold-start account for REQ-ML-002), 50 published Job Cards
  plus one Company Card per company, draft, unpublished and deleted cards, and
  swipes of all four actions. `--cards 1000` produces the load-test size for
  REQ-PERF-001. Added 23 tests that check the sizes, the demo feed
  (TC-INST-002), repeatability and the database rules without a database.
- **Evidence:** `src/backend/prisma/seed.ts`, `src/backend/prisma/seed/`,
  `src/backend/tests/seed.test.ts`, `src/backend/README.md` (Seed data)
- **Result:** The default seed loads in about 1 s and the 1,000-card seed in
  about 3 s; typecheck and all 26 backend tests pass.

## 2026-11-18

### SRS v1.0 and database design v0.4

- **Commit:** `960f78f`
- **Work:** Defined how deleted accounts leave the Neo4j graph even when
  rebuilds fail (REQ-ML-008), removed the company sector from the graph
  (REQ-COMP-004) and closed SRS open issue 7. Aligned the graph section of the
  database design with these decisions.
- **Evidence:** `docs/requirements/SRS.md`, `docs/design/database.md`

## 2026-11-24

### Database design v0.5

- **Commit:** `836d8da`
- **Work:** Documented Jean-Baptiste's migration
  `20261121180737_match_per_recruiter` (one match per accepting recruiter,
  consent flags, idempotent swipes and revoked tokens) and updated the UML
  diagram and the open issues.
- **Evidence:** `docs/design/database.md`, `docs/design/database-uml.mmd`,
  `docs/design/database-uml.png`

## 2026-11-30

### Team F SAD peer review

- **Work:** Reviewed Team F's Architecture and Design Description v1.0
  (`docs/design/design.md`, commit `c6d7e5d`) and recorded 14 findings: one
  severe, eight moderate and five minor. The severe finding is that the owner
  who records a damage charge can also resolve the borrower's dispute of it.
- **Evidence:** `worklogs/individual/runxiao-qiu/Team_F_SAD_Review_Report.md`
- **Review issue:** `https://github.com/bhsei/26F/issues/11`
- **Result:** Revision recommended before Team F uses the document as the
  baseline for further development, testing and the final demonstration.

## 2026-12-03

### Database corrections from the SAD peer reviews

- **Commit:** `db041b0`
- **Work:** Added the `recruiter_decisions` table so each recruiter decides
  independently (REQ-FUNC-017), kept matches when one party deletes their
  account (REQ-FUNC-004) and added a read-only database role for the matching
  service. Updated the database design to v0.6.
- **Evidence:** `src/backend/prisma/schema.prisma`,
  `src/backend/prisma/migrations/`, `docs/design/database.md`,
  `src/backend/README.md`
- **Review issue:** `https://github.com/bhsei/26A/issues/4`
- **Result:** The migrations work on an empty and on a populated database;
  typecheck and all 26 backend tests pass. The recruiter and account-deletion
  routes still have to use the new schema.

### Neo4j sync and match indicator

- **Commit:** `af02e94`
- **Work:** Adapted Levis's draft into the PostgreSQL-to-Neo4j sync script
  (REQ-ML-008) and added `users.matches_seen_at` for the match indicator
  (REQ-FUNC-018). Updated the database design to v0.7.
- **Evidence:** `src/matching-service/graph_sync/`,
  `src/backend/prisma/migrations/20261203080000_matches_seen_at/migration.sql`,
  `docs/design/database.md`
- **Result:** Tested with Neo4j 5.26 and up to 1,000 Job Cards: counts match
  PostgreSQL, deleted candidates leave the graph even when every rebuild fails,
  and the previous graph survives Neo4j stopping during a rebuild. Neo4j is not
  in Docker Compose yet.

### SRS v1.1

- **Commit:** `da3bce1`
- **Work:** Applied corrections from Team B's SAD review: independent recruiter
  decisions (REQ-FUNC-016, REQ-FUNC-017), error codes 400 and 422
  (REQ-INT-007), inactivity measured by the last successful sign-in
  (REQ-COMP-001), Kotlin and Jetpack Compose as the mobile technology, and iOS
  out of scope (REQ-PORT-001).
- **Evidence:** `docs/requirements/SRS.md`, `docs/design/database.md`
- **Review issue:** `https://github.com/bhsei/26A/issues/4`

## 2026-12-07

### Read-only database access for the matching service

- **Commit:** `8d4c40d`
- **Work:** Connected the matching service to PostgreSQL as the
  `matching_readonly` role (Team B SAD review A-21), with a script that gives
  the role its password from `MATCHING_DB_PASSWORD`. Replaced the Node
  healthcheck of the matching container with a Python one (Finding 6), since
  the image has no Node. Follows up Nils's matching-service fixes (`15de5c9`).
- **Evidence:** `docker-compose.yml`, `docker/postgres-init/10-matching-readonly.sh`,
  `.env.example`, `src/backend/README.md`, `src/matching-service/README.md`
- **Result:** Compose configuration validates; in a separate test database
  the script runs on first start and again by hand, and `matching_readonly`
  can sign in. Seed script checked against REQ-INST-002 (seed data) on the
  current migrations: default and 1,000-card runs give the required counts.

### Neo4j in Docker Compose

- **Commit:** `39bbe5a`
- **Work:** Added the `neo4j` service (Neo4j 5.26 Community) to Docker Compose,
  based on Levis's draft, with its data volume, memory limits, healthcheck and
  `.env` settings. Updated the database design to v0.8.
- **Evidence:** `docker-compose.yml`, `.env.example`, `docs/design/database.md`,
  `src/matching-service/graph_sync/README.md`
- **Result:** In a separate Compose stack, Neo4j became healthy and
  `graph_sync.py`, signed in as `matching_readonly`, copied the seeded data
  with counts matching PostgreSQL. Running the sync on a schedule is still
  pending.

## 2026-12-10

### Neo4j v0.4 integration

- **Commit:** `fa8d574`
- **Work:** Merged the useful parts of Levis's v0.4 draft into the graph sync
  (configuration check, role logging, tag labels, text ids) and added his
  ranking queries, graph design and validation notes to the repository.
- **Evidence:** `src/matching-service/graph_sync/`,
  `docs/design/neo4j-graph.md`, `docs/testing/NEO4J_GRAPH_TEST.md`
- **Result:** In a separate Compose stack the sync copied the seed data with
  matching counts, a second run changed nothing, and a deleted candidate left
  the graph while every rebuild was forced to fail.

### Scheduled graph sync

- **Commit:** `a5e9776`
- **Work:** Added the `graph-sync` Compose service, which runs the sync every
  5 minutes (REQ-ML-008), closing database open issue 4.
- **Evidence:** `docker-compose.yml`,
  `src/matching-service/graph_sync/Dockerfile`, `docs/design/database.md`
- **Result:** Two automatic runs in Docker both matched PostgreSQL. The
  interval is to be confirmed with Nils.

### Inactivity date, token cleanup and SRS v1.2

- **Work:** Added `users.last_sign_in_at` for the 12-month inactivity rule
  (REQ-COMP-001), set at registration and at every login; expired
  `revoked_tokens` rows are now deleted at sign-out (REQ-SEC-002). Updated the
  database design to v0.9 and the SRS to v1.2: the ranking is described as
  the semantic similarity, and Appendix B issue 6 is closed.
- **Evidence:** `src/backend/prisma/migrations/20261210063305_last_sign_in_at/`,
  `src/backend/src/routes/auth.ts`, `docs/design/database.md`,
  `docs/requirements/SRS.md`
- **Result:** Typecheck and all 26 backend tests pass. Against the local
  database a login updated `last_sign_in_at` (a wrong password did not), and
  a sign-out removed the expired row while the signed-out token was refused.

## 2026-12-22

### Database design v1.0

- **Commit:** `4489169`
- **Work:** Brought the database documentation up to date with the 16 Dec
  schema and code: `users.interests_seen_at`, recruiter decisions stored only
  in `recruiter_decisions`, account deletion as implemented by
  `DELETE /account`, and the Neo4j score now used in ranking. Updated the UML
  diagram, the Neo4j design (v0.5) and the mock fixture, which no longer
  loaded after `swipes.decision` was dropped.
- **Evidence:** `docs/design/database.md`, `docs/design/database-uml.mmd`,
  `docs/design/database-uml.png`, `docs/design/neo4j-graph.md`,
  `tests/fixtures/synthetic/mock-data.sql`
- **Result:** The fixture loads on a freshly migrated database; open issues
  7, 8, 11 and 12 closed.

### Database verification, retention cleanup and decision race fix

- **Work:** Verified the database release gates on PostgreSQL 16 in a
  separate Compose stack: clean migration with no drift from the schema, seed,
  graph sync with forced rebuild failures, and concurrent recruiter
  decisions. Fixed the 500 answers on concurrent and malformed decision
  requests. Implemented the REQ-COMP-001 retention cleanup in the backend
  (inactive accounts, CVs of ended matches, old reports), reusing the account
  deletion code.
- **Evidence:** `docs/testing/DATABASE_VERIFICATION.md`,
  `src/backend/src/retention.ts`, `src/backend/src/account-deletion.ts`,
  `src/backend/src/routes/recruiter.ts`, `src/backend/tests/retention.test.ts`,
  `src/backend/tests/v2-routes.test.ts`
- **Result:** All checks pass and 60 backend tests pass. Found that the
  backend cannot start because the generated Prisma client is not compiled;
  to decide with the team.
