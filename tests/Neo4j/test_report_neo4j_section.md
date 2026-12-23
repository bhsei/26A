# Test report: Neo4j graph and graph score (project part 2)

> Section for the team test report. Covers `graph_sync.py` v0.4,
> `graph_score.py`, the graph integration in `main.py` and the red-flag hard
> filter. Fill the **Result** and **Evidence** columns from your own runs
> (date, commit, log line or screenshot).

## 1. Scope and environment

| Item | Value |
|------|-------|
| Components | `graph_sync.py` (PostgreSQL → Neo4j copy), `graph_score.py` (co-like score), `main.py` (ranking), `recommendation.cypher` (Queries 1, 3, 4) |
| Neo4j | 5.26 community, `docker compose up -d` |
| PostgreSQL | seed `npm run db:seed` (10 candidates, 60 cards), load size `--cards 1000` |
| Configuration | root `.env` from `.env.example`; sync and service read PostgreSQL as `matching_readonly` |
| Commit tested | `<hash>` |

## 2. How to run

```powershell
# in the matching service directory
python -m pytest tests/test_graph_score.py -v                 # unit tests, no Neo4j needed
docker compose up -d
python -m pytest tests/test_graph_neo4j.py -v -m neo4j        # needs Neo4j (skipped otherwise)
python graph_sync.py                                          # manual tests, section 5
```

Do not run `graph_sync.py` while `test_graph_neo4j.py` runs: the sweep would
remove the test nodes.

## 3. Automated unit tests (`tests/test_graph_score.py`)

| ID | Requirement | Test | Expected | Result | Evidence |
|----|-------------|------|----------|--------|----------|
| TC-NEO-10 | Ranking §8.2 | Raw co-like scores 4 and 1 | Normalised to 1.0 and 0.25 | | |
| TC-NEO-11 | Ranking §8.2 | No co-like at all | Empty graph score | | |
| TC-NEO-12 | REQ-REL-002, ids | Query sent to Neo4j | Timeout 0.5 s, limit 200, candidate id lowercased | | |
| TC-NEO-13 | REQ-REL-002, no PII in logs | Neo4j unavailable | Empty score, warning logged, no candidate id in the log | | |
| TC-NEO-14 | Robustness | Invalid candidate id | Empty score, no exception | | |
| TC-NEO-15 | Configuration | No `NEO4J_PASSWORD` | Graph disabled, empty score | | |
| TC-NEO-16 | REQ-REL-002 | Real driver on a closed port | Empty score in under 2 s | | |
| TC-NEO-17 | Ranking §8.2 | `GRAPH_WEIGHT = 0` | Final score equals the NLP score | | |
| TC-NEO-18 | Ranking §8.2 | NLP 0.50 (no graph) vs NLP 0.45 + graph 1.0, w = 0.2 | 0.50 vs 0.65: the graph reorders close cards | | |
| TC-NEO-19 | Configuration | `GRAPH_WEIGHT` = 0.3, then "abc" | 0.3, then default 0.2 | | |

## 4. Automated Neo4j integration tests (`tests/test_graph_neo4j.py`)

A small fixture graph is built for each test (random ids, extra label
`:GraphTest`) and deleted afterwards. Candidate `me` liked one card that
`o1`, `o2` (green flag) and `o3` also liked.

| ID | Requirement | Test | Expected | Result | Evidence |
|----|-------------|------|----------|--------|----------|
| TC-NEO-20 | Co-like score, green flag bonus | Query 1 for `me` | j5 = 3 (two candidates + one green flag), j3 = 2, nothing else | | |
| TC-NEO-21 | Hard filters, REQ-ML-004 | Query 1 for `me` | Swiped cards (any action), draft card, card without `publishedAt`, card covered by a red-flagged Job Card (same company + ROLE) and every card of a red-flagged Company Card's company are absent; same company but other ROLE is kept | | |
| TC-NEO-22 | Cold start | Query 1 and `graph_scores` for a candidate with no swipe | Empty | | |
| TC-NEO-23 | Service function | `graph_scores` on the real graph, id in upper case | j5 = 1.0, j3 = 0.667 | | |
| TC-NEO-24 | A-01 evidence (Query 4) | Red flags of `me` | j1 covers {j1, j2}; k1 covers {k1, j4} | | |
| TC-NEO-25 | REQ-FUNC-004, F-01 (Query 3) | Delete `o3` with the sync's deletion statement | 0 nodes, 0 relationships; j3 drops from 2 to 1 (the deleted candidate no longer influences others' ranking) | | |

## 5. Manual tests (sync and service end to end)

| ID | Requirement | Procedure | Expected | Result | Evidence |
|----|-------------|-----------|----------|--------|----------|
| TC-NEO-01 | Consistency, least privilege | Seed, then `python graph_sync.py` | "postgres role: matching_readonly (read-only)", "counts OK", exit code 0 | | log |
| TC-NEO-02 | Idempotency | Run the sync again | Same "neo4j holds" line, "differential deletion: 0", "sweep: 0 … 0" | | log |
| TC-NEO-03 | REQ-FUNC-004, F-01 | Delete a candidate in PostgreSQL, run the sync, Query 3 | "differential deletion: 1", Query 3 = 0 / 0 | | log + Browser |
| TC-NEO-04 | REQ-ML-008, F-01 correction 3 | Delete another candidate, run with `GRAPH_SYNC_FAIL_REBUILD=1` | Deletion 1, 4 failed attempts, "previous graph kept", exit 1, Query 3 = 0 / 0, Card count unchanged | | log + Browser |
| TC-NEO-05 | REQ-ML-004 (feed) | Red-flag a Job Card, then a Company Card; call `POST /internal/matching/rank` | No card listed by Query 4 appears in `items` | | JSON |
| TC-NEO-06 | REQ-REL-002 | `docker compose stop neo4j`, call `/rank` | Answer in about the timeout (500 ms), NLP scores only, log "graph score unavailable" | | JSON + log |
| TC-NEO-07 | Combination | Neo4j up, demo candidate: compare `/rank` with `GRAPH_WEIGHT=0` and `0.2` | Cards from Query 1 move up; no non-eligible card appears | | two JSON |
| TC-NEO-08 | Cold start | Cold-start candidate, `/rank` | Most recent first, `score: 0.0`, same with Neo4j on or off | | JSON |
| TC-NEO-09 | REQ-PERF-001 | Sync on default seed and `--cards 1000`; `/rank` time with and without graph; `PROFILE` of Query 1 | Sync: a few seconds / under 1 min; graph adds well under the timeout | | figures |

## 6. Results summary

| Group | Passed | Failed | Skipped | Notes |
|-------|--------|--------|---------|-------|
| Unit (TC-NEO-10 to 19) | | | | |
| Neo4j integration (TC-NEO-20 to 25) | | | | |
| Manual (TC-NEO-01 to 09) | | | | |

Known limits to report: enum literals (`RED_FLAG`, `COMPANY`, `ROLE`) still
to confirm with Qiu; the "same company/role" reading of REQ-ML-004 is the
team's interpretation; `GRAPH_WEIGHT = 0.2` is a starting value, not tuned.
