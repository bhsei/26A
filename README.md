# AdoptAJob

Team A's mobile job-matching proof of concept for the Software Engineering
course. AdoptAJob applies a swipe-based interaction to hiring: recruiters
publish company and job cards, candidates build a profile progressively from
their background and feedback, and a recruiter accepts or declines a candidate
who liked a card.

Repository: `bhsei/26A`

## What works

The repository contains implementation and local configuration for the V2
backend stack: Fastify API, PostgreSQL/Prisma, the Python matching service,
Neo4j graph projection and Docker Compose orchestration. Backend routes cover authentication, candidate
feed and swipes, recruiter companies/cards/decisions, matches, chat,
applications/CV, reports, account export and deletion. The API has focused
automated tests; see [backend validation](src/backend/README.md).

The services have not yet been verified as a complete live Docker-to-Android
demonstration. Route presence and unit tests are not proof that the V2 mobile
flow or fresh-machine setup passes.

## What is deliberately unfinished

- The mobile client is native Android/Kotlin; end-to-end integration of the
  newly added V2 backend routes has not been demonstrated.
- A complete local run still requires Node.js `>=22.12 <23` and Docker Desktop.
- SRS Appendix B issues 9 (export scope) and 10 (production file-upload
  security/storage) remain open. Local CV storage is only for synthetic demo
  files and is not a production decision.
- This repository is not production-ready and has no remote deployment.

The proof of concept is local-only. Do not treat this repository as a
production service or as a place to store real candidate, recruiter or company
data.

## Product scope

### Initial scope

- candidate and recruiter accounts;
- optional candidate onboarding;
- recruiter company and job cards;
- candidate feed with Like and Pass actions;
- accessible button alternatives to swipe gestures;
- progressive ranking inputs and later green/red flag behavior;
- recruiter review and acceptance of interested candidates.

Only candidates swipe. For the current POC assumption, a match is created
after a candidate likes a card and the recruiter accepts. Recruiter-side
candidate swiping is out of scope.

### Out of scope

Payments, premium plans, a web client, video interviews, external job-board
integrations, push notifications outside the app, recruiter analytics
dashboards and multi-language UI are not part of this initialization.

## Technology and service map

| Component | Planned technology | Responsibility |
|---|---|---|
| Mobile app | Kotlin and Jetpack Compose | Native Android client |
| Backend API | Node.js, Fastify, TypeScript and Prisma | REST/JSON API, authentication, authorization and schema migrations |
| Relational database | PostgreSQL 16 | Accounts, companies, cards and application source data |
| Matching service | Python, FastAPI and the selected ranking libraries | Ranking API and graph projection synchronization |
| Graph database | Neo4j Community 5.26 | Derived graph projection used by matching; PostgreSQL remains canonical |
| Local orchestration | Docker Compose | Local database and service startup |

The backend is the single owner of the PostgreSQL schema and migrations. The
backend writes application data to PostgreSQL and calls the matching service.
The matching service reads through the read-only PostgreSQL role and projects
only approved, minimized data into Neo4j. PostgreSQL remains the canonical
source of truth; graph synchronization must not write application records back
to PostgreSQL.

## Prerequisites

The local V2 stack requires:

1. Git.
2. Docker Desktop with Docker Compose.
3. Node.js `>=22.12 <23` and npm to run the synthetic seed script and backend tooling.
4. Python 3.12 and pip for matching-service development (dependencies are
   listed in `src/matching-service/requirements.txt`).
5. An Android 10+ emulator or device for mobile testing.
6. Neo4j Community is started by Compose for graph synchronization.

The manual V2 test guide documents the complete local setup and test sequence.

## Quick start

### Local V2 services

```powershell
Copy-Item .env.example .env
# Edit .env and replace each placeholder with a random local-only value.
docker compose up --build -d
docker compose ps
Invoke-RestMethod http://localhost:3000/health
Invoke-RestMethod http://localhost:3000/ready
```

Compose starts PostgreSQL, Neo4j, the matching service, graph-sync and the
backend. The backend container applies committed Prisma migrations at startup.
Load synthetic data from a separate PowerShell window using Node.js 22:

```powershell
Push-Location src/backend
npm ci
npm run db:seed
Pop-Location
```

See the [V2 manual test guide](tests/manual/MANUAL_V2_TEST.md) before trying
the new account, recruiter, card, matching and application flows. Do not use
real candidate data or CVs.

## Environment and data policy

- Never commit `.env`, tokens, passwords, JWT secrets or API keys.
- `.env.example` contains names and documentation only, never usable secrets.
- Use synthetic companies, cards, candidates, backgrounds and test fixtures.
- Never commit real CVs, production exports, message contents or other real
  personal data.
- Ranking must not use gender, age, ethnicity, nationality, religion,
  disability, marital status or photos.
- The SRS currently identifies GDPR as the governing framework. The scope of
  personal-data export and production file-upload security remain open in
  Appendix B (issues 9 and 10).

## Common commands

```powershell
# Local services
docker compose up --build -d
docker compose down

# Backend
Push-Location src/backend
npm ci
npm run db:generate
npm run db:validate
npm run typecheck
npm test
npm run build
Pop-Location

# Matching service
Push-Location src/matching-service
python -m pip install -r requirements.txt
python -m pytest -q
Pop-Location

# Mobile
Push-Location src/mobile/AdoptAJob
.\gradlew.bat testDebugUnitTest
Pop-Location
```

Run commands from the relevant component directory unless a README says
otherwise. Do not run a destructive seed command against data that must be
kept.

## Service endpoints

| Service | Endpoint | Purpose | Status |
|---|---|---|---|
| Backend | `GET /health` | Backend liveness | Implemented |
| Backend | `GET /ready` | PostgreSQL and matching-service readiness | Implemented |
| Backend | REST/JSON routes | Auth, profiles, feed, swipes, companies, cards, decisions, matches, chat, applications, reports, export and deletion | Implemented; see OpenAPI |
| Matching service | `GET /health` | Service health | Implemented |
| Matching service | `POST /internal/matching/rank` | Candidate ID in; ordered card IDs and scores out | Implemented |

The backend and matching service propagate a request ID and log timestamp,
endpoint, status and duration without passwords, tokens, message contents or
CV files. The matching service will use PostgreSQL data received through the
backend pipeline and maintain the graph representation required by the selected
algorithm. API errors use the shape
`{ "code": "string", "message": "string" }`.

## Planned iterations

| Iteration | Focus |
|---|---|
| 1 | Accounts, security, recruiter cards, feed, Like and Pass |
| POC | One-week local proof of concept: load cards and record 20 swipes |
| 2 | Flags, adaptive ranking, matching and chat |
| 3 | Learned-preferences view, card preview, applications, unmatch and reports |

The POC is timeboxed to one week and must not expand into payments, web,
video, external job boards or analytics.

## Project structure

```text
README.md                         Project overview and local workflow
plans/                            Project plans and schedules
docs/requirements/                SRS and requirement artifacts
docs/design/                      Architecture and OpenAPI contract
docs/testing/                     Test plan, cases and traceability
docs/release/                     Release and final-delivery material
src/backend/                      Node.js REST API and database owner
src/matching-service/              Python ranking service
src/mobile/                        Native Android/Kotlin client
tests/                            Cross-component, load and manual test assets
assets/                            Synthetic project media and diagrams
worklogs/                          Team and individual activity records
weekly-reports/                    Weekly progress presentations
.github/ISSUE_TEMPLATE/            Document-review workflow
```

Each component has its own README with setup, run and test instructions.

## Team ownership

| Member | Initial responsibility |
|---|---|
| Alba (Qiu) | PostgreSQL schema, Prisma migrations and relational data quality |
| Nils | Matching research, algorithm implementation, evaluation and matching service |
| Peter (Shek) | Mobile design, Kotlin/Jetpack Compose implementation and Android validation |
| Jean-Baptiste | Backend API, PostgreSQL integration, matching-service integration and architecture |
| Levis | Neo4j graph database and the harmonization pipeline with Alba |

The team recognizes that the mobile UI and cross-database pipeline are
integration risks. Peter should validate the mobile design early, while Alba
and Levis should agree the canonical field mapping, deduplication rules and
pipeline consistency checks before Neo4j ranking is integrated.

## Documentation map

- [Software Requirements Specification](docs/requirements/SRS.md)
- [Project backlog](plans/BACKLOG.md)
- [Project changelog](plans/CHANGELOG.md)
- [Design documentation](docs/design/README.md)
- [Testing documentation](docs/testing/README.md)
- [Release documentation](docs/release/README.md)
- [Contribution workflow](CONTRIBUTING.md)
- [Backend README](src/backend/README.md)
- [Matching-service README](src/matching-service/README.md)
- [Mobile README](src/mobile/README.md)
- [Document-review Issue template](.github/ISSUE_TEMPLATE/document-review.md)

## V2 demonstration definition of done

The V2 demonstration is complete only after a fresh setup starts the Compose
stack, migrations and synthetic seed successfully, backend and matching
health/readiness checks pass, and the scenarios in
[`MANUAL_V2_TEST.md`](tests/manual/MANUAL_V2_TEST.md) pass against the Android
client where supported. Record the tested commit SHA and environment in the
test report.

## Licence and open decisions

MIT is the proposed open-source licence and will be added only after team
approval. The remaining SRS decisions include personal-data export scope and
production CV/card-image upload security. See the [project backlog](plans/BACKLOG.md)
and [project changelog](plans/CHANGELOG.md) for verified progress and open work.

See the [project backlog](plans/BACKLOG.md) and
[project changelog](plans/CHANGELOG.md) for the current work sequence,
risks, ownership details and repository history.
