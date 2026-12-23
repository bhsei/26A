# Backend API

This directory contains the Node.js and TypeScript REST/JSON backend API.
It owns the PostgreSQL schema and database migrations. It also exposes the
integration boundary used to send approved application data and matching
requests to the Python matching service.

> **Status:** Backend V2 routes cover authentication, account deletion/export,
> candidate profiles/feed/swipes, recruiter companies/invitations/card
> lifecycle/decisions/notifications, matches/chat, applications and CVs, and
> reports. The matching call has a 1-second timeout and falls back to the
> most-recent feed. Automated tests are not a substitute for the live Compose
> and Android demonstration; follow [`tests/manual/MANUAL_V2_TEST.md`](../../tests/manual/MANUAL_V2_TEST.md).
> CV storage is local-demo-only and unresolved for production (SRS Appendix B
> issue 10). Use synthetic data only.

## Prerequisites

- Node.js `>=22.12 <23` and npm.
- Docker Desktop with Docker Compose.

## Database setup

Run from the repository root unless stated otherwise. Docker Compose needs all
values in `.env.example`, including the PostgreSQL, read-only matching role,
Neo4j, JWT and matching-service secrets. Replace the placeholders with random
local values; never reuse production credentials.

1. Create a `.env` file in the repository root (it is ignored by Git) with
   local-only values:

   ```powershell
   Copy-Item .env.example .env
   # Edit .env and replace every placeholder with a random local-only value.
   ```

2. Start the complete local stack and wait until it is healthy:

   ```bash
   docker compose up --build -d
   docker compose ps
   ```

   This starts PostgreSQL, Neo4j, the matching API, graph-sync and the backend.
   The backend container applies committed Prisma migrations on startup.

3. Install backend dependencies and generate the Prisma client for local
   commands and tests:

   ```powershell
   cd src/backend
   npm ci
   npm run db:generate
   ```

4. Load synthetic demo data (see [Seed data](#seed-data)):

   ```powershell
   npm run db:seed
   ```

5. Check backend liveness/readiness:

   ```powershell
   Invoke-RestMethod http://localhost:3000/health
   Invoke-RestMethod http://localhost:3000/ready
   ```

   If running the backend directly on the host instead of Compose, run
   `npm run dev` from `src/backend`. `GET /ready` checks both PostgreSQL and
   the matching service.

## Database commands

| Command | Purpose |
|---------|---------|
| `npm run db:deploy` | Apply committed migrations (safe to repeat). |
| `npm run db:migrate -- --name <change>` | Create and apply a new migration after editing `prisma/schema.prisma`. |
| `npm run db:status` | Show which migrations are applied. |
| `npm run db:reset` | **Destructive:** drop the local database and reapply all migrations. |
| `npm run db:seed` | **Destructive:** empty every table and load synthetic demo data (see below). |
| `npm run db:generate` | Regenerate the Prisma client in `src/generated/prisma` (not committed; compiled into `dist` by `npm run build`). |
| `npm run db:validate` | Validate `prisma/schema.prisma`. |
| `npm run dev` | Start the Fastify server with file watching. |
| `npm run build` | Compile TypeScript to `dist/`. |
| `npm run typecheck` | Type-check `src/`, then `prisma/` (seed) and `tests/` without emitting files. |
| `npm test` | Run backend tests. |
| `npm run test:coverage` | Run tests and produce a V8 coverage report for `src/`. Current coverage is below the SRS 60% target; see the backlog. |
| `npm audit` | Audit the locked dependency tree. |

## Read-only role for the matching service

The migrations create the `matching_readonly` role, which can only read the
data used for ranking. Docker Compose connects the matching service as this
role, with `MATCHING_DB_PASSWORD` from `.env`.

On an empty volume, `docker/postgres-init/10-matching-readonly.sh` sets the
password on first start. On an existing volume, or after changing the
password, run it once by hand:

```bash
docker compose exec postgres sh /docker-entrypoint-initdb.d/10-matching-readonly.sh
```

## Seed data

`npm run db:seed` loads a synthetic dataset for demos and tests (REQ-INST-002).
It empties every application table first and refuses to run unless
`DATABASE_URL` points to `localhost`.

| Option | Default | Meaning |
|--------|---------|---------|
| `--cards <n>` | 50 | Published Job Cards. Each company also gets one published Company Card on top. With `--candidates 50` it gives the load-test size (REQ-PERF-001). |
| `--candidates <n>` | 10 | Candidate accounts, the two demo candidates included. |
| `--companies <n>` | max(10, cards / 25) | Companies, spread over 5 sectors. |
| `--seed <n>` | 2026 | Random seed. The same seed always gives the same data and IDs. |

Pass options after `--`, for example the load-test size:
`npm run db:seed -- --cards 1000 --candidates 50` (about 5 s).

The default run creates 10 companies in 5 sectors, 14 recruiters (every third
company has a second recruiter who joined with an invitation code), 10
candidates, 45 tags, 50 published Job Cards and 10 published Company Cards
(60 cards in the feed) plus one draft, one unpublished and
one deleted card, and about 120 swipes of all four actions. Some cards are
much more popular than others, so candidates share likes for the graph
ranking (REQ-ML-007).

Recruiters have decided some likes: 16 independent rows in
`recruiter_decisions` and 10 matches with chat messages and 6 applications.
One match ended with an unmatch, and one shows "Account deleted" because its
candidate deleted their account. There are 2 reports (a card and a user) and
1 candidate with no sign-in for over 12 months (REQ-COMP-001). The seed does
not include real CVs; do not treat the synthetic local storage configuration
as a production decision.

At the load-test size: 2,584 swipes, 222 matches, 753 messages, 111
applications and 5 inactive candidates; 759 of the 1,225 candidate pairs
share a liked card.

Demo accounts, all with the password `adoptajob-demo`:

| Email | Account |
|-------|---------|
| `candidate.demo@example.test` | Candidate with a background, a few swipes, an application and a new match (match indicator, REQ-FUNC-018) |
| `candidate.new@example.test` | Candidate who skipped onboarding: no background, no swipes (cold start, REQ-ML-002) |
| `recruiter.demo@example.test` | Recruiter of the first company: pending likes, one match with chat and one "Account deleted" match |

Passwords are hashed with scrypt (`scrypt$N$r$p$salt$hash`, in
`prisma/seed/password.ts`); sign-in must verify the same format.

The code is in `prisma/seed.ts` (database writes) and `prisma/seed/`
(generator, word lists, password hashing). The generator never touches the
database, so `tests/seed.test.ts` checks its output, including the database
rules, without one. The small hand-written dataset with fixed IDs in
`tests/fixtures/synthetic/mock-data.sql` remains for tests that need exact
expected results.

## Data retention

The backend applies the retention periods of REQ-COMP-001 itself
(`src/retention.ts`). When it starts, and then every
`RETENTION_CLEANUP_INTERVAL_H` hours (default 24; `0` turns it off), it:

- deletes every account with no successful sign-in for 12 months
  (`users.last_sign_in_at`), in the same way as `DELETE /account`
  (`src/account-deletion.ts`, REQ-FUNC-004);
- removes the CV of every application whose match has ended;
- deletes reports older than 12 months.

Each run logs `Retention cleanup finished` with the three counts. The default seed
includes one candidate whose last sign-in is more than a year old, so the first
run after `npm run db:seed` deletes one account.

## Schema ownership

- `prisma/schema.prisma` and `prisma/migrations/` are the only source of the
  database schema. Never change tables by hand or from another service.
- Tables and columns use snake_case so the data pipeline and matching service
  can consume a stable relational representation.
- Integrity rules that Prisma cannot express (salary range, recruiter
  decisions, CV size, published date) are `CHECK` constraints at the end of the
  migration SQL.
- No protected attributes (gender, age, nationality, photos, etc.) are stored,
  so they cannot become ranking inputs (REQ-COMP-004).
- PostgreSQL remains the source of truth; Neo4j stores only the approved graph
  projection produced by the harmonization pipeline.

## Data model

The tables, relationships, constraints, indexes and design decisions
(including the Neo4j graph store) are documented in
[`docs/design/database.md`](../../docs/design/database.md), with a UML diagram.
