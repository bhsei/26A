# Neo4j Graph Design: AdoptAJob (v0.5, project part 2: graph score in the matching service, DB design v1.0)

> Detailed graph design, extending [database.md section 7](database.md#7-neo4j-graph-store). Owner: Levis (Team A).
>
> **Status (2026-12-22):** the sync lives in `src/matching-service/graph_sync/`
> (script, `recommendation.cypher`, README); validation steps are in
> [`docs/testing/NEO4J_GRAPH_TEST.md`](../testing/NEO4J_GRAPH_TEST.md).
> Since 2026-12-15 `main.py` adds the graph co-like score and applies the
> REQ-ML-004 red-flag exclusion (Nils, commits `f0fca43`, `1cf9546`). Where the
> implementation differs from the v0.4 proposal, sections 8.1 to 8.5 say so.
> Open questions 1, 2, 4, 5, 7 and 8 are answered (section 11).
> PostgreSQL remains the single source of truth; Neo4j is a disposable,
> continuously-synchronised copy used only for graph-based recommendations.
> Reference code for v0.4: the matching service (`main.py`, its `README`) and
> the repository `.env.example`.

## 0. Changelog

| Version | Date       | Changes |
|---------|------------|---------|
| v0.5    | 2026-12-22 | Aligned with the implemented hybrid ranking in `main.py` (Nils, 2026-12-15): graph weight `GRAPH_COLLAB_WEIGHT = 0.15`, timeout `NEO4J_QUERY_TIMEOUT = 0.25` s, inline co-like query instead of Query 1, red-flag exclusion by semantic similarity ≥ 0.70 within the same company instead of a shared `ROLE` tag, green-flag boost. §7.1 variables, §8 and §11 updated; DB design v1.0 (recruiter decisions moved out of `swipes`, not read by the graph). Updated by Alba. |
| v0.4    | 2026-12-09 | Part 2 alignment with the matching service code. Nils' ranking is now an NLP semantic score (Sentence Transformers `all-MiniLM-L6-v2`, cosine similarity), no longer the +3/+2/+1 tag score: combination rewritten with a normalised graph score (§8.2), Query 2 retired (§8.3). The sync reads PostgreSQL through `MATCHING_DATABASE_URL` as `matching_readonly`, like `main.py`; Neo4j settings from `.env.example` (§7.1). Column-level grants on `users` and `companies`. `Tag.label` replaces `Tag.slug`; all ids stored as text. Gap found: `main.py` does not yet apply the REQ-ML-004 red-flag exclusion (§8.4, SQL proposed and tested). Integration contract for `main.py` with the REQ-REL-002 fallback (§8.5). |
| v0.3    | 2026-11-18 | F-01/A-04 + REQ-ML-008: rebuild no longer wipes the graph (MERGE + sweep), so a failed rebuild keeps the previous graph; 3 retries; failure-injection test. A-03: single definition of a "live candidate" for tombstones. A-01/REQ-ML-004: red-flag exclusion extended to covered cards. F-05/REQ-COMP-004: profiling disclosure, `Company.sector` removed. REQ-REL-002: fallback when Neo4j is slow/unavailable. Proposed SRS wording (Appendix B, graph deletion). |
| v0.2    | 2026-11-11 | Flags as swipe actions, soft-deleted cards excluded, differential deletion. |

## 1. Why a graph?

The matching service (`main.py`, Nils) ranks eligible cards with a **semantic
similarity score**: the candidate profile (education level, years of
experience, candidate tags) and every card (title, description, location,
contract type, tags) are turned into embeddings with `all-MiniLM-L6-v2`, and
cards are sorted by cosine similarity.

That score only knows what is *written* on profiles and cards. The graph adds
what candidates *do*: a **co-like score**, *candidates who liked the same
cards as you also liked these other cards*. A positive swipe is a `LIKE` or a
`GREEN_FLAG`; a green flag from a similar candidate counts double. The two
signals are complementary (content similarity vs collaborative filtering).
SQL can express co-likes, but a native graph keeps the query short and
extensible.

## 2. Privacy and data minimisation (REQ-COMP-001 after F-05, REQ-COMP-004)

- **No directly identifying data** in Neo4j: no names, emails, display names,
  messages, CVs, salaries, photos. Only technical ids, tags and swipe edges.
- The matching service README limits ranking inputs to candidate profiles,
  candidate/card tags, card job details and swipe/card ids, and never queries
  protected attributes or photos. The graph uses a strict subset of these:
  ids, tags and swipes. **Not copied**: `candidate_profiles` (education level,
  years of experience) and the card text (title, description, location,
  contract type). They stay in PostgreSQL and are only read by the NLP step.
- Ids plus swipe behaviour are still **pseudonymous personal data**, which is
  why the 24 h deletion guarantee (§6) also applies to the graph.
- The co-like score is **profiling** for job recommendations. The privacy
  notice (REQ-COMP-001, expanded after F-05) must mention it.
- `Company.sector` is **not copied**: no query uses it, and it is a potential
  proxy attribute under the REQ-COMP-004 proxy review (A-06, A-07).
- The sync role only needs `users(id, role)` and `companies(id)`: column-level
  grants (§7.1) keep emails and other account data out of its reach.
- Once the graph score is wired into `main.py`, the README paragraph
  "Ranking inputs" must mention the Neo4j copy and the co-like score.

## 3. Nodes

| Node        | Properties                                      | Source (PostgreSQL, design v0.2)            |
|-------------|-------------------------------------------------|---------------------------------------------|
| `Candidate` | `id`, `syncId`                                  | `users.id`, live candidates only (§6.3)     |
| `Card`      | `id`, `kind`, `status`, `publishedAt`, `syncId` | `cards` where `status <> 'DELETED'`         |
| `Company`   | `id`, `syncId`                                  | `companies.id`                              |
| `Tag`       | `id`, `type`, `label`, `syncId`                 | `tags.id`, `type`, `label`                  |

- Every `id` is stored as **text** (`::text` in SQL), tag ids included. Card
  ids therefore equal the `cardId` strings returned by
  `POST /internal/matching/rank` (`str(card["id"])`, lowercase UUID).
- `Tag.label` is the column `main.py` reads; `slug` (v0.3) is dropped because
  no query uses it and its existence is not confirmed. The sync removes the
  old property on its first v0.4 run.
- `syncId` is a technical run stamp (milliseconds) used by the sweep (§7).
- Soft-deleted cards (`status = 'DELETED'`, REQ-FUNC-009) are **never** copied.

## 4. Relationships (oriented, all carry `syncId`)

One swipe per candidate-card pair carries one of four actions
(REQ-FUNC-011/014/015, DB v0.2). Swipes, tags and company links are copied
**only when both ends are live** (live candidate, non-deleted card), so SQL
and graph counts match exactly.

| Relationship    | Direction                                | Source                                  |
|-----------------|------------------------------------------|-----------------------------------------|
| `LIKED`         | `(:Candidate)-[:LIKED]->(:Card)`         | `swipes.action = 'LIKE'`                |
| `PASSED`        | `(:Candidate)-[:PASSED]->(:Card)`        | `swipes.action = 'PASS'`                |
| `GREEN_FLAGGED` | `(:Candidate)-[:GREEN_FLAGGED]->(:Card)` | `swipes.action = 'GREEN_FLAG'` (*)      |
| `RED_FLAGGED`   | `(:Candidate)-[:RED_FLAGGED]->(:Card)`   | `swipes.action = 'RED_FLAG'` (*)        |
| `BELONGS_TO`    | `(:Card)-[:BELONGS_TO]->(:Company)`      | `cards.company_id`                      |
| `TAGGED_WITH`   | `(:Card)-[:TAGGED_WITH]->(:Tag)`         | `card_tags`                             |
| `INTERESTED_IN` | `(:Candidate)-[:INTERESTED_IN]->(:Tag)`  | `candidate_tags`                        |

(*) Enum spelling checked against `schema.prisma`. The sync script logs a
warning if `swipes` contains an action with no mapping.

A like on a **Company Card** stays in the graph as a ranking signal only
(team decision F-04): it creates no match and no interested-list entry.

## 5. Constraints

```cypher
CREATE CONSTRAINT candidate_id IF NOT EXISTS FOR (c:Candidate) REQUIRE c.id IS UNIQUE;
CREATE CONSTRAINT card_id      IF NOT EXISTS FOR (c:Card)      REQUIRE c.id IS UNIQUE;
CREATE CONSTRAINT company_id   IF NOT EXISTS FOR (c:Company)   REQUIRE c.id IS UNIQUE;
CREATE CONSTRAINT tag_id       IF NOT EXISTS FOR (t:Tag)       REQUIRE t.id IS UNIQUE;
```

## 6. Deletion guarantee within 24 h (F-01 / A-04, A-03)

SRS v0.8 requires a deleted account's identifier and relationships to leave
the graph **within 24 hours, even if full rebuilds keep failing**
(REQ-FUNC-004 vs REQ-ML-008).

| F-01 planned correction                          | Implementation |
|--------------------------------------------------|----------------|
| 1. Deletion does not rely only on full rebuilds  | Step 1 of every run is a differential deletion, independent of the rebuild. |
| 2. Independent deletion mechanism                | `DETACH DELETE` of candidates absent from PostgreSQL, in its own transactions, **before** any rebuild work. |
| 3. Acceptance test even during rebuild failures  | `GRAPH_SYNC_FAIL_REBUILD=1` forces every rebuild attempt to fail; the deleted candidate must still be gone. |
| 4. Verification and reconciliation with the DB   | Query 3 of `recommendation.cypher` returns 0; every successful run also compares all counts with PostgreSQL automatically. |

### 6.1 Mechanism 1: differential deletion (primary)
Every run reads the live candidate ids from PostgreSQL, compares them with the
`Candidate` nodes and removes the difference. It always logs one line,
`differential deletion: N candidate(s) removed`, including when N = 0.

### 6.2 Mechanism 2: sweep after a successful rebuild (safety net)
Anything not re-stamped by a successful run is removed (§7). This catches any
drift, including a candidate missed by mechanism 1.

### 6.3 What is a "live candidate"? (A-03, answered)
Answer (Qiu, 2026-12-03): a deleted account is a **hard delete**, no tombstone
row is kept. `matches.candidate_id` / `recruiter_id` become `NULL`
(`ON DELETE SET NULL`) and the app shows "Account deleted". So
`u.role = 'CANDIDATE'` is the complete definition. Original question:

A-03 introduces minimal tombstone records so that the other party in a match
sees "Account deleted". If the tombstone is a row kept in `users` with
`role = 'CANDIDATE'`, mechanism 1 would **never** see the account as deleted.
Live candidates are therefore defined in one place in the sync script
(`ACTIVE_CANDIDATE`); once the representation is confirmed with Qiu, the
tombstone condition is added there (e.g. `AND u.deleted_at IS NULL`), and the
column is added to the `matching_readonly` grant.

### 6.4 Delay
The worst case is one sync interval plus one run (target `--loop 300`, i.e.
≈ 5 min), far below 24 h. The only remaining dependency is that PostgreSQL
and Neo4j are reachable. If Neo4j is down, no graph score is served either
(§8.5 fallback), and the next run catches up.

## 7. Synchronisation: configuration and rebuild strategy (REQ-ML-008)

### 7.1 Configuration and database access (from `.env.example`)

`graph_sync.py` lives next to `main.py` and reads the same repository `.env`
(loaded with python-dotenv for local runs; in Docker the variables come from
compose and are never overridden).

| Variable | Used by | Value in `.env.example` | Notes |
|----------|---------|-------------------------|-------|
| `MATCHING_DATABASE_URL` | `main.py`, `graph_sync.py` | `postgresql://matching_readonly:…@localhost:5432/adoptajob?schema=public` | Read-only role. Both programs strip the Prisma `?schema=` parameter. |
| `MATCHING_DB_PASSWORD` | DB setup | `changemematchinglocalonly` | Password of `matching_readonly`; letters and digits only, it goes into a URL. |
| `NEO4J_URI` | `graph_sync.py`, `main.py` | `bolt://localhost:7687` | Inside the compose network: `bolt://neo4j:7687` (set in `docker-compose.yml`). |
| `NEO4J_USER` / `NEO4J_PASSWORD` | same | `neo4j` / ≥ 8 characters | The sync refuses to start with a shorter password. |
| `NEO4J_HTTP_PORT` / `NEO4J_BOLT_PORT` | docker compose | `7474` / `7687` | Neo4j Browser / Bolt. |
| `MATCHING_SERVICE_URL` | backend | `http://matching:4000` | The service the graph score is added to. |
| `MATCHING_SERVICE_API_KEY` | backend → `main.py` | ≥ 16 characters | Sent as `X-API-Key`. |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` | Postgres container | `adoptajob` | **Owner role: never used by the matching service nor by the sync.** v0.3 read `POSTGRES_USER` and would have connected as the owner. |

Optional ranking settings read by `main.py` (defaults in code, listed commented
out in `.env.example`):

```
NEO4J_QUERY_TIMEOUT=0.25            # seconds; slower → graph term = 0
GRAPH_COLLAB_WEIGHT=0.15            # weight of the normalised co-like score
GREEN_FLAG_WEIGHT=0.1               # weight of the similarity to green-flagged cards
RED_FLAG_SIMILARITY_THRESHOLD=0.70  # REQ-ML-004 exclusion threshold
```

v0.4 proposed `NEO4J_TIMEOUT_MS=500` and `GRAPH_WEIGHT=0.2`; those names are
not used.

**Grants.** Already given by migration `20261203040200_matching_readonly_role`
(`users(id, role)`, `swipes` column-level, full `companies`, `cards`, `tags`,
`card_tags`, `candidate_profiles`, `candidate_tags`). The sync logs `postgres role: matching_readonly (read-only)` at
the start of every run. It needs `SELECT` on the tables below; `main.py`
additionally reads `candidate_profiles`. For `users` and `companies`, only the
columns the graph needs are granted (tested on PostgreSQL 16):

```sql
GRANT SELECT (id, role) ON users TO matching_readonly;
GRANT SELECT (id) ON companies TO matching_readonly;
GRANT SELECT ON cards, tags, card_tags, candidate_tags, swipes TO matching_readonly;
```

### 7.2 Rebuild steps

The v0.2 rebuild wiped the graph before reloading it, so a failure
mid-rebuild left an empty or partial graph, which contradicts "the previous
graph remains in place". Since v0.3 the rebuild works as follows:

1. Read PostgreSQL through `MATCHING_DATABASE_URL` as `matching_readonly`, in
   a single REPEATABLE READ snapshot, with read-only transactions.
2. `MERGE` every node and relationship in batches of 1000 (`UNWIND`) and stamp
   it with the run's `syncId`.
3. **Only if every step succeeded:** sweep relationships, then nodes, whose
   `syncId` differs from the run's.
4. Verify that every node and relationship count equals the PostgreSQL row
   count. Any mismatch counts as a failed attempt.
5. On failure: retry up to **3 times** (back-off 5 s / 10 s / 15 s), then log
   an error and keep the previous graph. Step-1 deletions are already applied.

A failed attempt can leave the previous graph plus some freshly merged
elements. That state is still valid for ranking and is cleaned by the next
successful sweep.

Runtime is logged. The target is a few seconds at seed scale (60 cards,
10 candidates) and under a minute at `--cards 1000`.

## 8. Ranking pipeline (part 2)

### 8.1 Rules: `main.py` vs the graph

| Rule | `main.py` (SQL + NLP) | Graph (`recommendation.cypher`) |
|------|-----------------------|---------------------------------|
| Published cards only | `status = 'PUBLISHED' AND published_at IS NOT NULL` | `rec.status = 'PUBLISHED' AND rec.publishedAt IS NOT NULL` (v0.4) |
| Never re-show a swiped card | `NOT EXISTS` swipe of any action | no `LIKED/PASSED/GREEN_FLAGGED/RED_FLAGGED` edge |
| REQ-ML-004 red-flag exclusion (A-01) | Implemented (§8.4): red-flagged Company Card → every card of that company; red-flagged Job Card → cards of the same company with cosine similarity ≥ 0.70 | Hard filter 2: red-flagged **Company Card** → every card of that company; red-flagged **Job Card** → cards of the same company sharing a `ROLE` tag (interpretation to confirm) |
| Content score | cosine similarity + green-flag boost (`GREEN_FLAG_WEIGHT` × similarity to green-flagged cards, +0.05 same company), rounded to 4 decimals | none |
| Behaviour score | `GRAPH_COLLAB_WEIGHT` × normalised co-like count from Neo4j (§8.2) | Query 1 `graphScore` = similar candidates who positively swiped the card, +1 each time that swipe is a green flag |
| Cold start (no tags, no profile, no green flags) | most recent first, `score: 0.0`; no graph term | Query 1 empty when the candidate has no positive swipe; Query 2 retired (§8.3) |
| REQ-REL-002 fallback | Neo4j slow (> `NEO4J_QUERY_TIMEOUT`, 0.25 s) or down → graph term = 0, NLP ranking alone | |

### 8.2 Combination

**Implemented (2026-12-15):** `main.py` uses `w = GRAPH_COLLAB_WEIGHT = 0.15`.
Its co-like query is written inline, not copied from Query 1: it counts
distinct other candidates who `LIKED` or `GREEN_FLAGGED` a card the candidate
also liked or green-flagged, with no extra point for green flags, and only
for the eligible cards `main.py` already selected. The cold-start branch
does not use the graph. The v0.4 proposal follows for reference.

```
graphNorm(card) = graphScore(card) / max graphScore in this candidate's Query 1 result   ∈ [0, 1]
final(card)     = similarity(card) + w × graphNorm(card)        start w = 0.2 (GRAPH_WEIGHT)
```

- The v0.3 formula (`tagScore + 2 × graphScore`) assumed integer tag points.
  A cosine similarity lies in [-1, 1] (in practice roughly 0 to 0.8 with
  MiniLM) while `graphScore` is an unbounded count, so it must be normalised,
  otherwise the graph would override the NLP ranking.
- Cards missing from the Query 1 result get `graphNorm = 0`.
- Cold-start branch of `main.py` (`score 0.0`): `final = w × graphNorm`, ties
  still broken by `published_at DESC`. With no positive swipe the order is
  exactly today's.
- Query 1 is called with `$limit = 200`, not the feed limit: it scores the
  eligible cards, `main.py` ranks them.
- The returned `score` stays rounded to 4 decimals, as today.
- `w` is a starting point to tune as a team (open question 5).

### 8.3 Why Query 2 is retired

v0.3 Query 2 ranked cards by tag overlap for candidates with no positive
swipe. In part 2 the NLP score already includes the candidate tags in the
profile text, and `main.py`'s cold-start branch only triggers when the
candidate has **no tags and no profile**, where Query 2 returns nothing. Keeping
it would count tags twice. Query numbering (3, 4) is kept for the report.

### 8.4 Red-flag exclusion in `main.py` (REQ-ML-004)

**Implemented (2026-12-15), with a different reading of "similar":** a
red-flagged Company Card hides every card of that company; a red-flagged Job
Card hides cards of the same company whose embedding has cosine similarity
≥ `RED_FLAG_SIMILARITY_THRESHOLD` (0.70) with it. The filter runs in Python
after the SQL query, not as the SQL below. `recommendation.cypher` still uses
the shared `ROLE` tag reading; aligning the two is open question 3. The v0.4
analysis follows for reference.

v0.3 stated that the exclusion is "also a hard filter in Nils' SQL feed". The
current `main.py` only excludes cards the candidate has swiped, so other cards
of a red-flagged company stay eligible and can be ranked first by the NLP
score. The graph filter cannot fix this: the graph only adds points. Proposed
addition to the step-1 query of `main.py` (same interpretation as the graph;
tested on a mock schema, see `setup_notes` test 7):

```sql
  AND NOT EXISTS (
      SELECT 1
      FROM swipes rf
      JOIN cards f ON f.id = rf.card_id
      WHERE rf.candidate_id = %s::uuid
        AND rf.action = 'RED_FLAG'
        AND f.company_id = c.company_id
        AND (
            f.kind = 'COMPANY'
            OR EXISTS (
                SELECT 1
                FROM card_tags fr
                JOIN tags t ON t.id = fr.tag_id AND t.type = 'ROLE'
                JOIN card_tags cr ON cr.tag_id = fr.tag_id AND cr.card_id = c.id
                WHERE fr.card_id = f.id
            )
        )
  )
```

The parameter tuple becomes `(candidate_id, candidate_id)`. Literals
`RED_FLAG`, `COMPANY`, `ROLE` to confirm with Qiu.

### 8.5 Integration contract in `main.py` (sketch for Nils)

**Implemented (2026-12-15)** as `get_neo4j_driver()` (lazy, thread-safe) and
`get_collaborative_scores()` in `main.py`, with the names in §7.1. The sketch
below is the v0.4 proposal.

```python
# main.py, part 2: co-like graph score with the REQ-REL-002 fallback
import uuid
from neo4j import GraphDatabase, Query

NEO4J_TIMEOUT_S = int(os.getenv("NEO4J_TIMEOUT_MS", "500")) / 1000
GRAPH_WEIGHT = float(os.getenv("GRAPH_WEIGHT", "0.2"))
# The driver connects lazily: the service still starts if Neo4j is down.
neo4j_driver = GraphDatabase.driver(
    os.getenv("NEO4J_URI", "bolt://localhost:7687"),
    auth=(os.getenv("NEO4J_USER", "neo4j"), os.getenv("NEO4J_PASSWORD", "")),
    connection_timeout=NEO4J_TIMEOUT_S,
    connection_acquisition_timeout=NEO4J_TIMEOUT_S,
)
COLIKE_QUERY = """..."""  # Query 1 of recommendation.cypher, copied verbatim


def graph_scores(candidate_id: str) -> dict[str, float]:
    """cardId -> normalised co-like score in [0, 1]; {} if Neo4j is slow or down."""
    try:
        with neo4j_driver.session() as session:
            rows = session.run(
                Query(COLIKE_QUERY, timeout=NEO4J_TIMEOUT_S),
                candidateId=str(uuid.UUID(candidate_id)), limit=200,
            ).data()
    except Exception as exc:  # never fail the feed because of the graph
        logger.warning("graph score unavailable (%s): NLP ranking only",
                       type(exc).__name__)
        return {}
    top = max((r["graphScore"] for r in rows), default=0)
    return {r["cardId"]: r["graphScore"] / top for r in rows} if top else {}

# In get_recommended_feed, once the eligible cards are known:
#   graph = graph_scores(candidate_id)
#   score = float(similarities[idx]) + GRAPH_WEIGHT * graph.get(str(card["id"]), 0.0)
# Cold-start branch: sort by (GRAPH_WEIGHT * graph.get(...), published_at), DESC.
```

Notes: `neo4j` must be added to `requirements.txt`; close the driver on
shutdown (FastAPI lifespan); only the exception type is logged, never ids
(the README promises no PII in logs).

## 9. Consistency map (DB design v0.2)

| PostgreSQL (v0.2)                  | Graph content                                         |
|------------------------------------|-------------------------------------------------------|
| `users` (live candidates)          | `:Candidate`                                          |
| `companies`                        | `:Company` (id only)                                  |
| `cards` (not DELETED)              | `:Card` + `BELONGS_TO` (no title, description, location, contract type) |
| `tags`                             | `:Tag` (id, type, label)                              |
| `card_tags` (live cards)           | `(:Card)-[:TAGGED_WITH]->(:Tag)`                      |
| `candidate_tags` (live candidates) | `(:Candidate)-[:INTERESTED_IN]->(:Tag)`               |
| `swipes` (4 actions, live ends)    | `LIKED` / `PASSED` / `GREEN_FLAGGED` / `RED_FLAGGED`  |
| `candidate_profiles`               | **not copied** (read by the NLP step of `main.py` only) |
| `flags`                            | **removed**, folded into `swipes`                     |
| `invitation_codes`, `matches`, messages, applications, CVs | **not copied** |

## 10. Proposed SRS wording (Appendix B, "graph deletion" issue)

> **REQ-ML-008 (revised).** If a full graph rebuild fails after three retries,
> the previous graph remains in use. This does not delay account deletion:
> before every rebuild attempt, the matching service removes from the graph
> every candidate that no longer exists in the main database, together with
> all of its relationships, independently of the rebuild outcome.
>
> **Acceptance criterion.** With every rebuild attempt forced to fail, a
> candidate deleted in the main database has 0 nodes and 0 relationships in
> the graph store after the next synchronisation run, and in all cases within
> 24 hours of the deletion (REQ-FUNC-004).

## 11. Open questions

| # | Question | With |
|---|----------|------|
| 1 | How is a deleted account represented (hard delete or tombstone row)? (A-03) | Qiu: **answered**, hard delete (§6.3) |
| 2 | Exact enum literals: swipe actions, `cards.kind`, `tags.type`; confirm `tags.label` as the tag name column | Qiu: **answered**, `LIKE/PASS/GREEN_FLAG/RED_FLAG`, `JOB/COMPANY`, `ROLE`, `tags.label` |
| 3 | Exact reading of "same company/role" in REQ-ML-004: `main.py` uses semantic similarity ≥ 0.70 within the company, `recommendation.cypher` a shared `ROLE` tag | Team / SRS |
| 4 | Sync interval (`--loop 300`?), where the sync runs (second compose service reusing the matching image, or a background task of the service), Neo4j timeout | Nils: **answered**, `graph-sync` Compose service every 300 s; timeout 0.25 s |
| 5 | Weight `w` (start 0.2) and confirmation that Query 2 is retired | Nils: **answered**, `w = 0.15`; `main.py` uses no Query 2 |
| 6 | Privacy notice and matching service README mention co-like profiling and the Neo4j copy | REQ-COMP-001 owner / Nils |
| 7 | Add the REQ-ML-004 hard filter to `main.py` (§8.4) | Nils: **done** (2026-12-15), semantic-similarity reading (see 3) |
| 8 | Grants of `matching_readonly`: add `users(id, role)` and `companies(id)` in the DB setup | Qiu: **done**, migration `20261203040200_matching_readonly_role` (`companies` is granted in full; narrowing it to `id` is optional) |
