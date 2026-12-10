# Graph sync

Copies the data needed for graph ranking from PostgreSQL to Neo4j
(REQ-ML-008). Design: [database.md, section 7](../../../docs/design/database.md#7-neo4j-graph-store-planned)
and [neo4j-graph.md](../../../docs/design/neo4j-graph.md). Ranking queries:
[recommendation.cypher](recommendation.cypher). Validation steps:
[NEO4J_GRAPH_TEST.md](../../../docs/testing/NEO4J_GRAPH_TEST.md).

Needs Python 3.10+, Neo4j 5.26 and the `matching_readonly` PostgreSQL role
([setup](../../backend/README.md#read-only-role-for-the-matching-service)).

Start Neo4j and PostgreSQL from the repository root with
`docker compose up -d postgres neo4j`; the Neo4j browser is at
`http://localhost:7474` (user `neo4j`, password `NEO4J_PASSWORD` from `.env`).

## Scheduled sync (Docker Compose)

`docker compose up -d graph-sync` builds this directory's `Dockerfile` and runs
the sync every 5 minutes, as `matching_readonly`. Set `GRAPH_SYNC_INTERVAL_S`
in `.env` to change the interval (REQ-ML-008 allows at most 15 minutes).
Follow it with `docker compose logs -f graph-sync`. A failed run is logged and
retried at the next interval.

## Manual run

```bash
pip install -r requirements.txt
python graph_sync.py             # one run: 0 = success, 1 = failed, 2 = bad settings
python graph_sync.py --loop 300  # every 5 minutes
```

| Variable | Value |
|----------|-------|
| `MATCHING_DATABASE_URL` | `postgresql://matching_readonly:<password>@localhost:5432/adoptajob` |
| `NEO4J_URI` | `bolt://localhost:7687` (default) |
| `NEO4J_USER` | `neo4j` (default) |
| `NEO4J_PASSWORD` | `NEO4J_PASSWORD` from the root `.env` |
| `GRAPH_SYNC_FAIL_REBUILD` | Tests only: `1` makes every rebuild fail, to check that deleted accounts still leave the graph |
