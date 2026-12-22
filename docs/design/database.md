# Database Design
## For AdoptAJob

Version 1.1  
Prepared by Alba (Qiu Runxiao), database owner  
Software Engineering course, Team A (repository `bhsei/26A`)  
2026-12-22

## Table of Contents
<!-- TOC -->
* [1. Purpose and Scope](#1-purpose-and-scope)
* [2. Architecture Decisions](#2-architecture-decisions)
* [3. PostgreSQL Data Model](#3-postgresql-data-model)
* [4. Integrity Rules](#4-integrity-rules)
* [5. Indexes](#5-indexes)
* [6. Privacy and Deletion](#6-privacy-and-deletion)
* [7. Neo4j Graph Store](#7-neo4j-graph-store)
* [8. Local Setup and Change Process](#8-local-setup-and-change-process)
* [9. Open Issues](#9-open-issues)
<!-- TOC -->

## Revision History

| Name | Date | Reason For Changes | Version |
|------|------|--------------------|---------|
| Alba (Qiu Runxiao) | 2026-10-16 | First version: PostgreSQL data model and planned Neo4j graph store | 0.1 |
| Alba (Qiu Runxiao) | 2026-11-10 | Align with SRS v0.8 for the MVP: flags become swipe actions, Company Card likes carry no decision, Job Card fields enforced, invitation codes added, cards soft-deleted, only recruiters belong to a company | 0.2 |
| Alba (Qiu Runxiao) | 2026-11-11 | Open issues: closed 3 and 6; recorded the decisions on 8 (deleted accounts in matches), 10 (18+ confirmation) and the schema part of 11 (one match per accepting recruiter) | 0.3 |
| Alba (Qiu Runxiao) | 2026-11-18 | Neo4j graph store aligned with SRS v1.0 (REQ-ML-008): deletion step before every rebuild, rebuild without wiping, count reconciliation, deleted cards and company sector not copied, card kind added | 0.4 |
| Alba (Qiu Runxiao) | 2026-11-24 | Document migration `20261121180737_match_per_recruiter` (Jean-Baptiste): one match per accepting recruiter, `users.age_confirmed` and `users.privacy_accepted`, idempotent swipes, `revoked_tokens` table for sign-out; open issues 7, 10 and 11 updated; architecture reference moved to the SAD | 0.5 |
| Alba (Qiu Runxiao) | 2026-12-03 | Corrections from the SAD peer reviews: `recruiter_decisions` table (Team B A-13), matches kept when an account is deleted (A-16), read-only role for the matching service (A-21), broken SAD link (A-07); open issues 8 and 11 updated | 0.6 |
| Alba (Qiu Runxiao) | 2026-12-03 | Iteration 2: `users.matches_seen_at` for the match indicator; Neo4j sync implemented, graph relationship names aligned with it; open issues 2, 4 and 12 updated | 0.7 |
| Alba (Qiu Runxiao) | 2026-12-07 | Neo4j added to Docker Compose; matching service connects as `matching_readonly`; open issue 4 updated | 0.8 |
| Alba (Qiu Runxiao) | 2026-12-10 | `users.last_sign_in_at` for the inactivity rule; expired `revoked_tokens` removed at sign-out; scheduled graph sync; ranking described as the matching service's semantic similarity; open issues 3, 4, 7 and 9 updated | 0.9 |
| Alba (Qiu Runxiao) | 2026-12-22 | Document migrations `20261216010000_recruiter_interests_seen_at` and `20261216020000_recruiter_decisions_authoritative` (Jean-Baptiste): `users.interests_seen_at` for the like indicator, `recruiter_decisions` is the only decision state (`swipes.decision`, `swipes.decided_at` and their checks dropped, index on `swipes (card_id, action)`); Neo4j co-like score and red/green flag rules now used in ranking (Nils); account deletion as implemented by `DELETE /account` (Jean-Baptiste); SAD link fixed; open issues 4, 7, 8, 11 and 12 updated | 1.0 |
| Alba (Qiu Runxiao) | 2026-12-22 | Retention cleanup implemented in the backend (REQ-COMP-001, open issue 9 closed); verification on PostgreSQL 16 of migrations, seed, graph sync and concurrent decisions recorded in [DATABASE_VERIFICATION.md](../testing/DATABASE_VERIFICATION.md) (open issue 4) | 1.1 |

## 1. Purpose and Scope

This document describes how AdoptAJob stores its data and why. It covers the
PostgreSQL schema that is implemented (every migration in
[`src/backend/prisma/migrations/`](../../src/backend/prisma/migrations/))
and the Neo4j graph store the team has agreed to add.

It complements the [Software Architecture Document](SAD.md), section 3.4
(Data model style), which describes data authority and access boundaries between the
services. The schema itself is code and lives in
[`src/backend/prisma/schema.prisma`](../../src/backend/prisma/schema.prisma);
the SQL that creates it is in
[`src/backend/prisma/migrations/`](../../src/backend/prisma/migrations/).

| Store | Role | Status |
|-------|------|--------|
| PostgreSQL 16 | Main database and single source of truth for all application data | Implemented; synthetic demo data from `npm run db:seed` (see the [backend README](../../src/backend/README.md#seed-data)) |
| Neo4j 5 Community | Harmonized graph projection used by the matching service | Sync implemented; Neo4j runs in Docker Compose; the matching service adds its co-like score to the ranking, with a fallback when Neo4j is slow or down |

## 2. Architecture Decisions

| # | Decision | Reason | Alternative considered |
|---|----------|--------|------------------------|
| D1 | **PostgreSQL is the source of truth.** Every write from the app goes to PostgreSQL through the backend. | Transactions, foreign keys and constraints protect accounts, swipes and matches. One place to back up, seed and delete data. | Writing to both databases from the API (harder to keep consistent). |
| D2 | **The backend owns the schema** through Prisma migrations. No other service creates or changes tables. | One migration history, no conflicting schema changes (see the project backlog and architecture document). | Each service managing its own tables. |
| D3 | **The matching pipeline reads canonical data from PostgreSQL and writes only the approved Neo4j projection.** | PostgreSQL remains the relational source of truth while the graph receives only normalized, minimized data. | Letting the matching service write application data directly. |
| D4 | **snake_case table and column names** (`swipes.candidate_id`). | The matching service and the Neo4j sync use plain SQL; snake_case avoids quoted identifiers. Prisma maps them to camelCase in TypeScript. | Prisma's default PascalCase names. |
| D5 | **Ranking signals are expressed through tags.** Cards and candidate backgrounds link to a fixed tag vocabulary. | REQ-ML-001 to 004 compare a candidate's background, likes and flags with cards; shared tags make that comparison simple and explainable. | Free-text matching. |
| D6 | **Neo4j is added as a minimized graph projection, rebuilt from PostgreSQL.** The app never writes to Neo4j directly. | The team wants "candidates who liked the same jobs also liked these" recommendations, which are short path queries in a graph but many joins in SQL. A rebuildable projection keeps D1 and D2 intact. | PostgreSQL only; Apache AGE (graph queries inside PostgreSQL). |
| D7 | **The feed must work without Neo4j.** The graph only adds an extra score. | Keeps REQ-REL-002 (fallback feed) true and limits the risk of the new component. | Making Neo4j a required dependency. |
| D8 | **No protected attributes are stored** in either database. | Ranking must not use gender, age, ethnicity, nationality, religion, disability, marital status or photos (REQ-COMP-004). If the data does not exist, it cannot be used. | Storing them and filtering in code. |

## 3. PostgreSQL Data Model

![UML class diagram of the AdoptAJob PostgreSQL schema](database-uml.png)

The diagram source is [`database-uml.mmd`](database-uml.mmd) (Mermaid). Boxes
use the real table names and list every column with its PostgreSQL type;
`PK` = primary key, `FK` = foreign key, `UQ` = unique, `?` = nullable. Each
line is one foreign key and is labelled with its column, so a table with two
foreign keys to `users` (for example `matches.candidate_id` and
`matches.recruiter_id`) has two lines. A filled diamond means the rows on the
other end are deleted with the parent (`ON DELETE CASCADE`); a hollow diamond
or plain arrow means the link becomes `NULL` (`ON DELETE SET NULL`). Dashed
arrows point to the enumeration a column uses.

### 3.1 Tables

| Table | Purpose | Key fields | SRS |
|-------|---------|------------|-----|
| `users` | Candidates and recruiters | `email` (unique), `password_hash`, `role`, `company_id`, `privacy_consent_at`, `privacy_notice_version`, `age_confirmed`, `privacy_accepted`, `matches_seen_at`, `interests_seen_at`, `last_sign_in_at` | REQ-FUNC-001..004, REQ-FUNC-018, REQ-FUNC-024, REQ-SEC-001, REQ-COMP-001 |
| `companies` | Company shared by one or more recruiters | `name`, `sector` | REQ-FUNC-003, REQ-ML-002 |
| `invitation_codes` | Single-use codes to join an existing company | `company_id`, `code` (unique), `created_by_id`, `used_by_id`, `used_at` | REQ-FUNC-025 |
| `candidate_profiles` | Optional candidate background | `education_level`, `years_experience` (all nullable) | REQ-FUNC-005..006 |
| `tags` | Fixed vocabulary loaded by the seed | `type` (skill, role, sector, location, contract), `slug`, `label` | REQ-FUNC-008, REQ-ML-001 |
| `card_tags` | Tags of a card | `card_id`, `tag_id` | REQ-FUNC-008, REQ-ML-001 |
| `candidate_tags` | Desired roles, skills, locations and contract types of a candidate | `candidate_id`, `tag_id` | REQ-FUNC-005, REQ-ML-001 |
| `cards` | Company and job cards | `kind`, `status` (draft, published, unpublished, deleted), `title`, `description`, `location`, `contract_type`, salary range, `perks`, `image_url`, `published_at` | REQ-FUNC-008..011 |
| `swipes` | One action per candidate and card (like, pass, green flag or red flag) | `action`, `idempotency_key` | REQ-FUNC-011..017, REQ-REL-001, REQ-ML-003..004 |
| `recruiter_decisions` | One recruiter's decision on a like on a Job Card; no row means that recruiter has not decided yet. The only place decisions are stored | `swipe_id`, `recruiter_id`, `decision` (accepted, declined), `decided_at` | REQ-FUNC-016..017 |
| `matches` | Accepted likes, one per accepting recruiter | `candidate_id`, `recruiter_id`, `card_id`, `ended_at` | REQ-FUNC-017..019, REQ-FUNC-022, REQ-ML-006 |
| `messages` | Chat messages inside a match | `body` (max 1,000 characters) | REQ-FUNC-020 |
| `applications` | Application message and CV reference | `message`, `cv_storage_key`, `cv_size_bytes` | REQ-FUNC-021 |
| `reports` | User reports for moderation | `target_type`, `target_id`, `reason` | REQ-FUNC-023 |
| `revoked_tokens` | Access tokens revoked at sign-out, kept until they expire | `jti` (primary key, the token's UUID), `expires_at`, `revoked_at` | REQ-SEC-002 |

### 3.2 Modelling decisions

| Decision | Reason |
|----------|--------|
| A recruiter belongs to one company; several recruiters can share it. Candidates belong to none. | "Create or join a company" (REQ-FUNC-003). |
| Deleting a card sets its status to `DELETED` instead of removing the row. | REQ-FUNC-009: existing matches on a deleted card stay visible as "Position closed". The card leaves every feed (only `PUBLISHED` cards are shown) and the backend leaves pending likes on deleted cards out of the interested-candidates list. Rows are physically removed only when the whole company is deleted. |
| A recruiter joins an existing company with a single-use invitation code. | REQ-FUNC-025. The backend marks a code used with one conditional update (`WHERE used_at IS NULL`), so two recruiters cannot use the same code. If the recruiter later deletes their account, `used_by_id` becomes `NULL` but `used_at` stays, so the code remains used. |
| Each recruiter's decision on a like is a row in `recruiter_decisions`. | REQ-FUNC-017: recruiters of the same company decide independently. A like is pending for a recruiter while that recruiter has no row, so the interested-candidates list of each recruiter leaves out only the likes they decided (REQ-FUNC-016). A repeated request with the same decision is accepted; a different decision from the same recruiter is refused. Migration `20261216020000_recruiter_decisions_authoritative` copied the older company-wide decisions into this table (attributed to the card creator, or else the company's oldest recruiter) and dropped `swipes.decision` and `swipes.decided_at`. |
| A match keeps its row when one party deletes their account; that party's column becomes `NULL`. | REQ-FUNC-004: the other party sees "Account deleted", and no identifier of the deleted user remains. |
| Green and red flags are swipe actions, not a separate table. | REQ-FUNC-011: each card receives exactly one swipe (like, pass, green flag or red flag). One table with one unique key enforces that. |
| Any swipe removes the card from the feed, flags included. | REQ-FUNC-011, REQ-FUNC-014 and REQ-FUNC-015. |
| Only likes on Job Cards receive recruiter decisions. | REQ-FUNC-012: a like on a Company Card is a ranking signal only and adds the candidate to no interested-candidates list. The backend lists and decides only likes on Job Cards; no `CHECK` enforces it, because a `CHECK` cannot read the swipe's action or the card's kind. |
| A match is created only by a recruiter accepting a like. | REQ-ML-006: the final decision is always the recruiter's. |
| Several recruiters of the same company can each match the same candidate on the same Job Card. | REQ-FUNC-017: each accepting recruiter gets their own match and chat. |
| `users.matches_seen_at` is when the user last opened their matches list. | REQ-FUNC-018: matches created later are new and show an indicator. One timestamp per user is enough, because opening the list shows every match. |
| `users.interests_seen_at` is when a recruiter last read their new-like notifications. | REQ-FUNC-024: likes on the company's Job Cards created later, and not yet decided by that recruiter, count as new. The backend sets it on every `GET /recruiter/notifications`; `NULL` means never read. Candidates leave it `NULL`. |
| A swipe request carries a client-generated `Idempotency-Key` (UUID v4) stored in `swipes.idempotency_key`. | REQ-REL-001: if the app retries a request, the backend finds the existing row by `(candidate_id, idempotency_key)` and returns it instead of failing or creating a second swipe. The column is nullable so rows created by the seed and older code stay valid. |
| Sign-out stores the token's `jti` in `revoked_tokens`; the backend rejects any token whose `jti` is there. | REQ-SEC-002. Access tokens are stateless JWTs, so a short denylist is the smallest change that invalidates one token. A row is only useful until `expires_at`, which is indexed for cleanup. The table has no foreign key to `users`, so it holds no personal data. |
| `reports.target_id` has no foreign key. | A report must survive the deletion of the card, user or message it points to. |
| CV files are stored outside the database. | Only the storage key and size are kept; large binary files do not belong in PostgreSQL. |
| Primary keys are UUIDs generated by PostgreSQL (`gen_random_uuid()`), except `tags` (integer). | IDs cannot be guessed from the API, and rows inserted with plain SQL (seed, tests) get IDs too. Tags are a small internal list. |
| All timestamps are `timestamptz`. | No time-zone ambiguity between services. |

## 4. Integrity Rules

Rules Prisma cannot express are `CHECK` constraints at the end of each
migration.

| Rule | Constraint | SRS |
|------|------------|-----|
| One swipe (like, pass or flag) per candidate and card; a retried request does not create a second row | `UNIQUE (candidate_id, card_id)` on `swipes` | REQ-FUNC-011, REQ-REL-001 |
| A retried swipe request with the same idempotency key returns the original swipe | `UNIQUE (candidate_id, idempotency_key)` on `swipes` (several `NULL` keys are allowed) | REQ-REL-001 |
| One match per candidate, recruiter and card | `UNIQUE (candidate_id, recruiter_id, card_id)` on `matches` | REQ-FUNC-017 |
| One decision per recruiter and like, never `PENDING` | Primary key `(swipe_id, recruiter_id)`, `recruiter_decisions_decision_check` | REQ-FUNC-017 |
| A match has at least one party left | `matches_party_check` | REQ-FUNC-004 |
| One application per match | `UNIQUE (match_id)` on `applications` | REQ-FUNC-021 |
| A Job Card has a location and a contract type | `cards_job_fields_check` | REQ-FUNC-008 |
| Only recruiters have a company | `users_company_role_check` | REQ-FUNC-003 |
| Invitation codes are unique and not blank; a code with a user is marked used | `UNIQUE (code)`, `invitation_codes_code_not_blank_check`, `invitation_codes_used_check` | REQ-FUNC-025 |
| A published card has a publish date | `cards_published_at_check` | REQ-REL-002 |
| Salary values are positive and min ≤ max | `cards_salary_positive_check`, `cards_salary_range_check` | REQ-FUNC-008 |
| Years of experience between 0 and 60 | `candidate_profiles_years_experience_check` | REQ-FUNC-005 |
| Messages are 1 to 1,000 characters | `VARCHAR(1000)`, `messages_body_not_blank_check` | REQ-FUNC-020 |
| CV at most 5 MB | `applications_cv_size_check` | REQ-FUNC-021 |

Rules that need other tables are validated by the backend: every card has at
least one tag, and recruiter decisions are recorded only for likes on Job
Cards. Registration is refused unless the request confirms both the 18+ age
check and the privacy notice; the backend then stores `age_confirmed` and
`privacy_accepted` as `true`. The database defaults both to `false` and has no
`CHECK` that they are `true`.

## 5. Indexes

| Index | Used by | SRS |
|-------|---------|-----|
| `cards (status, published_at DESC)` | Published cards for the feed; most-recent fallback and cold start | REQ-FUNC-011, REQ-REL-002, REQ-ML-002 |
| `swipes (candidate_id, card_id)` (unique) | Excluding cards a candidate already swiped | REQ-FUNC-011 |
| `swipes (candidate_id, idempotency_key)` (unique) | Finding the swipe of a retried request | REQ-REL-001 |
| `swipes (card_id, action)` | Interested-candidates list and new-like notifications per card; flag signals for ranking | REQ-FUNC-016, REQ-ML-003..004 |
| `recruiter_decisions (recruiter_id)` | A recruiter's decisions; deleting a recruiter | REQ-FUNC-016..017 |
| `invitation_codes (code)` (unique), `invitation_codes (company_id)` | Looking up a code; listing a company's codes | REQ-FUNC-025 |
| `card_tags (tag_id)`, `candidate_tags (tag_id)` | Finding cards that share tags | REQ-ML-001 |
| `matches (candidate_id, recruiter_id, card_id)` (unique) | One match per accepting recruiter | REQ-FUNC-017 |
| `matches (recruiter_id, created_at DESC)`, `matches (candidate_id, created_at DESC)` | Matches list, most recent first | REQ-FUNC-019 |
| `messages (match_id, created_at)` | Loading a chat in order | REQ-FUNC-020 |
| `users (company_id)`, `cards (company_id)` | Company members and cards | REQ-FUNC-003, REQ-SEC-003 |
| `reports (target_type, target_id)` | Finding reports about one target | REQ-FUNC-023 |
| `revoked_tokens (jti)` (primary key) | Checking whether a token was revoked, on every authenticated request | REQ-SEC-002 |
| `revoked_tokens (expires_at)` | Removing expired rows at every sign-out | REQ-SEC-002 |

## 6. Privacy and Deletion

- **Account deletion** (REQ-FUNC-004): `DELETE /account` runs one
  transaction and deletes the account immediately. It first removes every
  message and application in the user's matches (from both parties), the
  reports the user made, the reports about the user and about those messages,
  and the matches whose other party is already deleted. The remaining matches
  get `ended_at` and stay for the other party, with the deleted user's column
  set to `NULL` (open issue 8). Deleting the `users` row then cascades to the
  profile, tags, swipes (flags included) and recruiter decisions. CV files are
  removed after the transaction. Cards and companies remain;
  `cards.created_by_id`, `invitation_codes.created_by_id` and
  `invitation_codes.used_by_id` become `NULL`, and a company's published cards
  are unpublished when its last recruiter leaves.
- **Passwords** are stored only as adaptive hashes (`password_hash`,
  REQ-SEC-001); hashing is done by the backend.
- **Consent** is recorded with a timestamp and the privacy-notice version
  (REQ-COMP-001), plus the `privacy_accepted` flag. The 18+ confirmation is
  stored as `age_confirmed` (REQ-FUNC-001).
- **Sign-out** (REQ-SEC-002) stores only the token's random `jti` and expiry
  in `revoked_tokens`, with no link to the user.
- **Matching service access**: the `matching_readonly` role can only read the
  tables and columns used for ranking. It sees no emails, names, password
  hashes, messages, applications or recruiter decisions. Setup is in the
  [backend README](../../src/backend/README.md#read-only-role-for-the-matching-service).
- **Retention** (REQ-COMP-001): the backend runs a cleanup at start-up and
  every 24 hours (`RETENTION_CLEANUP_INTERVAL_H`). It deletes accounts with
  `last_sign_in_at` older than 12 months exactly as `DELETE /account` does
  (same code, `src/backend/src/account-deletion.ts`), clears the CV of every
  application whose match has ended, and deletes reports older than 12 months.
- **Synthetic data only** in development, tests and the repository
  (REQ-ML-005). No real personal data is committed.
- **Neo4j** stores only the minimized identifiers, tags, status, publish date,
  sector and permitted relationships described in section 7. Deleted accounts
  disappear from it on the next sync.

## 7. Neo4j Graph Store

Owners: Levis (graph) and Alba (sync). The sync is implemented in
[`src/matching-service/graph_sync/`](../../src/matching-service/graph_sync/).
Neo4j runs in Docker Compose (`neo4j` service, browser at
`http://localhost:7474`). The `graph-sync` Compose service runs the sync every
5 minutes (`GRAPH_SYNC_INTERVAL_S`), and the matching service uses the graph in
ranking (section 7.4). Detailed design: [neo4j-graph.md](neo4j-graph.md); validation steps:
[NEO4J_GRAPH_TEST.md](../testing/NEO4J_GRAPH_TEST.md).

### 7.1 Why a graph

Semantic similarity on PostgreSQL data already ranks cards similar in content
to the candidate's profile and flags (REQ-ML-001 to 004). The graph adds similarity by behaviour:
cards liked by candidates who liked the same cards.

```cypher
(me:Candidate)-[:LIKED]->(:Card)<-[:LIKED]-(other:Candidate)-[:LIKED]->(rec:Card)
```

This is a single path pattern in Cypher; in SQL it needs several self-joins on
`swipes`, and longer paths (related skills, same sector or company) become
harder to write and maintain.

### 7.2 Graph model

Only IDs, tags and relationships are copied. No names, emails, passwords,
messages, CVs or protected attributes.

```text
(:Candidate {id})
(:Card {id, kind, status, publishedAt})
(:Company {id})
(:Tag {id, type, label})

(:Candidate)-[:LIKED|PASSED|GREEN_FLAGGED|RED_FLAGGED]->(:Card)
(:Card)-[:TAGGED_WITH]->(:Tag)
(:Candidate)-[:INTERESTED_IN]->(:Tag)
(:Card)-[:BELONGS_TO]->(:Company)
```

Every node and relationship also has a `syncId`, the number of the sync run
that last wrote it.

Each node label has a uniqueness constraint on `id`.

| Graph element | PostgreSQL source |
|---------------|-------------------|
| `Candidate` | `users` where `role = 'CANDIDATE'` |
| `Card` | `cards` where `status <> 'DELETED'` |
| `Company` | `companies` |
| `Tag` | `tags` |
| `LIKED`, `PASSED`, `GREEN_FLAGGED`, `RED_FLAGGED` | `swipes.action` |
| `TAGGED_WITH` | `card_tags` |
| `INTERESTED_IN` | `candidate_tags` |
| `BELONGS_TO` | `cards.company_id` |

### 7.3 Synchronisation

- A harmonization pipeline jointly designed by Alba and Levis reads canonical
  PostgreSQL data with the approved access boundary and writes Neo4j through
  the official driver.
- **Step 1, deletion first:** every run removes the candidates that no longer
  exist in PostgreSQL, with all their relationships, before any rebuild work
  and independently of its outcome. A deleted account therefore leaves the
  graph within 24 hours even when rebuilds fail (SRS REQ-ML-008, Group F F-01,
  Team E A-04). A failed deletion is logged as an error and retried at the next
  run.
- **Step 2, rebuild without wiping:** nodes and relationships are merged in
  batches with `UNWIND` and stamped with the run id; elements not re-stamped
  are removed only after a fully successful copy. A failed rebuild is retried up
  to 3 times and otherwise leaves the previous graph in place.
- **Step 3, reconciliation:** after each rebuild, node and relationship counts
  are compared with PostgreSQL; any difference fails the attempt and is logged.
- Cadence: at least every 15 minutes (SRS REQ-ML-008).
- Company sector is not copied: no ranking query uses it and it could act as a
  proxy attribute (SRS REQ-COMP-004).
- The sync never writes to PostgreSQL.

### 7.4 Use in ranking

The matching service (Nils, [`main.py`](../../src/matching-service/main.py))
reads PostgreSQL as `matching_readonly` and adds the graph score:

```text
score = semantic similarity of profile and card text (REQ-ML-001)
      + GREEN_FLAG_WEIGHT (0.1) × similarity to green-flagged cards, + 0.05 for the same company (REQ-ML-003)
      + GRAPH_COLLAB_WEIGHT (0.15) × normalised number of candidates who liked or
        green-flagged the same cards and also liked or green-flagged this card (Neo4j)
```

Before scoring, cards from a company whose Company Card the candidate
red-flagged are removed, and so are cards from the same company that are
similar (cosine similarity ≥ `RED_FLAG_SIMILARITY_THRESHOLD`, 0.70) to a Job
Card the candidate red-flagged (REQ-ML-004). A candidate with no profile, tags
or green flags gets the most recent cards first (REQ-ML-002).

If Neo4j does not answer within `NEO4J_QUERY_TIMEOUT` (0.25 s) or is down, the
graph term is 0 and the feed keeps working (D7, REQ-REL-002). Cards the
candidate already swiped (liked, passed or flagged) are never recommended.

### 7.5 Costs and risks

| Risk | Mitigation |
|------|------------|
| The graph lags behind PostgreSQL (a passed card could reappear) | The feed filter in PostgreSQL removes swiped cards regardless of the graph score. |
| Personal data copied into the graph | Copy only the fields in 7.2; a test checks that no email or name exists in Neo4j. |
| Deleted accounts remain in the graph | Full rebuild; a test checks that a deleted user is gone after the next sync. |
| Extra container (about 1 GB RAM) | Limit the heap in Compose; Neo4j is optional for running the app. |
| Two databases in tests and CI | Graph tests run separately from backend tests. |
| Docker Hub blocked on the team network | Use a VPN or a registry mirror to pull the image. |

## 8. Local Setup and Change Process

Setup steps and database commands are in the
[backend README](../../src/backend/README.md). Summary:

1. Put the database variables in the root `.env` file (listed in the backend
   README).
2. Start PostgreSQL with `docker compose up -d`.
3. In `src/backend`, run `npm ci` and `npm run db:deploy`.

To change the schema:

1. Edit `src/backend/prisma/schema.prisma`.
2. Run `npm run db:migrate -- --name <change>` to create a new migration.
   Committed migrations are never edited.
3. Update this document and the UML diagram, then commit the schema, migration
   and documentation together.

## 9. Open Issues

| # | Issue | Owner | Status |
|---|-------|-------|--------|
| 1 | Update the backlog with the actual database and architecture work already completed. | Jean-Baptiste | Open |
| 2 | Define the canonical PostgreSQL-to-Neo4j field mapping and deduplication rules. | Alba, Levis | Closed (2026-12-03): section 7.2, implemented in `graph_sync.py`. |
| 3 | Select and evaluate the matching algorithm on synthetic graph fixtures. | Nils | Closed (2026-11-11): the algorithm was selected in SRS Appendix B issue 2 (since 2026-11-25 the semantic similarity between the candidate's profile and the card text (Sentence Transformers `all-MiniLM-L6-v2`, cosine similarity), plus the graph co-like score, section 7.4). Evaluation on synthetic fixtures continues under issue 5 and REQ-ML-007. |
| 4 | Implement the Neo4j pipeline, including freshness, retry, idempotency and deletion checks. | Alba, Levis | Partly done (2026-12-03): `graph_sync.py` covers retry, idempotency, deletion and count checks, tested on synthetic data. Neo4j added to Docker Compose (2026-12-07). Closed (2026-12-10): the `graph-sync` Compose service runs the sync every 5 minutes (`GRAPH_SYNC_INTERVAL_S`, default 300); interval confirmed by Nils (2026-12-15), who also set the ranking's Neo4j timeout to 250 ms. Verified 2026-12-22 on PostgreSQL 16 with forced rebuild failures ([DATABASE_VERIFICATION.md](../testing/DATABASE_VERIFICATION.md) section 2). |
| 5 | Load synthetic seed data with overlapping candidate likes so graph ranking has patterns to find. | Alba, Nils | Done (2026-12-10): popular cards make candidates share likes; at `--cards 1000 --candidates 50`, 759 of 1,225 candidate pairs share a liked card. The seed also adds decisions, matches, chat, applications, reports and inactive candidates. Nils to confirm for REQ-ML-007. |
| 6 | Confirm the GDPR retention and deletion policy for both stores. | Team | Closed (2026-11-11): duplicate of SRS Appendix B issue 1, closed by REQ-FUNC-004 (24 h deletion), REQ-COMP-001 (retention periods) and REQ-ML-008. |
| 7 | Decide how sign-out and account deletion invalidate tokens (REQ-SEC-002); a `users.tokens_valid_after` column is proposed. | Alba, Jean-Baptiste | Closed (2026-12-16): sign-out is implemented with the `revoked_tokens` denylist (migration `20261121180737_match_per_recruiter`); expired rows are deleted at every sign-out (2026-12-10). Account deletion needs no extra column: every authenticated request loads the user named in the token, and the backend rejects the token with 401 when that user no longer exists, so all of a deleted user's tokens stop working at once. `users.tokens_valid_after` is not needed. |
| 8 | Keep matches visible as "Account deleted" for the other party (REQ-FUNC-004). Related: SRS open issues 6 (what remains of a deleted account) and 11 (Iteration 1 criteria). | Alba, Jean-Baptiste | Done (2026-12-16): schema from migration `20261203040100_keep_matches_of_deleted_accounts` (2026-12-03), route `DELETE /account` (Jean-Baptiste, section 6). `matches.candidate_id` and `matches.recruiter_id` are nullable with `ON DELETE SET NULL`; a `CHECK` keeps at least one of them set, so the route first deletes the matches whose other party is already `NULL`. The remaining matches get `ended_at`, and the matches list shows them with status `ACCOUNT_DELETED`, so no identifier of the deleted user remains. The route also deletes the applications and CV files in those matches. To confirm with the team: the route deletes **all** messages of the deleted user's matches, the other party's included, while the decision proposed here (answer to SRS issue 6) removed only the deleted user's own messages, through `messages.sender_id`. |
| 9 | Record inactivity for the 12-month retention rule (REQ-COMP-001). | Alba, Jean-Baptiste | Done (2026-12-10): migration `20261210063305_last_sign_in_at` adds `users.last_sign_in_at` (existing users start from `created_at`); set at registration and at every successful login. Closed (2026-12-22): the backend's retention cleanup deletes accounts inactive for 12 months, CVs of ended matches and reports older than 12 months (section 6); acceptance run in [DATABASE_VERIFICATION.md](../testing/DATABASE_VERIFICATION.md) section 4. |
| 10 | Record the 18+ confirmation given at registration (REQ-FUNC-001). | Alba, Jean-Baptiste | Implemented differently (2026-11-21): migration `20261121180737_match_per_recruiter` adds `users.age_confirmed boolean NOT NULL DEFAULT false` (and `privacy_accepted`), not the decided `adult_confirmed_at timestamptz NOT NULL`. The flag records that the user confirmed but not when; `users.created_at` gives the same time for now, because the backend refuses registration without the confirmation. To confirm with Jean-Baptiste whether the boolean is enough or a timestamp is still needed. |
| 11 | Allow one match per accepting recruiter (REQ-FUNC-017). Iteration 2. | Alba, Jean-Baptiste | Closed (2026-12-16): since 2026-11-21 migration `20261121180737_match_per_recruiter` replaces `UNIQUE (candidate_id, card_id)` on `matches` with `UNIQUE (candidate_id, recruiter_id, card_id)`. Migration `20261203040000_recruiter_decisions` (2026-12-03) adds the `recruiter_decisions` table, with one decision per swipe and recruiter. The recruiter routes now read and write only `recruiter_decisions`, and migration `20261216020000_recruiter_decisions_authoritative` copied the remaining company-wide decisions into it and dropped `swipes.decision` and `swipes.decided_at` (Jean-Baptiste). SRS v1.1 settles the interested list (REQ-FUNC-016): a decision removes the candidate only from that recruiter's list. |
| 12 | Store what each user has already seen, so the app can show match and like indicators (REQ-FUNC-018, REQ-FUNC-024). Iteration 2. | Alba, Jean-Baptiste | Closed (2026-12-16): `users.matches_seen_at` (2026-12-03) covers the match indicator (REQ-FUNC-018) and is set when the user opens the matches list; `users.interests_seen_at` (migration `20261216010000_recruiter_interests_seen_at`) covers the like indicator (REQ-FUNC-024) and is set when a recruiter reads their notifications (Jean-Baptiste). |
