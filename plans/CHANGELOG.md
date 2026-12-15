# AdoptAJob Project Changelog

This changelog records repository milestones and the decisions that changed
the implementation direction. It is maintained in English because project
documentation and commit messages use English.

## Attribution policy

The **Responsible contributor** field records the person responsible for the
work area or documentation update. Git commit authors and timestamps remain
the authoritative evidence of who created each commit. This distinction keeps
the project attribution accurate and auditable.

Jean-Baptiste SIMON is the responsible contributor for the backend,
backend integration, architecture alignment and the planning documents
(`plans/CHANGELOG.md` and `plans/BACKLOG.md`).

## Implemented milestones

### Repository foundation

- **Responsible contributor:** Jean-Baptiste SIMON
- **Status:** Completed
- **Evidence:** `.gitignore`, `.env.example`, repository folders and
  documentation placeholders
- **Change:** Established the required repository structure, local secret
  exclusions, synthetic-data policy and document-review workflow.

### Project documentation baseline

- **Responsible contributors:** Jean-Baptiste SIMON for the
  planning/architecture alignment; team members for their reviewed documents
- **Status:** Completed
- **Evidence:** `README.md`, `CONTRIBUTING.md`,
  `.github/pull_request_template.md`
- **Change:** Documented project scope, local-only POC constraints, contribution
  rules, review process, technology direction and team responsibilities.

### PostgreSQL foundation

- **Responsible contributor:** Alba (Qiu Runxiao)
- **Status:** Completed
- **Evidence:** `docker-compose.yml`,
  `src/backend/prisma/schema.prisma`,
  `src/backend/prisma/migrations/`,
  `src/backend/prisma.config.ts`,
  `src/backend/package.json`,
  `src/backend/package-lock.json`
- **Change:** Added PostgreSQL Compose setup, Prisma configuration, the initial
  relational schema and its first migration.

### Database design documentation

- **Responsible contributors:** Alba (PostgreSQL) and Levis (Neo4j boundary)
- **Status:** Completed as a design baseline
- **Evidence:** `docs/design/database.md`,
  `docs/design/database-uml.mmd`, `docs/design/database-uml.png`
- **Change:** Documented relational entities, constraints, privacy deletion
  behavior, the minimized Neo4j projection and the proposed harmonization
  boundary.

### Neo4j architecture alignment

- **Responsible contributors:** Jean-Baptiste SIMON for the
  architecture documentation; Levis for the graph responsibility; Alba for
  the relational boundary; Nils for matching ownership
- **Status:** Documentation and runtime foundations present; live verification pending
- **Evidence:** `docs/requirements/SRS.md`,
  `docs/design/Architecture_Design.md`, `docs/design/database.md`,
  `docker-compose.yml`, `src/matching-service/graph_sync/`, `README.md`,
  component READMEs
- **Change:** Confirmed PostgreSQL as relational source of truth, Neo4j as the
  matching graph projection, candidate-only swiping, recruiter acceptance, and
  the Alba/Levis harmonization responsibility. V2 includes Compose and
  graph-sync configuration, but live deletion/rebuild acceptance checks have
  not been run.

## Commit references for `main` and `dev`

### Historical branch snapshot at 2026-11-22

- At that time, `main` pointed to the latest Peter documentation commits and was ahead of
  `dev` on the SAD/API work. `dev` remains at its prior Android/seed/SRS
  baseline while the V0 integration implementation is in the working tree.
- No implementation commit is attributed to Claude or another agent-host
  session. Agent-host session entries are not project deliverables.
- The 2026-11-22 V0 conformity pass is not yet committed; the pending
  changes are recorded in this changelog and must be committed in small
  coherent batches before rebase/merge.

At the 2026-11-22 snapshot, `main` and `dev` both pointed to `ed246b4`. The
branches contained the history below, including database, architecture, SRS
and planning work. Agent-host session commits are omitted because they do not
represent project deliverables. The author and committer are kept separate
because some commits were authored by a teammate and committed by
Jean-Baptiste. This is historical information, not the current branch state.

| Milestone | Commit | Author | Committed by |
|---|---|---|---|
| Initial repository README | [`e7857e8`](https://github.com/bhsei/26A/commit/e7857e8cbedf845a8ce6e6f791f2aa2aafa9c3a0) | albaqiu | albaqiu |
| SRS v0.1 | [`5ce738a`](https://github.com/bhsei/26A/commit/5ce738afddb759bfbfea79610b6f0f2cd7f178d5) | albaqiu | Jean-Baptiste SIMON |
| Initialization plan | [`69014a7`](https://github.com/bhsei/26A/commit/69014a752f9321db2acbcc92dc02e1fef5b214c4) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Repository hygiene | [`c937657`](https://github.com/bhsei/26A/commit/c937657d473a5ff73a550ff838e9481b2c633174) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Repository skeleton | [`de71a2d`](https://github.com/bhsei/26A/commit/de71a2d7038736d298ef26d2523ef587fb7ec5a1) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Root README | [`4cf7548`](https://github.com/bhsei/26A/commit/4cf75486886a90e9639e6d6f6314633b60a27aa7) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Contribution workflow | [`4cdb4d4`](https://github.com/bhsei/26A/commit/4cdb4d4a305cf0a8b11ec7309d880cfcc5240839) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Architecture baseline | [`c6ad5bf`](https://github.com/bhsei/26A/commit/c6ad5bf1e948b1b41f1bf0d854d77c8520d8a133) | Peter Richard Shekidele | Jean-Baptiste SIMON |
| SRS v0.2 | [`22eebb4`](https://github.com/bhsei/26A/commit/22eebb4e03f13333f27d79c2c65317ae83f3b3b4) | albaqiu | Jean-Baptiste SIMON |
| Database foundation | [`bbed6fb`](https://github.com/bhsei/26A/commit/bbed6fbcdb27569d758121a190d4ae7c9b73015d) | albaqiu | Jean-Baptiste SIMON |
| Database design v0.1 | [`284a8cb`](https://github.com/bhsei/26A/commit/284a8cb36d6e047f91fd6f82e8830b5aab702f6d) | albaqiu | Jean-Baptiste SIMON |
| SRS v0.3 | [`c95e77a`](https://github.com/bhsei/26A/commit/c95e77a3cbeea1ff39156046eb57e506bee03d5c) | albaqiu | Jean-Baptiste SIMON |
| Synthetic data | [`671cb06`](https://github.com/bhsei/26A/commit/671cb06bc17f33adee21b4c83cefd11daf78a584) | albaqiu | Jean-Baptiste SIMON |
| Documentation ownership | [`b23e55f`](https://github.com/bhsei/26A/commit/b23e55f5be86bda0d1d43a16e40e57d7835f26b5) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Architecture alignment | [`1f1e6e3`](https://github.com/bhsei/26A/commit/1f1e6e3f5a2c0997494d3a3d0e4cf2b9fa0eb979) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Database architecture | [`7ef695d`](https://github.com/bhsei/26A/commit/7ef695d34955163a15ee8f4fb5c023c08ec8b6ac) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| SRS v0.4 | [`abc3608`](https://github.com/bhsei/26A/commit/abc3608dd0dd08b2b71732dabc67b35624064b15) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Planning records | [`bde8dac`](https://github.com/bhsei/26A/commit/bde8dac) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Documentation references | [`d941876`](https://github.com/bhsei/26A/commit/d941876) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| API contract | [`2aa078c`](https://github.com/bhsei/26A/commit/2aa078c) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Backend scaffold | [`e3d7fd3`](https://github.com/bhsei/26A/commit/e3d7fd3) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Project tracking | [`6132f1e`](https://github.com/bhsei/26A/commit/6132f1e) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Backend dependencies | [`f6d19ea`](https://github.com/bhsei/26A/commit/f6d19ea) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |
| Team B SRS peer review | [`ed246b4`](https://github.com/bhsei/26A/commit/ed246b4) | Jean-Baptiste SIMON | Jean-Baptiste SIMON |

The database documentation reference to `61ba7d3` is not present in the
visible project history and must not be treated as an authoritative commit
reference without local verification.

## Historical working-tree status (V0)

The planning-record replacement and reference updates were committed as
`bde8dac` and `d941876`. At the last V0-era verification, `dev` had no
uncommitted changes. This status predates the V2 work recorded below.

## Implemented backend batch

The following work is committed in `2aa078c`, `e3d7fd3`, `6132f1e` and
`f6d19ea`:

### API contract baseline

- **Responsible contributor:** Jean-Baptiste SIMON
- **Tasks:** API-001 and API-002 completed for the current contract baseline
- **Evidence:** `docs/design/openapi.yaml`
- **Change:** Defined the public REST contract for health, readiness,
  authentication, candidate profile/feed/swipes, recruiter cards and the
  internal matching rank endpoint. Standardized bearer authentication,
  request-ID and idempotency headers, error bodies, ranking scores and the
  one-second fallback boundary.

### Backend scaffold

- **Responsible contributor:** Jean-Baptiste SIMON
- **Task:** BACKEND-001 and BACKEND-009 completed for the current foundation
- **Evidence:** `src/backend/src/`, `src/backend/tests/app.test.ts`,
  `src/backend/tsconfig.json`, `src/backend/package.json`
- **Change:** Added the Fastify app factory, environment configuration,
  request-ID propagation, redacted logging, health/readiness routes and
  explicit `501 Not Implemented` boundaries for authentication and feed
  operations. Added initial tests without claiming business functionality.
- **Validation status:** `npm run typecheck`, `npm test` and `npm run build`
  passed after dependency installation. Redocly validates the contract; the
  remaining localhost warning is documented in the latest security entry.

### Worklog

- **Responsible contributor:** Jean-Baptiste SIMON
- **Evidence:** `worklogs/individual/jean-baptiste-simon.md`
- **Change:** Recorded the implementation evidence, the dependency setup and
  the later Team B SRS review. Preparation estimates remain labelled as
  estimates rather than measured hours.

### Proposed commits for this batch

Keep the implementation separate from planning records:

```text
W<N> - API contract; define public and internal OpenAPI boundaries
W<N> - Backend scaffold; add Fastify foundations and explicit route boundaries
W<N> - Project tracking; record API and backend progress and validation blockers
```

Those three implementation commits are already present in the history. The
latest validation and dependency-security work is proposed as the separate
three-commit batch below.

## OpenAPI validation and dependency security

- **Responsible contributor:** Jean-Baptiste SIMON
- **Status:** Completed
- **Evidence:** `docs/design/openapi.yaml`, `src/backend/package.json`,
  `src/backend/package-lock.json`
- **Change:** Added explicit public-operation security settings, health/readiness
  error responses, tag descriptions and the proposed MIT licence URL. Updated
  Fastify to `5.12.7` and constrained Ajv's vulnerable `fast-uri` transitive
  dependency to `3.1.9`.
- **Validation:** Redocly validation passes with one expected warning for the
  local `localhost` server URL. `npm run typecheck`, `npm test` (3 tests),
  `npm run build` and `npm audit --omit=dev` pass; the production audit reports
  zero vulnerabilities. The Node 22 engine warning remains because validation
  used Node 24.20.0.

## Proposed commit split for the current batch

```text
W<N> - API validation; complete OpenAPI lint compliance and security metadata
W<N> - Backend dependency security; update Fastify and pin the fixed Ajv URI parser
W<N> - Project tracking; record validation and dependency audit evidence
```

## MVP integration implementation

- **Responsible contributor:** Jean-Baptiste SIMON
- **Status:** Implemented in the working tree; live verification pending
- **Evidence:** `src/backend/src/`, `src/matching-service/src/`,
  `docs/design/openapi.yaml`, `docker-compose.yml`,
  `worklogs/individual/jean-baptiste-simon/jean-baptiste-simon.md`
- **Change:** Added JWT/scrypt authentication, candidate profile/feed/swipe
  routes, recruiter card and decision routes, match listing, matching-service
  ranking delegation with a 1-second timeout, and Compose containers for the
  backend and matching service. Aligned the OpenAPI contract with the Kotlin
  mobile routes and corrected the match uniqueness rule to permit one match
  per accepting recruiter.
- **Validation:** Backend typecheck/build and 26 Vitest tests pass; matching
  TypeScript build passes; Prisma schema validation and Redocly lint pass.
  Docker-based startup could not be run because Docker is unavailable in the
  current shell.

### SRS/SAD/API V0 conformity pass

- **Responsible contributor:** Jean-Baptiste SIMON
- **Status:** Implemented in the working tree; not yet committed
- **Evidence:** `docs/requirements/SRS.md`, `docs/design/SAD.md`,
  `docs/design/API_CONTRACT.md`, `docs/design/openapi.yaml`,
  `src/backend/`, `src/matching-service/`, `docker-compose.yml`
- **Change:** Reconciled registration and consent, 24-hour JWT expiry and
  logout revocation, lowercase/case-insensitive role input, standard error
  envelopes, candidate profile DTOs, feed source/scoring, swipe idempotency,
  recruiter card/match DTOs, internal API-key propagation and dependency
  readiness. Updated the Prisma consent/revocation/idempotency migration.
- **Validation:** 26 backend Vitest tests pass, backend typecheck/build pass,
  matching build passes, Prisma schema validates and `git diff --check` passes.
  Live Docker, migration, seed and Android flows remain to be executed.

## V2 backend implementation and validation (2026-12-16)

- **Responsible contributor:** Jean-Baptiste SIMON
- **Status:** Implemented in the working tree; not committed; live
  Compose/Android demonstration pending.
- **Evidence:** `src/backend/src/routes/`, `src/backend/prisma/`,
  `docs/design/API_CONTRACT.md`, `docs/design/openapi.yaml`,
  `tests/manual/MANUAL_V2_TEST.md`, `.github/workflows/backend-ci.yml`,
  `plans/BACKLOG.md` and the individual worklog.
- **Change:** Added account deletion/export; company creation and single-use
  invitation joining; recruiter card edit/publish/hide/delete; recruiter-owned
  decisions and notifications; `matches_seen_at` and `last_sign_in_at`;
  chat, unmatch, applications and local-demo PDF CV handling; reports; and
  backend tests. Prisma remains the PostgreSQL schema/migration owner; the
  matching service uses a read-only database role. CV bytes, reports and
  other participants' messages are not currently in the export; those scope
  decisions remain open in SRS Appendix B issues 9 and 10.
- **API/docs:** Brought the API contract and OpenAPI definition to V2,
  documented V2 routes and error/authorization behavior, expanded the account
  export schema, corrected the production base URL (no unimplemented `/v1`
  prefix), and wrote a step-by-step manual V2 test guide. Updated root and
  component README status/setup statements (including the matching-service
  setup instructions), the backlog and this changelog.
- **CI:** Added a backend workflow for locked Node 22 install, Prisma
  generation/validation, typecheck, tests/coverage, build and OpenAPI lint.
  Python matching-service and Android checks are not yet included.
- **Validation on 2026-12-16:** `npm run test:coverage` passed (55 tests;
  42.93% lines, below the SRS 60% requirement); `npm run typecheck`,
  `npm run build`, `npm run db:validate`, `npm audit` and
  `npm audit --omit=dev` passed. Redocly lint passed with one expected
  localhost-server warning. Validation used Node.js `v26.15.0` and npm
  `11.21.3`, although the backend requires Node `>=22.12 <23`; rerun on
  Node 22 before release.
- **Not verified:** Docker Compose is unavailable in this environment.
  Database migration/seed on a fresh stack, graph deletion synchronization,
  live API integration and Android V2 flows remain unexecuted. Python
  matching dependencies are not installed here, so its pytest suite was not
  run. The manual guide is prepared, not a test result.
- **SAD review:** Peter's `New SAD v1.6.md` is explicitly a 2026-11-26 draft
  and is not modified here. Its version/branch snapshot, planned-Neo4j
  description and shared-recruiter-decision defect register need reconciliation
  against the V2 API, graph-sync configuration and `recruiter_decisions`
  model. Keep Docker/Android acceptance gates open until evidence exists.
- **Current repository state:** Branch `dev`, HEAD `0e1c1e4`; V2 changes are
  uncommitted. No new commit IDs are claimed.

## Next milestones

- Run the V2 manual protocol on Node `>=22.12 <23` with Docker Desktop, a
  clean disposable database, synthetic seed data and an Android emulator.
- Raise backend line coverage from 42.93% to the SRS 60% target and add
  Python/Android CI checks.
- Reconcile the SAD v1.6 draft and Android API parity against a selected,
  immutable V2 release SHA.
- Resolve SRS Appendix B issues 5, 8, 9, 10, 11, 12 and 13 without silently
  changing requirements.
