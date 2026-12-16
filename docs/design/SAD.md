
# AdoptAJob
# Software Architecture Document (SAD)

**Document ID:** 26A-SAD-001  
**Revision:** 2.0 — Requirements-aligned architecture baseline  
**Date:** 16 December 2026  
**Project:** AdoptAJob, Team 26A, Beihang University  
**Repository:** https://github.com/bhsei/26A  
**Document owner:** Peter Richard Shekidele  
**Status:** Draft for team review and approval — not a final release certification  
**Architecture reference:** GitHub `main` and `dev` snapshot  
**Reviewed commit:** `8da81ad38eca5e6c9963a0c0073e7b19f549272e`

> **Architecture and verification statement**
>
> This document describes the architecture required by the current SRS and the implementation evidence visible in the GitHub repository at the reviewed commit. It distinguishes design decisions, source-code presence, automated tests, successful builds, live integration and end-to-end demonstrations.
>
> A route, database table, screen, Docker service or source file being present does not prove that the complete user workflow works. No functionality is described as demonstrated unless a reproducible demonstration record supports that statement.
>
> The separate local development ZIP and any changes not present in the reviewed GitHub commit are outside this document's inspected source baseline. The reviewed commit must be refreshed after the team selects and integrates its final V2 candidate.

---

## Document control

| Item | Value |
|---|---|
| Document ID | 26A-SAD-001 |
| Revision | 2.0 |
| Supersedes | Revision 1.6 |
| Review status | Draft for team review |
| Reviewed GitHub commit | `8da81ad38eca5e6c9963a0c0073e7b19f549272e` |
| Branch comparison | `main` and `dev` identical at the reviewed snapshot |
| Normative requirements | `docs/requirements/SRS.md`, version 1.2 |
| API contract | `docs/design/API_CONTRACT.md`, Backend V2 |
| OpenAPI version | 2.0.0 |
| Relational database | PostgreSQL 16 |
| ORM and migration owner | Fastify backend using Prisma |
| Graph database | Neo4j 5 Community |
| Mobile platform | Native Android, Kotlin and Jetpack Compose |
| Backend | Node.js, TypeScript and Fastify |
| Matching service | Python, FastAPI and Sentence Transformers |
| Local orchestration | Docker Compose |
| Final release SHA | To be recorded after V2 integration and verification |

Branch names are mutable. The reviewed commit is the evidence baseline for this revision, not a guarantee that future branch contents will remain identical.

## Revision history

| Revision | Summary |
|---|---|
| 1.0–1.3 | Earlier architecture drafts |
| 1.4 | Initial branch reconciliation and architecture-view corrections |
| 1.5 | Added evidence vocabulary, interface crosswalk and integration register |
| 1.6 | Corrected SEI viewtype classification, documented branch divergence, API boundaries and known defects |
| 2.0 | Reconciled architecture with SRS v1.2, Backend V2 API contract, Sentence Transformer ranking, Neo4j graph scoring, recruiter-specific decisions, current Android integration limitations and updated GitHub branch state |

## Table of contents

1. Documentation roadmap
2. Architecture background
3. Architecture views
4. Relations among views and implementation reconciliation
5. Security, privacy and data governance
6. Architecture risks and integration register
7. Verification and release acceptance
8. Referenced materials
9. Repository structure
10. Review and maintenance process
11. Appendices

---

# 1. Documentation roadmap

## 1.1 Purpose and scope

This Software Architecture Document describes the significant structures, components, interfaces, data responsibilities, runtime interactions, deployment allocation, architectural decisions and known limitations of AdoptAJob.

The document follows the Software Engineering Institute (SEI) *Views and Beyond* approach. It is intended to help developers, testers, reviewers and maintainers understand how the system is organized and how its components are expected to work together.

The architecture is organized into three SEI viewtypes:

1. **Module viewtype:** the logical organization of the software into modules and responsibilities.
2. **Component-and-Connector viewtype:** the runtime components, interfaces, communication paths and interactions.
3. **Allocation viewtype:** the mapping of software components to devices, processes, containers and execution environments.

The relational data model is documented as a data-model style within the Module viewtype. It is not a fourth SEI viewtype.

This SAD is not a replacement for the SRS, API contract, OpenAPI definition, Prisma schema, migration history or test evidence.

### System boundary

The architecture includes:

1. Native Android application using Kotlin and Jetpack Compose.
2. Node.js/TypeScript Fastify backend serving as the public API gateway.
3. PostgreSQL 16 as the canonical relational database.
4. Python/FastAPI matching service using Sentence Transformers for semantic similarity.
5. Neo4j as a minimized graph projection used for collaborative ranking signals.
6. A PostgreSQL-to-Neo4j synchronization process.
7. Docker Compose for local development and integration.
8. Supporting tests, documentation, synthetic data and project-maintenance artifacts.

### Product scope

AdoptAJob is a mobile job-matching application that applies a swipe-oriented interaction to recruitment.

Candidates can create an account, progressively provide background information, browse company and job cards, and express preferences through four actions:

- Like
- Pass
- Green flag
- Red flag

Recruiters belong to a company, create and manage its cards, review candidates who liked its Job Cards, and independently accept or decline those candidates.

A match is created when a candidate likes a Job Card and a recruiter of that card's company accepts the candidate. Each accepting recruiter receives a separate match and a separate conversation with the candidate.

The product also includes match lists, chat, simple application submission, account export, account deletion and user-submitted reports.

### Out of scope for v1.0

Unless the SRS is formally amended, the following remain outside the product scope:

- Web client.
- iOS application.
- Payment or premium plans.
- External job-board integrations.
- Video interviews.
- Push notifications outside the application.
- Recruiter analytics dashboards.
- Administrator user interface.
- Full moderation interface.
- Password reset and email verification.
- Undo swipe.
- Candidate view of previously liked cards and their status.
- Blocking users.
- Multi-language user interface.

The application is an academic proof of concept using synthetic data. Production hosting and production-grade CV storage are not established by the current local-demo architecture.

## 1.2 Stakeholders and concerns

| Stakeholder | Main concerns | Relevant views |
|---|---|---|
| Candidate | Registration, privacy, profile, relevant cards, matches and chat | Component-and-Connector, Data |
| Recruiter | Company membership, card management, candidate review and independent decisions | Component-and-Connector, Data |
| Course sponsor | Scope, schedule, quality and deliverables | All |
| Course evaluator | Requirements traceability, architectural correctness and evidence | All |
| Development team | Responsibilities, implementation, interfaces and integration | Module, Allocation |
| Security/privacy reviewer | Authentication, authorization, data minimization and deletion | Component-and-Connector, Data |
| QA and peer reviewers | Contract consistency, test coverage and reproducibility | Component-and-Connector, Allocation |

## 1.3 Team responsibility mapping

| Member | Recorded responsibility |
|---|---|
| Peter Richard Shekidele | Android client and SAD coordination |
| Jean-Baptiste Simon | Fastify backend, API gateway and integration |
| Nils Förg | Matching algorithm and matching service |
| Alba (Qiu Runxiao) | PostgreSQL schema, Prisma and relational data quality |
| Levis Bangoh | Neo4j graph design and data harmonization jointly with Alba |

This table records stated component ownership. It does not certify that an individual component is complete, tested or approved.

## 1.4 Evidence vocabulary

The following terms are used throughout this document.

| Label | Meaning |
|---|---|
| Required | Defined by the approved SRS or agreed product rule |
| Designed | Described in an architecture or design artifact |
| Present | Source code, schema, configuration or documentation exists |
| Tested | A test has been executed; its result must be stated separately |
| Build-verified | A recorded build passed for a specific commit |
| Demonstrated | A complete workflow was successfully demonstrated and recorded |
| Planned | Intended functionality without sufficient implementation evidence |
| Partial | Some implementation exists, but the complete requirement is not established |
| Divergent | Two artifacts describe incompatible behavior |
| Unverified | Not independently executed or validated |
| Defect | Observed behavior or documentation conflicts with an agreed requirement |

A feature must not be described as build-verified or demonstrated without reproducible evidence tied to a commit SHA.

## 1.5 Related artifacts and authority

| Artifact | Authority | Reconciliation rule |
|---|---|---|
| `docs/requirements/SRS.md` | Normative product requirements | Defines required behavior |
| `docs/design/API_CONTRACT.md` | Intended Backend V2 interface | Must agree with handlers and Android DTOs |
| `docs/design/openapi.yaml` | Machine-readable public API description | Must agree with actual routes |
| `docs/design/database.md` | Relational model and graph projection | Must agree with Prisma schema and migrations |
| `src/backend/prisma/schema.prisma` | Relational schema declaration | Backend owns schema changes |
| `src/backend/prisma/migrations/` | Database change history | Migration chain must create the documented schema |
| `src/backend/` | Fastify API implementation | Runtime claims require tests and execution evidence |
| `src/matching-service/` | Matching implementation | Must comply with the internal API contract |
| `src/matching-service/graph_sync/` | Graph synchronization pipeline | Must preserve graph minimization and deletion rules |
| `src/mobile/` | Native Android client | Must agree with Backend V2 contract |
| `docker-compose.yml` | Local runtime allocation | Must be validated and executed |
| `tests/` | Automated and manual verification assets | Must distinguish mocked tests from live integration |
| `worklogs/` | Individual and team activity records | Must reflect actual work and evidence |
| `plans/` | Backlog and project planning | Must reflect current implementation status |

When artifacts disagree, the disagreement must be recorded rather than silently hidden.

## 1.6 Architecture description conventions

- Solid arrows represent source-supported relationships.
- Dashed arrows represent optional, planned or not-yet-verified relationships.
- A source file is not proof of successful runtime behavior.
- A database entity is not proof of a complete user workflow.
- Alternative designs must not be represented as simultaneous runtime components.
- Figures describe the architecture; they do not prove that the system has passed a build or demonstration.

---

# 2. Architecture background

## 2.1 Architectural drivers

| Driver | Architectural implication |
|---|---|
| Android-first product | Native Kotlin and Jetpack Compose client |
| Candidate and recruiter roles | Server-side role authorization |
| Shared recruiter companies | Company-scoped authorization and membership |
| Independent recruiter decisions | Decision record scoped to both swipe and recruiter |
| Relevant feed | Eligibility filtering followed by semantic and graph-based ranking |
| Data integrity | PostgreSQL transactions and constraints |
| Privacy | Minimize personal data and exclude protected attributes from ranking |
| Modifiability | Keep the matching engine behind an internal service boundary |
| Local proof of concept | Reproducible Docker Compose environment |
| Future maintenance | Documented APIs, migrations, tests and worklogs |

## 2.2 High-level architecture

The Android application communicates with the Fastify backend through a public REST API. The backend authenticates users, authorizes operations, validates input and coordinates PostgreSQL transactions.

For candidate feed requests, the backend obtains ranking results from the internal matching service. The matching service reads permitted ranking inputs from PostgreSQL using a restricted database account. It computes semantic similarity and can add a collaborative score obtained from Neo4j.

PostgreSQL remains the canonical source of application data. Neo4j is a derived projection and must never become an independent authoritative application database.

### High-level architecture diagram

```mermaid
flowchart TB
    Candidate["Candidate"]
    Recruiter["Recruiter"]

    subgraph Android["Native Android application"]
        UI["Jetpack Compose UI"]
        Client["API client and DTOs"]
        UI --> Client
    end

    subgraph Backend["Fastify backend"]
        API["Public REST API"]
        Auth["Authentication and authorization"]
        Services["Application services"]
        Persistence["Prisma persistence"]
        Adapter["Matching adapter"]
        API --> Auth
        API --> Services
        Services --> Persistence
        Services --> Adapter
    end

    PostgreSQL[("PostgreSQL 16")]
    subgraph Matching["Matching subsystem"]
        Ranker["FastAPI matching service"]
        Model["Sentence Transformer"]
        GraphQuery["Neo4j collaborative scoring"]
        Ranker --> Model
        Ranker --> GraphQuery
    end

    Neo4j[("Neo4j graph projection")]
    Sync["Graph synchronization process"]

    Candidate --> UI
    Recruiter --> UI
    Client -->|"REST / JSON"| API
    Persistence --> PostgreSQL
    Adapter -->|"Internal HTTP + service key"| Ranker
    Ranker -->|"Restricted read-only SQL"| PostgreSQL
    GraphQuery --> Neo4j
    Sync -->|"Read canonical data"| PostgreSQL
    Sync -->|"Write minimized projection"| Neo4j
```

**Figure 1.** AdoptAJob logical architecture. The graph projection is derived from PostgreSQL. The matching service does not own canonical application records.

## 2.3 Major architecture decisions

| ID | Decision | Rationale |
|---|---|---|
| AD-01 | Native Android using Kotlin and Jetpack Compose | Matches the current mobile project direction and the SRS assumption |
| AD-02 | Fastify is the only public API gateway | Centralizes authentication, authorization, validation and business rules |
| AD-03 | PostgreSQL is the canonical application store | Provides relational integrity and transactional operations |
| AD-04 | Fastify backend owns Prisma schema and migrations | Prevents independent services from changing the same schema |
| AD-05 | Matching is an internal service | Allows ranking technology to evolve without changing the Android public API |
| AD-06 | Sentence Transformers provide semantic similarity | Implements the SRS-selected `all-MiniLM-L6-v2` embedding model and cosine similarity |
| AD-07 | Neo4j supplies a collaborative ranking signal | Supports recommendations based on co-like relationships |
| AD-08 | Neo4j is a derived projection | PostgreSQL remains canonical; graph failure must not prevent the fallback feed |
| AD-09 | Matching service uses restricted database access | Limits access to the minimum data required for ranking |
| AD-10 | Recruiter decisions are recruiter-specific | Each recruiter independently reviews and decides on a candidate's interest |
| AD-11 | Public API V2 is independent of ranking technology | The Android client must not depend on the internal ranking implementation |
| AD-12 | Matching requests have bounded timeouts | A slow matching service must not block the candidate feed indefinitely |
| AD-13 | Protected attributes and photos are excluded from ranking | Supports privacy and non-discrimination requirements |
| AD-14 | CV storage is local-demo-only in the current setup | A production storage design remains unresolved |

## 2.4 Matching architecture and ranking model

The current SRS specifies that the matching service calculates a relevance score from:

1. The candidate's stated background.
2. Tags associated with cards the candidate liked.
3. Green flags.
4. Red flags.
5. Semantic similarity between the candidate profile and card text.
6. A graph-based collaborative score when available.

The semantic component uses the Hugging Face Sentence Transformer model:

`all-MiniLM-L6-v2`

The model converts candidate and card text into embedding vectors. Cosine similarity is used to calculate semantic similarity.

The matching service also queries Neo4j for a collaborative signal based on candidates who liked overlapping cards. The source implementation applies a graph contribution when the graph query returns results.

The implementation's conceptual scoring structure is:

```text
total_score =
    semantic_similarity
    + green_flag_boost
    + graph_collaborative_score
```

The exact weights and thresholds must be taken from the selected source commit and test fixtures. They must not be independently invented in this SAD.

### Eligibility rules

Ranking does not decide which records a user is authorized to access. The backend and matching service must apply hard eligibility rules before returning results.

At minimum:

- Only published cards are eligible.
- Cards already swiped by the candidate are excluded.
- Red-flag rules are applied according to the SRS.
- Company Cards do not create matches.
- Only a like on a Job Card enters the recruiter's interested-candidates workflow.

### Cold-start behavior

A candidate may begin using the application without completing a profile. When there is insufficient profile or preference information, the matching service uses the fallback ordering defined by the SRS: most recently published eligible cards first.

### Graph failure behavior

Neo4j is an additional ranking signal, not the authoritative application store. If Neo4j is unavailable or the graph query exceeds its configured time limit, the matching service must continue without the graph contribution.

If the matching service itself is unavailable or exceeds the backend's configured one-second timeout, the backend must use the SRS-defined most-recently-published fallback feed.

### Ranking limitations

The use of an embedding model does not establish that the system is fair, accurate or production-ready. Ranking quality must be evaluated with agreed synthetic test fixtures and documented relevance labels.

The system must not use gender, age, ethnicity, nationality, religion, disability, marital status or candidate photos as ranking inputs. Permitted inputs must also undergo the proxy review required by the SRS.

## 2.5 Quality attribute scenarios

These are verification requirements, not claims that every scenario has passed.

| Attribute | Scenario | Required behavior | Evidence |
|---|---|---|---|
| Authentication | Missing or invalid token | Return 401 | Negative authentication tests |
| Authorization | Candidate accesses recruiter-only function | Deny access | Role tests |
| Company isolation | Recruiter accesses another company's card | Deny access without leaking protected data | Cross-company tests |
| Recruiter decisions | Two recruiters review the same candidate | Each decision affects only that recruiter | Multi-recruiter integration test |
| Feed reliability | Matching service exceeds one second | Return fallback feed | Fault-injection test |
| Graph reliability | Neo4j unavailable | Rank without graph contribution | Graph-failure test |
| Data integrity | Duplicate swipe request | Store one logical swipe | Database and idempotency test |
| Privacy | Ranking request is generated | Exclude protected attributes and photos | Input inspection and automated test |
| Modifiability | Matching model changes | Public API remains stable | Contract test |
| Deployability | Local stack starts | Services become ready in dependency order | Compose execution log |
| Android compatibility | Android calls the backend | DTOs and routes match Backend V2 | Emulator workflow |
| Maintainability | Schema changes | Migration chain creates expected database state | Clean-database migration test |

---

# 3. Architecture views

## 3.1 Module view

### Purpose

The Module view describes the logical decomposition of AdoptAJob into modules and their responsibilities.

### Module decomposition

| Module | Responsibility | Technology / location |
|---|---|---|
| Android presentation | Screens, navigation and user interaction | Kotlin, Jetpack Compose |
| Android data/client | HTTP requests, DTOs, session handling and API configuration | Android project |
| Public API routes | REST endpoints and request/response handling | Fastify |
| Authentication | Registration, login, JWT validation and logout | Fastify backend |
| Authorization | Candidate/recruiter roles, company scope and resource ownership | Fastify backend |
| Application services | Profiles, cards, swipes, decisions, matches, chat and applications | Fastify backend |
| Persistence | Database access and transactions | Prisma |
| Database schema | Tables, constraints and migrations | PostgreSQL |
| Matching adapter | Calls the matching service, enforces timeout and validates response | Fastify backend |
| Semantic ranker | Embedding generation and semantic similarity | Python, FastAPI, Sentence Transformers |
| Graph scoring | Collaborative score based on co-like relationships | Neo4j |
| Graph synchronization | Creates and refreshes minimized graph projection | Python graph-sync process |
| Test infrastructure | Unit, integration, contract and manual verification | `tests/` |
| Documentation | Requirements, architecture, setup, test and release information | `docs/`, READMEs |

### Module dependency rules

1. The Android client calls the public Fastify API only.
2. Android must not access PostgreSQL directly.
3. Android must not call the internal matching endpoint.
4. Fastify owns authentication, authorization, validation and application transactions.
5. The matching service cannot create or mutate canonical application records.
6. The matching service uses a restricted read-only PostgreSQL account.
7. The graph synchronization process reads PostgreSQL and writes only the approved Neo4j projection.
8. Neo4j must not become a second source of truth.
9. The public API contract must remain independent of the ranking model.

## 3.2 Component-and-Connector view

### Runtime components

| Component | Runtime responsibility | Interface | Status qualification |
|---|---|---|---|
| Android application | Candidate and recruiter UI | REST/JSON over HTTP locally; HTTPS in deployed environments | Native project present; full V2 workflow integration requires verification |
| Fastify backend | Public API and business rules | REST/JSON, port 3000 by default | Backend V2 source present |
| PostgreSQL | Canonical relational storage | PostgreSQL protocol, port 5432 | Schema and migration artifacts present |
| Python matching service | Candidate feed ranking | Internal HTTP, port 4000 | FastAPI source present |
| Sentence Transformer | Semantic embeddings | In-process model call | Model loading and runtime require verification |
| Neo4j | Collaborative ranking projection | Bolt/Cypher, port 7687 | Compose and graph code present |
| Graph synchronization | Refreshes the graph from PostgreSQL | PostgreSQL read and Neo4j write | Source and scheduled Compose service present |

### Public API boundary

The Fastify backend is the only client-facing API boundary.

The Backend V2 contract covers the following functional groups:

- Health and readiness.
- Registration, login, session restoration and logout.
- Candidate profile, feed and swipes.
- Recruiter company creation and membership.
- Company invitation codes.
- Recruiter card creation and lifecycle.
- Interested-candidate lists and recruiter decisions.
- Recruiter notifications.
- Matches and chat.
- Applications and CV handling.
- Reports.
- Personal-data export and account deletion.

The exact method, path, request body, response body and error status for each endpoint must be taken from the selected `docs/design/openapi.yaml` and verified against the actual Fastify route handlers.

### Internal matching interface

The intended gateway-to-matching interface is:

```http
POST /internal/matching/rank
X-API-Key: <MATCHING_SERVICE_API_KEY>
X-Request-Id: <request-id>
Content-Type: application/json
```

The request contains the candidate identifier and ranking limit.

The response contains ordered card identifiers and scores, together with request/candidate correlation information.

The matching service must validate the internal API key. The endpoint must not be exposed as a public mobile API.

### Candidate feed interaction

```mermaid
sequenceDiagram
    autonumber
    participant C as Android candidate
    participant B as Fastify backend
    participant P as PostgreSQL
    participant M as Matching service
    participant N as Neo4j

    C->>B: GET /candidate/feed
    B->>B: Validate JWT and candidate role
    B->>P: Load candidate and eligible card data
    B->>M: POST /internal/matching/rank
    M->>P: Read permitted ranking inputs
    P-->>M: Profile, tags, cards and swipe signals
    M->>M: Calculate semantic similarity
    M->>N: Request collaborative score
    N-->>M: Graph scores or unavailable result
    M-->>B: Ordered card IDs and scores
    B->>B: Validate and hydrate public card DTOs
    B-->>C: Candidate feed response
```

**Figure 2.** Intended candidate-feed interaction. If Neo4j is unavailable, the matching service must continue without the graph contribution. If the matching service itself fails or exceeds the timeout, the backend applies the SRS fallback.

### Recruiter decision interaction

```mermaid
sequenceDiagram
    autonumber
    participant R1 as Recruiter A
    participant B as Fastify backend
    participant P as PostgreSQL
    participant R2 as Recruiter B

    R1->>B: GET interested candidates
    B->>P: Find likes without Recruiter A decision
    P-->>B: Pending likes
    B-->>R1: Recruiter A's list
    R1->>B: Accept or decline a swipe
    B->>P: Save decision for Recruiter A
    B->>P: Create match if accepted
    R2->>B: GET interested candidates
    B->>P: Find likes without Recruiter B decision
    P-->>B: Same candidate may remain pending
    B-->>R2: Recruiter B's independent list
```

**Figure 3.** Recruiter decisions are scoped to the individual recruiter. One recruiter must not remove the candidate from another recruiter's pending list.

### Trust boundaries

- The Android client is untrusted and cannot enforce authorization on its own.
- The Fastify backend is responsible for user authentication and authorization.
- Internal matching requests require service authentication.
- PostgreSQL credentials must be restricted by service role.
- Neo4j contains only approved minimized data.
- Secrets must be supplied through local environment configuration and must not be committed.
- Personal data must not be written to logs.

### Failure behavior

The backend and matching service must handle:

- Matching-service connection errors.
- Matching-service timeout.
- Invalid or incomplete matching response.
- PostgreSQL unavailability.
- Neo4j unavailability.
- Graph synchronization failure.
- Invalid or expired user tokens.
- Unauthorized cross-company requests.

A failed optional graph query must not prevent the baseline feed from being generated. A failed matching request must trigger the documented backend fallback.

## 3.3 Allocation view

### Local development allocation

| Element | Allocation | Configuration |
|---|---|---|
| Android client | Android emulator or physical device | Emulator default `http://10.0.2.2:3000/` |
| Fastify backend | Docker Compose service `backend` | Port 3000 |
| PostgreSQL | Docker Compose service `postgres` | Container port 5432 |
| Matching service | Docker Compose service `matching` | Container port 4000 |
| Neo4j | Docker Compose service `neo4j` | Browser 7474; Bolt 7687 |
| Graph synchronization | Docker Compose service `graph-sync` | Configurable interval; default 300 seconds in current Compose |
| CV storage | Local backend volume | Local demonstration storage only |

### Allocation diagram

```mermaid
flowchart TB
    subgraph Device["Developer device"]
        Android["Android emulator / physical device"]
        Tools["Android Studio and developer tools"]
    end

    subgraph Compose["Docker Compose environment"]
        Backend["Fastify backend :3000"]
        PostgreSQL[("PostgreSQL :5432")]
        Matching["FastAPI matching :4000"]
        Neo4j[("Neo4j :7687")]
        GraphSync["Graph synchronization"]
        CV["Local CV volume"]

        Backend --> PostgreSQL
        Backend --> Matching
        Matching --> PostgreSQL
        Matching --> Neo4j
        GraphSync --> PostgreSQL
        GraphSync --> Neo4j
        Backend --> CV
    end

    Android -->|"REST API"| Backend
    Tools --> Backend
```

**Figure 4.** Local development allocation. The matching service and graph synchronization process are backend-side components and must not be called directly by the Android client.

### Environment configuration

The root `.env` file supplies local development configuration, including:

- PostgreSQL database name, user and password.
- Restricted matching database password.
- JWT secret.
- Matching service API key.
- Neo4j password and connection configuration.
- Optional graph synchronization interval.
- Optional service ports.

The `.env.example` file documents variable names without usable credentials.

The `.env` file must not be committed.

### Android API URL

The Android client uses `BuildConfig.API_BASE_URL`.

The documented local emulator default is:

```text
http://10.0.2.2:3000/
```

A physical Android device requires a reachable host LAN address.

Debug builds may use HTTP for local development. Deployed environments must use HTTPS with TLS 1.2 or newer.

### Deployment limitations

The current Compose configuration is a local development and demonstration environment. It is not a production deployment architecture.

In particular:

- Local CV filesystem storage is not a production storage design.
- Local secrets are not a production secrets-management solution.
- Compose startup is not proof of production availability.
- Production HTTPS, hosting, backup, monitoring and operational recovery require separate deployment decisions.

## 3.4 Data model style

### Data authority

PostgreSQL is the single source of truth for application data.

The Fastify backend owns the Prisma schema and migration history. Other services must not independently create or alter application tables.

Neo4j is a derived projection. It is rebuilt or synchronized from approved PostgreSQL data and cannot independently modify application records.

### Principal relational entities

| Entity/table | Purpose |
|---|---|
| `users` | Candidate and recruiter accounts, role, consent and company membership |
| `companies` | Shared company information |
| `invitation_codes` | Single-use recruiter invitation codes |
| `candidate_profiles` | Optional candidate background |
| `tags` | Normalized tag vocabulary |
| `candidate_tags` | Candidate skills and preferences |
| `cards` | Company Cards and Job Cards |
| `card_tags` | Tags associated with cards |
| `swipes` | Candidate likes, passes and flags |
| `recruiter_decisions` | Independent decision of each recruiter on a candidate's like |
| `matches` | Candidate, accepting recruiter and Job Card relationship |
| `messages` | Chat messages belonging to a match |
| `applications` | Application message and CV reference |
| `reports` | User-submitted reports |
| `revoked_tokens` | JWT revocation records |

The exact column definitions, indexes, constraints and migration behavior are authoritative in `src/backend/prisma/schema.prisma` and `src/backend/prisma/migrations/`.

### Important integrity rules

1. A user email must be unique.
2. Candidates do not belong to a recruiter company.
3. A recruiter belongs to exactly one company.
4. A candidate can create only one swipe per card.
5. A repeated swipe request with the same idempotency key must not create a duplicate record.
6. A recruiter decision is unique for a given swipe and recruiter.
7. One candidate, recruiter and Job Card combination can produce at most one match.
8. A Company Card like is a ranking signal only and never creates a match.
9. Only a Job Card like can enter the recruiter decision workflow.
10. One match can have at most one application.
11. Messages must obey the 1,000-character limit.
12. CV uploads must obey the SRS file-size limit.
13. Published cards require a publish timestamp.
14. Job Cards require the mandatory Job Card fields.
15. PostgreSQL remains authoritative when Neo4j is unavailable.

### Recruiter-specific decisions

The SRS requires independent decisions by recruiters of the same company.

The intended model uses a separate decision record associated with a swipe and recruiter.

The recruiter interested-candidates query must return likes for which the current recruiter has not yet made a decision.

When Recruiter A accepts a candidate, the resulting match belongs to Recruiter A. Recruiter B may still review the same candidate and independently accept or decline.

This rule must be enforced consistently in:

- SRS requirements.
- Prisma schema.
- Database migration constraints.
- Fastify route logic.
- API contract.
- Android recruiter workflow.
- Multi-recruiter integration tests.

### Graph data model

The approved graph projection contains minimized identifiers, tags and relationships.

```text
(:Candidate {id})
(:Card {id, kind, status, publishedAt})
(:Company {id})
(:Tag {id, type, slug})

(:Candidate)-[:LIKED]->(:Card)
(:Candidate)-[:PASSED]->(:Card)
(:Candidate)-[:GREEN_FLAGGED]->(:Card)
(:Candidate)-[:RED_FLAGGED]->(:Card)

(:Card)-[:TAGGED_WITH]->(:Tag)
(:Candidate)-[:INTERESTED_IN]->(:Tag)
(:Card)-[:BELONGS_TO]->(:Company)
```

The graph must not contain passwords, email addresses, names, messages, CVs or protected attributes.

### Graph synchronization

The synchronization pipeline must:

1. Read approved source data from PostgreSQL.
2. Remove deleted candidates from Neo4j before rebuild work.
3. Rebuild or merge graph nodes and relationships without wiping the previous valid graph.
4. Retry failed rebuild attempts according to the SRS and graph design.
5. Reconcile graph node and relationship counts after a successful rebuild.
6. Run at least every 15 minutes.
7. Preserve the PostgreSQL source of truth.
8. Remove deleted account information from the graph within the required deletion period.

The current Compose configuration uses a five-minute default synchronization interval. The actual runtime schedule and failure behavior still require execution evidence.

---

# 4. Relations among views and implementation reconciliation

## 4.1 Branch reconciliation

The previous SAD described `main` and `dev` as divergent branches with different matching implementations.

That description is no longer current.

At the GitHub snapshot inspected for this revision, the comparison reports:

| Item | Result |
|---|---|
| `main` versus `dev` | Identical |
| Ahead count | 0 |
| Behind count | 0 |
| Shared reviewed commit | `8da81ad38eca5e6c9963a0c0073e7b19f549272e` |

The previous branch-divergence diagram and the recommendation to select Express/weighted-tag matching on `main` are therefore removed.

The current source baseline uses Python/FastAPI and Sentence Transformers for matching.

This comparison must be refreshed before formal approval or release. The separate local ZIP is not automatically part of the GitHub branch baseline.

## 4.2 Cross-view consistency rules

1. Every module dependency must correspond to an allowed runtime connector.
2. Every runtime service must have an allocation and configuration entry.
3. PostgreSQL is the canonical application store.
4. Neo4j is a derived graph projection.
5. Matching must use the SRS-selected semantic ranking design.
6. Graph scoring is an additional signal and must have a safe fallback.
7. Recruiter decisions must be independent and recruiter-scoped.
8. The Android client must use the public API only.
9. The matching service must not become a public Android-facing API.
10. API contract, OpenAPI, route handlers and Android DTOs must agree.
11. Database schema, migration chain and database documentation must agree.
12. A workflow must not be marked complete merely because its backend route or database table exists.
13. A feature must not be marked demonstrated without recorded end-to-end evidence.

## 4.3 Implementation-status reconciliation

| Area | Current source evidence | Required qualification |
|---|---|---|
| Android | Native Kotlin/Jetpack Compose project and earlier API integration documentation | Backend V2 route presence does not establish complete Android V2 screens |
| Backend | Fastify V2 route modules for account, candidate, recruiter, match, chat, application and report areas | Source presence does not prove all workflows pass |
| PostgreSQL | Prisma schema and migration artifacts | Clean migration execution must be verified |
| Semantic matching | FastAPI and Sentence Transformer source | Model loading, runtime and ranking acceptance require tests |
| Neo4j graph sync | Graph synchronization code and Compose service | Live synchronization and deletion acceptance require execution evidence |
| Neo4j ranking | Matching source contains collaborative scoring logic | Database design documentation must be updated to reflect source; runtime behavior still requires tests |
| Recruiter decisions | Recruiter route uses recruiter-specific decision records | Database design documentation must be updated; multi-recruiter concurrency still requires verification |
| Chat | Backend chat route and message model are present | Android chat screen and complete user flow require verification |
| Applications | Backend application routes and application model are present | Android application workflow and CV storage limitations require verification |
| Reports | Backend report route and report model are present | End-user reporting and moderation workflow require verification |
| Docker Compose | PostgreSQL, backend, matching, Neo4j and graph-sync services are configured | Successful full-stack startup must be recorded |
| CV storage | Local filesystem volume is configured for the demo | Production storage remains unresolved |

## 4.4 Android V2 integration boundary

The SRS identifies the following important application screens:

- Sign-in and registration.
- Candidate onboarding.
- Swipe feed.
- Card detail.
- Matches list.
- Chat.
- Candidate profile.
- Recruiter card builder.
- Recruiter card list.
- Interested-candidates list.

The Android project uses Kotlin, Jetpack Compose, Material 3, AndroidX Security Crypto, Gson and coroutines.

The current API contract documentation warns that the Android contract-status material still covers the earlier client flow and that the newer Backend V2 routes are not evidence of full mobile-screen integration.

Accordingly, the following must be treated as separate implementation and verification tasks:

- Company creation and joining through an invitation code.
- Recruiter notifications.
- Independent recruiter decisions.
- Match-specific chat.
- Application submission.
- CV upload and download.
- Personal-data export.
- Account deletion.
- Reports.

A backend route does not make an Android screen complete. A database entity does not prove that a user can complete the corresponding task in the application.

The Android team must maintain a screen-to-endpoint crosswalk and verify every required screen against the selected Backend V2 contract.

## 4.5 Documentation inconsistencies requiring correction

The following documentation items must be reconciled:

1. The database design document still describes graph scoring as planned and not yet used by the matching service, while the current matching source includes a Neo4j collaborative-scoring function.
2. The database design document states that recruiter-specific decisions are not yet used by the backend, while the current recruiter route uses recruiter-specific decision records.
3. The Android documentation describes earlier client routes and must be updated to distinguish those from Backend V2 capabilities not yet integrated into the mobile UI.
4. The root README and component READMEs must consistently describe native Android, Fastify, PostgreSQL, FastAPI, Sentence Transformers and Neo4j.
5. The local Compose configuration publishes the matching service port on the host, while the API contract describes the matching endpoint as internal-only. The team must restrict host exposure or explicitly document the local-only exception.
6. CV storage is local-demo-only and must not be described as a production storage solution.
7. The exact API route inventory must remain synchronized with `openapi.yaml` and the Fastify route modules.

---

# 5. Security, privacy and data governance

## 5.1 Authentication

The backend issues and validates JWT bearer tokens.

The API contract defines:

- `Authorization: Bearer <token>` for protected endpoints.
- A maximum token lifetime of 24 hours.
- Token claims including subject, role, issue time, expiry and token identifier.
- Server-side token revocation on logout.
- Rejection of tokens after account deletion.

Android stores the token using encrypted local storage. It must not store passwords in plaintext.

## 5.2 Authorization

The backend must enforce:

- Candidate-only access to candidate operations.
- Recruiter-only access to recruiter operations.
- Company ownership for recruiter card operations.
- Match-participant access to chat and application functions.
- User ownership for personal-data export and deletion.
- Company-scoped access to interested candidates.

The client cannot be trusted to enforce these rules by itself.

## 5.3 Password and secret protection

Passwords must be stored as adaptive hashes using an approved password-hashing algorithm.

Secrets must be supplied through environment variables or an approved secret-management mechanism.

The repository must not contain:

- Production passwords.
- Real API keys.
- JWT signing secrets.
- Database passwords.
- Signing keys.
- Personal CV files.
- Real candidate data.

## 5.4 Privacy and data minimization

The SRS requires a privacy notice and user consent at registration.

The system records the consent timestamp and privacy-notice version, along with the age-confirmation and privacy-acceptance flags.

The system must support personal-data export and account deletion.

The matching service and graph projection must not use or store protected ranking attributes.

The graph projection must not contain names, email addresses, passwords, messages or CV files.

## 5.5 Retention and deletion

The architecture must support the SRS retention rules:

- Account data remains until account deletion or the defined inactivity period.
- Account deletion removes personal data from PostgreSQL, CV storage and Neo4j within the specified 24-hour period.
- CVs are retained until the match ends or the account is deleted, subject to the SRS.
- Reports are retained for the defined 12-month period.

Deletion must be tested across all stores. A successful deletion from PostgreSQL alone does not establish that the graph and file storage have also been cleaned.

## 5.6 Ranking fairness

Ranking must not use:

- Gender.
- Age.
- Ethnicity.
- Nationality.
- Religion.
- Disability.
- Marital status.
- Candidate photographs.

The team must document a proxy review of permitted ranking inputs, including background fields, tags, swipes and co-like relationships.

The use of semantic embeddings does not remove the need for fairness review.

---

# 6. Architecture risks and integration register

| ID | Finding or risk | Impact | Required action | Owner(s) |
|---|---|---|---|---|
| INT-01 | Local development ZIP may differ from GitHub source | No single verified release baseline | Compare individual files and record selected release SHA | Team |
| INT-02 | Android V2 screen integration is not established by backend routes | Core user workflows may be inaccessible in the app | Complete screen-to-endpoint integration and emulator tests | Peter / team |
| INT-03 | Android contract documentation describes earlier client flow | Client and server may disagree | Update DTOs, endpoint mapping and contract tests | Peter / Jean-Baptiste |
| INT-04 | Database documentation is stale about Neo4j ranking | Architecture documentation conflicts with source | Update graph-ranking status and evidence | Nils / Alba / Levis |
| INT-05 | Database documentation is stale about recruiter decisions | Independent decisions may be misunderstood | Update database design to reflect `recruiter_decisions` use in route code | Alba / Jean-Baptiste |
| INT-06 | Graph scoring may fail or return no results | Ranking may lose collaborative signal | Verify graph timeout and semantic-only fallback | Nils / Levis |
| INT-07 | Matching service may exceed the one-second timeout | Feed may be delayed | Verify backend timeout and fallback behavior | Jean-Baptiste / Nils |
| INT-08 | Compose exposes matching port on host | Internal service may be unnecessarily reachable | Remove host exposure or bind to localhost for local debugging | Jean-Baptiste / Nils |
| INT-09 | API contract, OpenAPI and actual routes may drift | Android integration failures | Add route inventory and consumer/provider contract tests | Jean-Baptiste / Peter |
| INT-10 | Database migration chain may not match the final schema | Clean installation can fail | Test all migrations on a fresh PostgreSQL volume | Alba / Jean-Baptiste |
| INT-11 | Recruiter-specific decisions need concurrency verification | Duplicate or inconsistent decisions and matches | Run multi-recruiter and concurrent acceptance tests | Jean-Baptiste / Alba |
| INT-12 | Chat and application backend routes do not prove Android workflows | Product requirements may be incomplete in practice | Implement and test complete Android flows | Peter / Jean-Baptiste |
| INT-13 | CV storage is local filesystem storage | Not suitable as a production design | Keep local-demo qualification and document production alternative separately | Team |
| INT-14 | Neo4j deletion and rebuild guarantees require runtime evidence | Deleted personal data may remain in graph | Execute forced-failure deletion and reconciliation tests | Alba / Levis |
| INT-15 | No complete V2 end-to-end evidence is established by this SAD review | Operational readiness cannot be certified | Execute manual V2 test guide and retain logs/screenshots | All owners |
| INT-16 | Worklogs, review records and test evidence may be incomplete | Academic contribution and verification traceability are weakened | Update worklogs and evidence without inventing individual contributions | All members |
| INT-17 | Root and component documentation may describe different baselines | Reviewers may receive contradictory setup instructions | Align README files with the selected release | Peter / team |

## 6.1 Project-management and academic deliverables

The team must maintain more than source code.

The repository should include:

- Current SRS.
- Current SAD.
- API contract and OpenAPI definition.
- Database design and schema diagram.
- Installation and testing instructions.
- Automated test results.
- Manual test report and evidence.
- Release notes and known limitations.
- Individual worklogs.
- Team meeting records and decisions.
- Peer-review findings and dispositions.
- AI tool acknowledgements where required by course rules.

Individual worklogs must record only work actually performed by that member. AI assistance must be acknowledged honestly according to course requirements. No contribution, test result or approval may be invented.

## 6.2 Delivery priorities

The team's immediate delivery priority is to complete the application and verify the required workflows.

Priority order:

1. Reconcile the selected source baseline.
2. Complete Android V2 integration.
3. Verify backend and database migrations.
4. Verify semantic and graph matching.
5. Verify company membership and recruiter decisions.
6. Verify matches, chat, applications and account operations.
7. Run complete integration and end-to-end tests.
8. Update SAD, SRS cross-references, README and release evidence.
9. Add or improve GitHub Actions for repeatable checks.

Terraform and other infrastructure-as-code work are possible future improvements. They must not delay the core Android application, integration tests or academic deliverables.

---

# 7. Verification and release acceptance

## 7.1 Verification principles

The team must distinguish:

- Static inspection.
- Unit testing.
- Mocked testing.
- Database integration testing.
- Service-to-service contract testing.
- Full Docker Compose execution.
- Android emulator or device testing.
- End-to-end demonstration.

A mocked API test does not prove that the API works with a live database. A successful TypeScript typecheck does not prove that the backend starts. A passing Python unit test does not prove that Neo4j is reachable. A backend route does not prove that the Android user interface can use it.

## 7.2 Acceptance gates

| Gate | Required evidence | Owner(s) |
|---|---|---|
| G-01 Source baseline | Final selected branch and full commit SHA; local ZIP reconciled file by file | Team |
| G-02 Requirements alignment | SRS v1.2 requirements mapped to architecture and implementation | Peter / team |
| G-03 Public API parity | OpenAPI, contract, route handlers and Android DTOs agree | Jean-Baptiste / Peter |
| G-04 Internal matching contract | Route, request, response, API key and request ID tested | Jean-Baptiste / Nils |
| G-05 Backend build | Clean dependency install, typecheck and build pass | Jean-Baptiste |
| G-06 Database | Clean migration and seed process pass | Alba / Jean-Baptiste |
| G-07 Compose | Configuration validates, images build and all required services become healthy | Jean-Baptiste / Nils / Levis |
| G-08 Semantic matching | Known fixtures produce expected scores and order | Nils |
| G-09 Graph scoring | Neo4j query, timeout and graph-unavailable fallback pass | Nils / Levis |
| G-10 Graph synchronization | Freshness, retry, deletion-first, reconciliation and forced-failure tests pass | Alba / Levis |
| G-11 Authentication and security | Invalid token, expired token, logout, role and company-isolation tests pass | Jean-Baptiste |
| G-12 Recruiter workflow | Independent decisions, concurrent decisions and separate matches pass | Jean-Baptiste / Alba |
| G-13 Android | Gradle build and required screens work against the selected backend | Peter |
| G-14 Complete workflows | Candidate and recruiter end-to-end flows pass | All members |
| G-15 Privacy and deletion | Export, deletion, retention and graph cleanup are verified | Team |
| G-16 Documentation | README, SAD, SRS, API and database design agree | Peter / team |
| G-17 Academic evidence | Worklogs, test report, meeting records and review records are complete | All members |
| G-18 Final approval | Independent review and final commit SHA recorded | Team |

A gate may be marked **Passed** only when its evidence is linked or attached and identifies the commit tested.

Otherwise it must remain **Open**, **Partial** or **Not run**.

## 7.3 Required end-to-end workflows

The final test report must verify at least these workflows:

### Candidate workflow

1. Register as a candidate.
2. Accept the privacy notice and confirm the age requirement.
3. Sign in and restore a session.
4. Skip or complete onboarding.
5. View the candidate feed.
6. View a card's details.
7. Like a Job Card.
8. Pass a card.
9. Green-flag a card.
10. Red-flag a card.
11. Confirm swiped cards do not reappear.
12. View matches.
13. Open a match-specific chat.
14. Send and receive messages.
15. Submit an application to a Job Card match.
16. Export personal data.
17. Delete the account.

### Recruiter workflow

1. Register as a recruiter.
2. Create a company or join one through an invitation code.
3. Create a Company Card.
4. Create a Job Card.
5. Edit, publish, unpublish and delete cards.
6. View interested candidates.
7. Accept a candidate.
8. Decline a candidate.
9. Confirm that another recruiter retains an independent pending decision.
10. Confirm that two accepting recruiters receive separate matches.
11. Open the relevant match and chat.
12. Review notifications.
13. Verify company isolation.

### Matching and graph workflow

1. Seed synthetic candidate and card data.
2. Verify semantic similarity ranking.
3. Verify green-flag boosts.
4. Verify red-flag behavior.
5. Verify co-like graph ranking.
6. Verify that swiped cards are excluded.
7. Stop Neo4j and verify graph-score fallback.
8. Stop the matching service and verify backend feed fallback.
9. Force a graph synchronization failure.
10. Verify that deletion processing still occurs as required.
11. Verify graph reconciliation after a successful rebuild.

## 7.4 Release status

This SAD does not declare AdoptAJob V2 ready for release.

The final V2 candidate must not be treated as complete until the team has:

- Reconciled the local source and GitHub source.
- Selected and recorded the final release commit.
- Built and started the complete local stack.
- Applied migrations on a clean database.
- Verified Android V2 screens against the backend.
- Completed the candidate and recruiter workflows.
- Executed the required matching and graph tests.
- Recorded the results in the test report.
- Updated the project documentation.
- Obtained team review and approval.

---

# 8. Referenced materials

| Ref | Material | Purpose |
|---|---|---|
| R1 | [AdoptAJob repository](https://github.com/bhsei/26A) | Project source and artifacts |
| R2 | [Reviewed commit](https://github.com/bhsei/26A/commit/8da81ad38eca5e6c9963a0c0073e7b19f549272e) | Source baseline for this revision |
| R3 | [SRS](https://github.com/bhsei/26A/blob/main/docs/requirements/SRS.md) | Normative product requirements, v1.2 |
| R4 | [API contract](https://github.com/bhsei/26A/blob/main/docs/design/API_CONTRACT.md) | Backend V2 interface |
| R5 | [OpenAPI definition](https://github.com/bhsei/26A/blob/main/docs/design/openapi.yaml) | Machine-readable API definition |
| R6 | [Database design](https://github.com/bhsei/26A/blob/main/docs/design/database.md) | PostgreSQL model and Neo4j projection |
| R7 | [Prisma schema](https://github.com/bhsei/26A/blob/main/src/backend/prisma/schema.prisma) | Relational schema |
| R8 | [Backend README](https://github.com/bhsei/26A/blob/main/src/backend/README.md) | Backend setup and operation |
| R9 | [Matching service](https://github.com/bhsei/26A/tree/main/src/matching-service) | Semantic and graph matching |
| R10 | [Graph synchronization](https://github.com/bhsei/26A/tree/main/src/matching-service/graph_sync) | PostgreSQL-to-Neo4j pipeline |
| R11 | [Docker Compose](https://github.com/bhsei/26A/blob/main/docker-compose.yml) | Local service allocation |
| R12 | [Android project](https://github.com/bhsei/26A/tree/main/src/mobile) | Native Android application |
| R13 | [Manual V2 test guide](https://github.com/bhsei/26A/blob/main/tests/manual/MANUAL_V2_TEST.md) | Manual integration workflow |
| R14 | [SEI Views and Beyond](https://resources.sei.cmu.edu/library/asset-view.cfm?assetid=513807) | Architecture description method |
| R15 | [OpenAPI Specification](https://spec.openapis.org/oas/latest.html) | API description standard |
| R16 | [Prisma documentation](https://www.prisma.io/docs) | ORM and migration reference |
| R17 | [Neo4j documentation](https://neo4j.com/docs/) | Graph database reference |
| R18 | [Sentence Transformers documentation](https://www.sbert.net/) | Semantic embedding reference |

---

# 9. Repository structure

The following is the intended high-level repository map. Exact paths must be checked against the final selected release commit.

| Path | Purpose |
|---|---|
| `README.md` | Project overview and quick start |
| `CONTRIBUTING.md` | Contribution and review conventions |
| `docs/requirements/SRS.md` | Software Requirements Specification |
| `docs/design/SAD.md` | Software Architecture Document |
| `docs/design/API_CONTRACT.md` | Backend V2 API contract |
| `docs/design/openapi.yaml` | OpenAPI definition |
| `docs/design/database.md` | Relational model and graph projection |
| `docs/design/neo4j-graph.md` | Graph design proposal |
| `src/mobile/` | Native Android application |
| `src/backend/` | Fastify API and Prisma schema/migrations |
| `src/matching-service/` | FastAPI matching service |
| `src/matching-service/graph_sync/` | Graph synchronization |
| `docker-compose.yml` | Local service orchestration |
| `docker/` | Database initialization and supporting Docker files |
| `tests/` | Automated and integration tests |
| `tests/manual/` | Manual test guides |
| `plans/` | Backlog, planning and change records |
| `worklogs/` | Individual and team activity records |
| `.github/` | Repository workflows and issue templates |
| `.env.example` | Local configuration template |

---

# 10. Review and maintenance process

1. Create a GitHub issue titled `SAD review: <section or artifact>`.
2. Identify the affected section, source path, branch and full commit SHA.
3. Describe the observed behavior and expected behavior.
4. Attach test output, logs, screenshots or relevant source evidence.
5. Assign the responsible component owner and an independent reviewer.
6. Update implementation, contracts and tests before claiming the architecture has changed.
7. Update the SAD to reflect the approved and implemented decision.
8. Record unresolved issues and their owners.
9. Close a finding only when it is corrected and supported by appropriate evidence, or when the team explicitly accepts it as a documented limitation.

Never include passwords, tokens, real CVs or candidate personal information in GitHub issues.

## 10.1 Change control

Architecture decisions that materially affect the system must be recorded in the SAD or an architecture decision record.

Examples include:

- Changing the mobile framework.
- Replacing Fastify.
- Changing the relational database.
- Changing the semantic ranking model.
- Changing the graph scoring strategy.
- Changing recruiter decision ownership.
- Changing data retention or deletion behavior.
- Changing the public API contract.
- Changing the local deployment architecture.

Changes must be reviewed for their effect on the SRS, API contract, OpenAPI, schema, tests and user workflows.

---

# 11. Appendices

## Appendix A. Known architecture and peer-review decisions

The following decisions reflect the review feedback recorded in the SRS revision history and project architecture discussions.

| Review topic | Architecture consequence |
|---|---|
| Native mobile technology | Kotlin and Jetpack Compose are the mobile baseline, not React Native or Expo |
| Company creation and membership | Creating a company and joining an existing company are separate workflows |
| Invitation codes | Recruiters may join a company using a single-use invitation code |
| Recruiter decisions | Each recruiter independently accepts or declines a candidate |
| Match cardinality | Each accepting recruiter receives a separate match and chat |
| Company Card behavior | A Company Card like is a ranking signal only and does not create a match |
| Job Card behavior | Only Job Card likes enter the recruiter decision and match workflow |
| Graph privacy | Graph data must be minimized and must exclude protected information |
| Graph deletion | Deleted candidate data must be removed before graph rebuild work, including when a rebuild fails |
| API validation | Malformed requests and semantically invalid values must use the error behavior defined in the SRS |
| Authentication | Negative tests must verify missing, invalid, expired and revoked tokens |
| Multi-recruiter concurrency | Tests must verify independent decisions and prevent duplicate matches |
| Documentation evidence | Requirements checks, static checks, mocked tests and live end-to-end tests must be distinguished |
| Delivery priorities | Android V2 integration and full application testing take priority over optional infrastructure work |

The original peer-review issue records remain the authoritative source for exact finding numbers, severity and acceptance disposition. This appendix records their architectural consequences; it does not replace the review reports.

## Appendix B. Review and release checklist

Before approval, reviewers must confirm:

- [ ] The final branch and full commit SHA are recorded.
- [ ] The local source and GitHub source have been reconciled.
- [ ] The document uses the three SEI viewtypes correctly.
- [ ] The SRS v1.2 is the normative requirements baseline.
- [ ] The mobile architecture is native Kotlin and Jetpack Compose.
- [ ] Fastify is the only public API gateway.
- [ ] PostgreSQL is the canonical application store.
- [ ] The matching design uses Sentence Transformers semantic similarity.
- [ ] Neo4j is described as a derived graph projection and collaborative signal.
- [ ] Graph and matching-service fallback behavior is documented and tested.
- [ ] Recruiter decisions are independent and recruiter-scoped.
- [ ] Company creation and invitation-based joining are represented.
- [ ] Company Card likes do not create matches.
- [ ] Only Job Card likes can create matches.
- [ ] API contract, OpenAPI, route handlers and Android DTOs agree.
- [ ] Android V2 screens are verified, not inferred from backend routes.
- [ ] Chat and application workflows are verified end to end.
- [ ] Prisma schema and migration history agree.
- [ ] Graph synchronization, deletion and reconciliation are verified.
- [ ] Authentication, authorization and company-isolation tests pass.
- [ ] Privacy, export, deletion and retention requirements are verified.
- [ ] CV storage is labelled local-demo-only unless a production design is approved.
- [ ] Docker healthchecks and service dependencies are validated.
- [ ] README and component documentation match the selected architecture.
- [ ] Worklogs and academic evidence reflect actual contributions.
- [ ] No test, approval or individual contribution has been invented.
- [ ] An independent reviewer has recorded approval or requested changes.
- [ ] The final SAD revision and release SHA are recorded.

---

**End of Software Architecture Document**
