# AdoptAJob Project Backlog

This backlog replaces the initialization plan as the operational source for
remaining work. Items are grouped by dependency and include the responsible
contributor, deliverable and verification target.

## Ownership and attribution

| Area | Responsible contributor |
|---|---|
| Planning, architecture alignment and backend | Jean-Baptiste SIMON |
| Relational database and PostgreSQL migrations | Alba (Qiu Runxiao) |
| Matching research, algorithm evaluation and Python service | Nils Förg |
| Native Android/Kotlin and Jetpack Compose implementation | Peter (Shek) |
| Neo4j graph model and graph implementation | Levis Bangoh |
| PostgreSQL-to-Neo4j harmonization and deduplication | Alba and Levis |

Responsible contributor means the person accountable for delivering or
coordinating the item. Commit authors and review evidence remain recorded by
Git.

## Status values

- **Done:** evidence exists in the repository and has been reviewed.
- **In progress:** implementation or review has started.
- **Planned:** dependency is known and work has not started.
- **Blocked:** work cannot proceed until the stated dependency is resolved.

## Current implementation snapshot (2026-12-16)

The repository has progressed beyond the W6 scaffold and V0 baseline. V2
backend routes, the Python matching integration, Neo4j projection
configuration, manual-test procedure and backend CI are present in the
working tree. Static validation and backend tests pass, but Docker Compose
and Android end-to-end execution have not been verified. Do not equate source
presence or route tests with a demonstrated V2 application.

The current backend coverage is 42.93% of lines against the SRS 60% target.
Backend CI checks only the Node backend and OpenAPI; Python matching-service
and Android jobs remain outstanding. Python `requirements.txt` is unpinned
and no Python lockfile is present, so REQ-BUILD-001 is not satisfied for that
component. SRS Appendix B issues 5, 8, 9, 10, 11,
12 and 13 remain open or partially resolved; issue 8's activity event is
decided, but its cleanup process and exemptions are not.

## Initialization plan status

| Original commit | Current status | Current evidence or next action |
|---|---|---|
| 01 - Repository skeleton | Done | Repository structure, ignore rules and placeholders are committed. |
| 02 - Root README | Done | `README.md` is committed and points to the current project records. |
| 03 - Contribution workflow | Done | `CONTRIBUTING.md` and the pull-request template are committed. |
| 04 - Project plan and Gantt | Done | `plans/PROJECT_PLAN.md` records the as-executed W3-W15 schedule with a Gantt chart (`plans/gantt.png`). |
| 05 - Architecture and OpenAPI skeleton | Partial | OpenAPI v2 lints; reconcile the dated SAD v1.6 review draft with the selected V2 SHA and current runtime. |
| 06 - Database schema, migration and Compose | Implemented; live migration pending | Prisma schema, V2 migrations and services are present; apply them to a clean disposable database. |
| 07 - Backend scaffold and routes | Implemented; live E2E pending | Fastify foundation and V2 routes/tests are present; follow `tests/manual/MANUAL_V2_TEST.md`. |
| 08 - Matching-service scaffold | Implemented; live integration pending | Python/FastAPI ranking and graph-sync sources are present; verify in Compose. |
| 09 - Synthetic seed generator | Implemented; runtime execution pending | Prisma seed generator and tests are present; verify its 10-company/50-job-card/10-candidate output locally. |
| 10 - Native Android shell | Implemented for V0; V2 integration pending | Kotlin/Compose project exists; verify the V2 workflow with Peter. |
| 11 - GitHub Actions CI | Partial | Backend/OpenAPI workflow exists; add matching-service and Android checks. |
| 12 - Testing and traceability skeleton | Partial | V2 manual procedure and backend tests exist; add requirement-linked `TC-<REQ ID>-<n>` cases and report artifacts. |
| 13 - Worklogs and weekly report | In progress | Worklog updated with V2 implementation and validation; team weekly reporting remains. |

## Completed work

| ID | Task | Responsible | Status | Evidence |
|---|---|---|---|---|
| REPO-001 | Establish repository structure and ignore rules | Jean-Baptiste | Done | `.gitignore`, `.env.example`, repository folders |
| REPO-002 | Document project scope and local workflow | Jean-Baptiste | Done | `README.md` |
| REPO-003 | Document contribution and review workflow | Jean-Baptiste | Done | `CONTRIBUTING.md`, `.github/` |
| DB-001 | Start PostgreSQL locally with Docker Compose | Alba (Qiu Runxiao) | Done | `docker-compose.yml` |
| DB-002 | Define the Prisma relational schema | Alba (Qiu Runxiao) | Done | `src/backend/prisma/schema.prisma` |
| DB-003 | Add the initial PostgreSQL migration | Alba (Qiu Runxiao) | Done | `src/backend/prisma/migrations/` |
| DB-004 | Document the relational model and constraints | Alba (Qiu Runxiao) | Done | `docs/design/database.md` |
| DB-005 | Produce the database UML source and image | Alba (Qiu Runxiao) | Done | `docs/design/database-uml.mmd`, `.png` |
| DB-006 | Add deterministic synthetic mock fixtures | Alba (Qiu Runxiao) | Done | `tests/fixtures/synthetic/mock-data.sql` |
| ARCH-001 | Align architecture with PostgreSQL and Neo4j responsibilities | Jean-Baptiste SIMON | Done | `docs/design/Architecture_Design.md` |
| REQ-001 | Record candidate-only swiping and recruiter acceptance | Jean-Baptiste SIMON | Done | `docs/requirements/SRS.md` |

## Planning and architecture

| ID | Task | Responsible | Dependency | Deliverable | Status |
|---|---|---|---|---|---|
| PLAN-001 | Populate this changelog from verified Git history | Jean-Baptiste SIMON | Git history | `plans/CHANGELOG.md` | Done |
| PLAN-002 | Maintain this backlog as the current work source | Jean-Baptiste SIMON | None | `plans/BACKLOG.md` | Done |
| PLAN-003 | Define detailed project schedule and verb-based Mermaid Gantt | Jean-Baptiste SIMON | ARCH-001, API-001 | `plans/PROJECT_PLAN.md` | Planned |
| ARCH-002 | Validate the architecture document with all owners | Jean-Baptiste SIMON | ARCH-001 | Review evidence | Planned |
| ARCH-003 | Define the canonical PostgreSQL-to-Neo4j data mapping | Alba, Levis | DB-002 | Mapping document or design section | Documented; live mapping verification pending |
| ARCH-004 | Define graph freshness, retry, deletion and reconciliation policy | Alba, Levis | ARCH-003 | Design decision | Defined in SRS; execution acceptance pending |
| API-001 | Create the OpenAPI 3 baseline | Jean-Baptiste SIMON | ARCH-001 | `docs/design/openapi.yaml` | Done |
| API-002 | Validate public/mobile and internal/matching contracts | Jean-Baptiste SIMON, Peter, Nils | API-001 | Validator output and review evidence | V2 contract linted; Android parity review pending |

## Backend work

| ID | Task | Responsible | Dependency | Deliverable | Status |
|---|---|---|---|---|---|
| BACKEND-001 | Scaffold the Fastify TypeScript application | Jean-Baptiste SIMON | API-001, DB-002 | `src/backend/src/` and scripts | Done |
| BACKEND-002 | Implement `GET /health` and readiness checks | Jean-Baptiste SIMON | BACKEND-001 | Backend health routes and tests | Done |
| BACKEND-003 | Implement request ID generation and propagation | Jean-Baptiste SIMON | BACKEND-001 | Request-ID hook and tests | Done |
| BACKEND-004 | Implement the `{code,message}` error contract | Jean-Baptiste SIMON | BACKEND-001, API-001 | Error handler and contract tests | Done |
| BACKEND-005 | Implement authentication and authorization boundaries | Jean-Baptiste SIMON | BACKEND-002, DB-002 | Auth routes, JWT/session boundary and tests | Done |
| BACKEND-006 | Implement recruiter company and card routes | Jean-Baptiste SIMON | BACKEND-005, API-002 | Protected card endpoints and tests | Done |
| BACKEND-007 | Implement candidate feed and idempotent swipes | Jean-Baptiste SIMON | BACKEND-005, MATCH-002 | Feed/swipe routes and persistence tests | Done |
| BACKEND-008 | Integrate the backend with the matching service | Jean-Baptiste SIMON | BACKEND-007, MATCH-001, API-002 | Internal client, timeout and fallback tests | Done |
| BACKEND-009 | Add backend quality scripts, coverage reporting and component README | Jean-Baptiste SIMON | BACKEND-001 | `src/backend/package.json`, coverage config and README | Done; 60% target not met |
| BACKEND-010 | Implement V2 account, company, invitation and card lifecycle routes | Jean-Baptiste SIMON | BACKEND-005, BACKEND-006 | V2 routes and focused tests | Implemented; live E2E pending |
| BACKEND-011 | Persist recruiter-specific decisions and update notification/sign-in/match checkpoints | Jean-Baptiste SIMON | BACKEND-007 | `recruiter_decisions`, `interests_seen_at`, `matches_seen_at`, `last_sign_in_at` | Implemented; live migration pending |
| BACKEND-012 | Implement V2 chat, applications/CV, unmatch, reports and personal-data export | Jean-Baptiste SIMON | BACKEND-005, BACKEND-008 | V2 routes, local-demo CV storage and tests | Implemented with documented SRS issue 9/10 limits; live E2E pending |
| BACKEND-013 | Reconcile V2 API contract, OpenAPI and manual test procedure | Jean-Baptiste SIMON | BACKEND-010..012 | `docs/design/API_CONTRACT.md`, `docs/design/openapi.yaml`, `tests/manual/MANUAL_V2_TEST.md` | Implemented; Android parity review pending |
| BACKEND-014 | Add backend CI and locked dependency security checks | Jean-Baptiste SIMON | BACKEND-009 | `.github/workflows/backend-ci.yml` | Backend/OpenAPI checks implemented; whole-repository CI pending |

## Matching, graph and data pipeline

| ID | Task | Responsible | Dependency | Deliverable | Status |
|---|---|---|---|---|---|
| MATCH-001 | Select semantic similarity and document evaluation criteria | Nils | DB-002, ARCH-003 | SRS Appendix B issue 2 and matching-service code | In progress; algorithm selected, comparative evaluation evidence pending |
| MATCH-002 | Define the internal ranking request/response contract | Nils, Jean-Baptiste | API-001, MATCH-001 | OpenAPI contract and provider/consumer tests | Implemented; live integration pending |
| MATCH-003 | Implement the Python/FastAPI matching service | Nils | MATCH-002 | `src/matching-service/` | Implemented; CI/live verification pending |
| MATCH-004 | Implement semantic baseline, cold start and fallback behavior | Nils | MATCH-003 | Ranking strategy and tests | Implemented; runtime verification pending |
| GRAPH-001 | Implement Neo4j graph model and constraints | Levis | ARCH-003 | Neo4j graph-sync sources and Compose service | Implemented in source/config; live verification pending |
| GRAPH-002 | Implement PostgreSQL-to-Neo4j synchronization and reconciliation | Alba, Levis, Nils | GRAPH-001, ARCH-004 | `src/matching-service/graph_sync/` | Implemented in source; forced-failure acceptance test pending |
| GRAPH-003 | Integrate graph relationships into selected ranking algorithm | Nils, Levis | MATCH-001, GRAPH-002 | Matching-service Neo4j lookup and fallback | Implemented in source/tests; live integration pending |
| GRAPH-004 | Verify graph minimization and deletion behavior | Levis, Alba | GRAPH-002 | Privacy, deletion, retry and reconciliation evidence | In progress; Compose acceptance evidence pending |

## Mobile and POC

| ID | Task | Responsible | Dependency | Deliverable | Status |
|---|---|---|---|---|---|
| MOBILE-001 | Produce the mobile UI prototype | Peter (Shek) | API-001 | Approved Android prototype | Implemented for V0 |
| MOBILE-002 | Maintain the Kotlin/Jetpack Compose Android shell | Peter (Shek) | MOBILE-001, API-002 | `src/mobile/AdoptAJob/` | Implemented for V0 |
| MOBILE-003 | Connect V2 account, company, card, chat and application workflows | Peter, Jean-Baptiste | BACKEND-010..013 | Android/backend API parity | Planned |
| MOBILE-004 | Validate accessible controls and Android behavior | Peter | MOBILE-002 | Manual test evidence | V0 evidence exists; V2 regression pending |
| POC-001 | Load cards and persist twenty candidate swipes locally | Peter, Jean-Baptiste, Alba | BACKEND-007, MOBILE-003, DB-003 | `TC-POC-001` evidence | Planned |

## Seed, quality and records

| ID | Task | Responsible | Dependency | Deliverable | Status |
|---|---|---|---|---|---|
| SEED-001 | Generate synthetic companies, cards, candidates and graph patterns | Alba, Nils | DB-003, GRAPH-002 | Prisma seed and graph-sync fixtures | Implemented; verify against a fresh local stack |
| TEST-001 | Create SRS traceability and requirement-linked test cases | Jean-Baptiste SIMON, Nils | API-001 | `docs/testing/`, `tests/traceability.csv`, `TC-<REQ ID>-<n>` | In progress; manual V2 guide exists, traceability map remains |
| TEST-002 | Reach backend unit/integration coverage of at least 60% | Jean-Baptiste SIMON | BACKEND-001 | Backend coverage report | In progress; 42.93% line coverage |
| TEST-003 | Add matching and graph tests with 60% coverage | Nils, Levis | MATCH-003, GRAPH-002 | Matching test report | In progress; tests exist, not run here, coverage evidence pending |
| CI-001 | Add backend GitHub Actions for locked install, typecheck, tests and OpenAPI | Jean-Baptiste SIMON | BACKEND-009 | `.github/workflows/backend-ci.yml` | Implemented for backend; Python/Android jobs remain |
| CI-002 | Pin/lock Python dependencies and add matching-service/Android CI checks | Nils, Peter | TEST-003 | Python lockfile and component workflows | Planned |
| RECORD-001 | Record actual individual hours and work evidence | All members | None | `worklogs/individual/` | In progress |
| RECORD-002 | Record meetings and approved meeting photographs | All members | Team consent | `assets/meetings/`, worklog entries | Planned |

## Remaining requirements and review gates

1. **SRS Appendix B #5:** Agree which candidate background fields recruiters
   may see and when access ends after decline, unmatch or account deletion.
2. **SRS Appendix B #8:** Define and implement inactivity cleanup and
   exemptions; last successful sign-in is the chosen activity timestamp.
3. **SRS Appendix B #9:** Agree complete personal-data export scope; current
   export omits CV bytes, reports and other-party messages.
4. **SRS Appendix B #10:** Approve upload scanning/storage risk and production
   download policy; filesystem CV storage is local-demo-only.
5. **SRS Appendix B #11:** Reconcile iteration acceptance criteria with the
   V2 implementation and approved MVP scope.
6. **SRS Appendix B #12:** Agree formatter/linter and expand CI to matching
   and Android; backend workflow currently covers only Node and OpenAPI.
7. **SRS Appendix B #13:** Record POC execution evidence and a revised
   schedule; the manual V2 flow has not been run against Docker/Android.
8. **Release gate:** Select a release SHA and update Peter's SAD review draft
   to match V2 API v2.0.0, current Python/Neo4j sources and the
   `recruiter_decisions` model. Keep unresolved live gates open.

## V2 validation evidence (2026-12-16)

- `npm run test:coverage`: 55 tests pass; line coverage is **42.93%**, below
  the SRS threshold of 60%.
- `npm run typecheck`, `npm run build`, and `npm run db:validate`: pass.
- `npm audit` and `npm audit --omit=dev`: zero vulnerabilities reported.
- `npx --yes @redocly/cli lint docs/design/openapi.yaml`: passes with one
  expected localhost-server warning.
- Checks above used Node.js `v26.15.0` and npm `11.21.3`. The package engine
  requires Node.js `>=22.12 <23`; rerun on Node 22 before release.
- Docker and `nvm` are not installed/available in this environment.
  Compose/migration/seed/Android E2E therefore remain unverified. Follow
  `tests/manual/MANUAL_V2_TEST.md` on a Node 22 and Docker Desktop machine.
