# Graph sync

Copies the data needed for graph ranking from PostgreSQL to Neo4j
(REQ-ML-008). Design: [database.md, section 7](../../../docs/design/database.md#7-neo4j-graph-store-planned).

Needs Python 3.10+, Neo4j 5.26 and the `matching_readonly` PostgreSQL role
([setup](../../backend/README.md#read-only-role-for-the-matching-service)).

```bash
pip install -r requirements.txt
python graph_sync.py             # one run, exit code 0 = success
python graph_sync.py --loop 300  # every 5 minutes
```

| Variable | Value |
|----------|-------|
| `MATCHING_DATABASE_URL` | `postgresql://matching_readonly:<password>@localhost:5432/adoptajob` |
| `NEO4J_URI` | `bolt://localhost:7687` (default) |
| `NEO4J_USER` | `neo4j` (default) |
| `NEO4J_PASSWORD` | Your local Neo4j password |
| `GRAPH_SYNC_FAIL_REBUILD` | Tests only: `1` makes every rebuild fail, to check that deleted accounts still leave the graph |
