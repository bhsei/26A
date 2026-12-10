# Neo4j graph: setup and validation, v0.4 (2026-12-09, project part 2)

> Design: [`docs/design/neo4j-graph.md`](../design/neo4j-graph.md). Code:
> `src/matching-service/graph_sync/`. Owner: Levis.

## Changes since v0.3
- Configuration aligned with the matching service: the sync reads
  `MATCHING_DATABASE_URL` (role `matching_readonly`) and the Neo4j variables
  of the repository `.env`, like `main.py`. The `POSTGRES_HOST/…` variables
  and the hand-made `matching_ro` role are gone.
- The sync logs its PostgreSQL role at every run and refuses to start
  without `MATCHING_DATABASE_URL` or with a Neo4j password under 8 characters
  (exit code 2).
- Column-level grants for `users` and `companies` (data minimisation).
- Tag nodes carry `label` (no more `slug`); all ids are text.
- Ranking side: Nils' NLP score replaces the tag score, so the combination
  uses a normalised graph score and Query 2 is retired (database.md §8).
- Tests 7 to 11 now check the real endpoint `POST /internal/matching/rank`.
- PowerShell equivalents added (the matching service README uses PowerShell).

## Prerequisites
- Docker, Neo4j 5.26 community (`docker compose up -d`)
- Python 3.10+. In `src/matching-service/graph_sync/`:
  `python -m pip install -r requirements.txt`
- Run every `python graph_sync.py` command below from that directory
- Copy `.env.example` to `.env` at the repository root. The sync uses:
  - `MATCHING_DATABASE_URL` (read-only role, `?schema=public` is stripped automatically)
  - `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD` (≥ 8 characters)
  - `NEO4J_HTTP_PORT` / `NEO4J_BOLT_PORT` are only used by docker compose
- Inside the compose network, replace `localhost` by the service names
  (e.g. `bolt://neo4j:7687`, Postgres host = its compose service; confirm names)
- Never point the sync at `POSTGRES_USER` (`adoptajob` is the owner role)
- Test only: `GRAPH_SYNC_FAIL_REBUILD=1` (never set in production)

## Data source
Seed data: `npm run db:seed` (Qiu, w9).
Default dataset: 10 companies · 14 recruiters · 10 candidates (incl. demo and
cold-start) · 60 published cards (50 Job + 10 Company) · swipes with the 4 actions.
Load-test size: `npm run db:seed -- --cards 1000 --candidates 50` (~5 s;
759 of 1,225 candidate pairs share a liked card).

## Read-only role `matching_readonly`
The role and its password (`MATCHING_DB_PASSWORD`, letters and digits only)
come from the project DB setup; nothing is created by hand any more. Check
what it can read (as superuser):

    SELECT table_name, column_name FROM information_schema.column_privileges
    WHERE grantee = 'matching_readonly' AND privilege_type = 'SELECT'
    ORDER BY 1, 2;

The grants below are already given by migration
`20261203040200_matching_readonly_role` (`companies` in full, `swipes`
column-level):

    GRANT SELECT (id, role) ON users TO matching_readonly;
    GRANT SELECT (id) ON companies TO matching_readonly;
    GRANT SELECT ON cards, tags, card_tags, candidate_tags, swipes TO matching_readonly;

## Running the sync

| | bash | PowerShell |
|---|---|---|
| single run | `python graph_sync.py` | `python graph_sync.py` |
| loop (5 min) | `python graph_sync.py --loop 300` | `python graph_sync.py --loop 300` |
| failure injection | `GRAPH_SYNC_FAIL_REBUILD=1 python graph_sync.py` | `$env:GRAPH_SYNC_FAIL_REBUILD="1"; python graph_sync.py; Remove-Item Env:GRAPH_SYNC_FAIL_REBUILD` |
| exit code | `echo $?` | `echo $LASTEXITCODE` |

Calling the ranking endpoint (port 4000, see the matching service README):

    # bash
    curl -s -X POST http://localhost:4000/internal/matching/rank \
      -H "X-API-Key: $MATCHING_SERVICE_API_KEY" -H "X-Request-Id: demo-1" \
      -H "Content-Type: application/json" \
      -d '{"candidateId": "<uuid>", "limit": 20}'

    # PowerShell
    Invoke-RestMethod -Method Post http://localhost:4000/internal/matching/rank `
      -Headers @{ "X-API-Key" = $env:MATCHING_SERVICE_API_KEY; "X-Request-Id" = "demo-1" } `
      -ContentType "application/json" -Body '{"candidateId": "<uuid>", "limit": 20}'

## Validation checklist (for the demo / report)
1. **Start**: `docker compose up -d` → http://localhost:7474 answers
   (`NEO4J_HTTP_PORT`), http://localhost:4000/health returns `{"status":"ok"}`.
2. **First sync**: `npm run db:seed`, then `python graph_sync.py`.
   Expected: "postgres role: matching_readonly (read-only)", no WARNING line,
   "counts OK", exit code 0.
   A warning "swipe actions with no graph mapping" means an enum spelling mismatch;
   a warning on the role means `MATCHING_DATABASE_URL` points at the wrong user.
3. **Idempotency**: run `python graph_sync.py` again.
   Expected: identical "neo4j holds" line, "differential deletion: 0",
   "sweep: 0 stale relationship(s), 0 stale node(s)".
   (The first v0.4 run after a v0.3 graph sweeps the old tags if their ids
   were integers: expected once.)
4. **Counts** (REQ consistency): covered by "counts OK". Manual cross-check
   with the sanity query at the end of `recommendation.cypher`.
5. **Deletion, normal path** (F-01/A-04):
   - delete 1 seeded candidate in PostgreSQL (as superuser)
   - re-run the sync → "differential deletion: 1 candidate(s) removed"
   - Query 3 → nodes = 0, relationships = 0
6. **Deletion during rebuild failures** (F-01 planned correction 3):
   - note `COUNT { (:Card) }` in Neo4j
   - delete another seeded candidate in PostgreSQL
   - run the sync with failure injection (table above)
   - expected: "differential deletion: 1", 4 failed attempts, final ERROR
     "previous graph kept", exit code 1
   - Query 3 → 0 / 0, and the Card count is unchanged (graph not wiped)
   - run once without the variable → "counts OK"
7. **Red-flag exclusion** (A-01 / REQ-ML-004), two cases:
   - candidate with a RED_FLAG on a **Job Card**, then one on a **Company Card**
     (use seed swipes, or insert them as superuser, then sync)
   - Query 4 lists the excluded cards; none may appear in Query 1.
   - Feed side: none may appear in the items of `/internal/matching/rank`.
     **Fails with the current `main.py`** until the hard filter of
     database.md §8.4 is added (known gap, record it as such in the report).
     The proposed SQL was checked on a mock schema: Job Card flag excludes the
     same-company, same-ROLE card only; Company Card flag excludes every card
     of that company.
8. **Cold start**: for the cold-start candidate, Query 1 returns nothing and
   `/internal/matching/rank` returns the cards most recent first with
   `score: 0.0` (current `main.py` behaviour), identical with Neo4j on or off.
9. **Timing** (REQ-PERF-001 evidence): record "sync finished in …" for the
   default seed and for `--cards 1000`, Query 1 time (`PROFILE`) for the demo
   candidate, and the `/rank` response time with and without the graph score.
10. **Fallback** (REQ-REL-002, with Nils, once §8.5 is integrated):
    `docker compose stop neo4j`. `/internal/matching/rank` must still answer
    within about the timeout (proposal 500 ms) with NLP scores only, and log
    "graph score unavailable".
11. **Combination** (once §8.5 is integrated): for the demo candidate, a card
    in the Query 1 result must move up compared with the NLP-only order, and
    no card outside the eligible set may appear.

## Open points to confirm with the team
- Answered (Qiu, 2026-12-10): deleted accounts are hard-deleted (no
  tombstone); enum literals and `tags.label` match `schema.prisma`; the
  `matching_readonly` grants are in place.
- Red-flag hard filter in `main.py` (database.md §8.4), Nils.
- REQ-ML-004 interpretation of "same company/role", team / SRS.
- Sync interval with Nils (proposal: `--loop 300` = 5 min), where the sync
  runs (second compose service with the matching image?), Neo4j timeout
  (proposal: `NEO4J_TIMEOUT_MS=500`).
- Weight `w` (proposal: `GRAPH_WEIGHT=0.2`), retirement of Query 2.
- Privacy notice (REQ-COMP-001) and matching service README mention co-like
  profiling and the Neo4j copy.
- Appendix B "graph deletion": proposed SRS wording in database.md §10.

## China network note
If Docker Hub is unreachable:
  docker pull docker.m.daocloud.io/library/neo4j:5.26-community
  docker tag docker.m.daocloud.io/library/neo4j:5.26-community neo4j:5.26-community
