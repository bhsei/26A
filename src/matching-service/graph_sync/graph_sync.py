#!/usr/bin/env python3
"""
Copies the data needed for graph ranking from PostgreSQL to Neo4j (REQ-ML-008).
Owners: Levis and Alba. Design: docs/design/database.md, section 7.

Every run:
  1. removes candidates that no longer exist in PostgreSQL, before every
     rebuild attempt, so deleted accounts leave the graph even if rebuilds fail;
  2. merges all nodes and relationships, stamped with the run's syncId, and
     removes anything not stamped only after a complete copy, so a failed
     rebuild keeps the previous graph;
  3. compares the counts with PostgreSQL.

Usage:
  python graph_sync.py             # single run: exit code 0 = success,
                                   # 1 = sync failed, 2 = configuration error
  python graph_sync.py --loop 300  # every 300 s, survives failures

Setup and environment variables: README.md in this directory.
"""

import argparse
import logging
import os
import sys
import time
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

import psycopg
from dotenv import load_dotenv
from neo4j import GraphDatabase

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)-7s %(message)s",
                    datefmt="%H:%M:%S")
log = logging.getLogger("graph_sync")
logging.getLogger("neo4j").setLevel(logging.WARNING)  # hide "already exists" notices


def _load_root_env():
    """Load the nearest .env (the repository one) for local runs. Variables
    already set, e.g. by Docker Compose, are never overridden."""
    for parent in list(Path(__file__).resolve().parents)[:4]:
        env_file = parent / ".env"
        if env_file.is_file():
            load_dotenv(dotenv_path=env_file)
            return env_file
    return None


ENV_FILE = _load_root_env()

BATCH = 1000
RETRIES = 3          # REQ-ML-008: three retries before keeping the previous graph
BACKOFF_S = 5        # waits 5 s, 10 s, 15 s between attempts
EXPECTED_PG_ROLE = "matching_readonly"

NEO4J_URI = os.environ.get("NEO4J_URI", "bolt://localhost:7687")
NEO4J_AUTH = (os.environ.get("NEO4J_USER", "neo4j"),
              os.environ.get("NEO4J_PASSWORD", ""))

FAIL_REBUILD = os.environ.get("GRAPH_SYNC_FAIL_REBUILD") == "1"   # TEST ONLY


def database_url():
    """MATCHING_DATABASE_URL without Prisma's "?schema=" parameter, which
    psycopg rejects (same rule as main.py)."""
    raw = os.environ.get("MATCHING_DATABASE_URL")
    if not raw:
        raise RuntimeError("MATCHING_DATABASE_URL must be set (read-only role)")
    parsed = urlparse(raw)
    query = parse_qs(parsed.query)
    query.pop("schema", None)
    return urlunparse(parsed._replace(query=urlencode(query, doseq=True)))


def check_config():
    url = database_url()
    if len(NEO4J_AUTH[1]) < 8:
        raise RuntimeError("NEO4J_PASSWORD must have at least 8 characters")
    return url


# ================================================================== filters
# Deleted accounts have no row left in users (REQ-FUNC-004).
ACTIVE_CANDIDATE = "u.role = 'CANDIDATE'"
LIVE_CARD = "c.status <> 'DELETED'"          # REQ-FUNC-009 soft delete

# Graph relationship type -> swipes.action literal
SWIPE_ACTIONS = {
    "LIKED": "LIKE",
    "PASSED": "PASS",
    "GREEN_FLAGGED": "GREEN_FLAG",
    "RED_FLAGGED": "RED_FLAG",
}

# ====================================================================== SQL
# camelCase aliases MUST be double-quoted, otherwise PostgreSQL folds them to
# lowercase and the Cypher side reads null. Every id is cast to text, so
# graph keys equal the cardId strings of POST /internal/matching/rank.
SQL_CANDIDATE_IDS = f"SELECT u.id::text AS id FROM users u WHERE {ACTIVE_CANDIDATE}"


def swipe_sql(action):
    return ('SELECT s.candidate_id::text AS "candidateId", s.card_id::text AS "cardId" '
            "FROM swipes s "
            "JOIN cards c ON c.id = s.card_id "
            "JOIN users u ON u.id = s.candidate_id "
            f"WHERE s.action = '{action}' AND {LIVE_CARD} AND {ACTIVE_CANDIDATE}")


def rel_cypher(a_label, a_key, rel, b_label, b_key):
    return (f"UNWIND $rows AS r "
            f"MATCH (a:{a_label} {{id: r.{a_key}}}) "
            f"MATCH (b:{b_label} {{id: r.{b_key}}}) "
            f"MERGE (a)-[x:{rel}]->(b) SET x.syncId = $sid "
            f"RETURN count(x) AS n")


# (graph key, SQL, Cypher). Nodes first, then relationships.
# Keys are node labels (PascalCase) or relationship types (UPPER_CASE).
STEPS = [
    ("Candidate", SQL_CANDIDATE_IDS,
     "UNWIND $rows AS r MERGE (n:Candidate {id: r.id}) "
     "SET n.syncId = $sid RETURN count(n) AS n"),
    ("Company", "SELECT co.id::text AS id FROM companies co",
     "UNWIND $rows AS r MERGE (n:Company {id: r.id}) "
     "SET n.syncId = $sid REMOVE n.sector RETURN count(n) AS n"),
    ("Card",
     "SELECT c.id::text AS id, c.kind::text AS kind, c.status::text AS status, "
     f'c.published_at AS "publishedAt" FROM cards c WHERE {LIVE_CARD}',
     "UNWIND $rows AS r MERGE (n:Card {id: r.id}) "
     "SET n.kind = r.kind, n.status = r.status, n.publishedAt = r.publishedAt, "
     "n.syncId = $sid RETURN count(n) AS n"),
    ("Tag", "SELECT t.id::text AS id, t.type::text AS type, t.label FROM tags t",
     "UNWIND $rows AS r MERGE (n:Tag {id: r.id}) "
     "SET n.type = r.type, n.label = r.label, n.syncId = $sid REMOVE n.slug "
     "RETURN count(n) AS n"),
    ("BELONGS_TO",
     'SELECT c.id::text AS "cardId", c.company_id::text AS "companyId" '
     f"FROM cards c WHERE c.company_id IS NOT NULL AND {LIVE_CARD}",
     rel_cypher("Card", "cardId", "BELONGS_TO", "Company", "companyId")),
    ("TAGGED_WITH",
     'SELECT ct.card_id::text AS "cardId", ct.tag_id::text AS "tagId" '
     f"FROM card_tags ct JOIN cards c ON c.id = ct.card_id WHERE {LIVE_CARD}",
     rel_cypher("Card", "cardId", "TAGGED_WITH", "Tag", "tagId")),
    ("INTERESTED_IN",
     'SELECT ct.candidate_id::text AS "candidateId", ct.tag_id::text AS "tagId" '
     "FROM candidate_tags ct JOIN users u ON u.id = ct.candidate_id "
     f"WHERE {ACTIVE_CANDIDATE}",
     rel_cypher("Candidate", "candidateId", "INTERESTED_IN", "Tag", "tagId")),
] + [
    (rel, swipe_sql(action), rel_cypher("Candidate", "candidateId", rel, "Card", "cardId"))
    for rel, action in SWIPE_ACTIONS.items()
]

CONSTRAINTS = [
    "CREATE CONSTRAINT candidate_id IF NOT EXISTS FOR (c:Candidate) REQUIRE c.id IS UNIQUE",
    "CREATE CONSTRAINT card_id IF NOT EXISTS FOR (c:Card) REQUIRE c.id IS UNIQUE",
    "CREATE CONSTRAINT company_id IF NOT EXISTS FOR (c:Company) REQUIRE c.id IS UNIQUE",
    "CREATE CONSTRAINT tag_id IF NOT EXISTS FOR (t:Tag) REQUIRE t.id IS UNIQUE",
]

# Run in auto-commit sessions only (CALL ... IN TRANSACTIONS).
SWEEP_RELS = ("MATCH ()-[x]->() WHERE x.syncId IS NULL OR x.syncId <> $sid "
              "CALL (x) { DELETE x } IN TRANSACTIONS OF 1000 ROWS")
SWEEP_NODES = ("MATCH (n) WHERE (n:Candidate OR n:Card OR n:Company OR n:Tag) "
               "AND (n.syncId IS NULL OR n.syncId <> $sid) "
               "CALL (n) { DETACH DELETE n } IN TRANSACTIONS OF 1000 ROWS")


# ================================================================ helpers
def _write(tx, cypher, rows, sid):
    return tx.run(cypher, rows=rows, sid=sid).single()["n"]


def copy(pg, neo, sql, cypher, sid):
    """Stream one SQL result into Neo4j. Returns (rows read, elements written)."""
    read = written = 0
    with pg.cursor() as cur:
        cur.execute(sql)
        cols = [d.name for d in cur.description]
        while rows := cur.fetchmany(BATCH):
            batch = [dict(zip(cols, r)) for r in rows]
            written += neo.execute_write(_write, cypher, batch, sid)
            read += len(batch)
    return read, written


def log_pg_role(pg):
    """Evidence that the sync never runs as the owner role."""
    with pg.cursor() as cur:
        cur.execute("SELECT current_user")
        role = cur.fetchone()[0]
    if role == EXPECTED_PG_ROLE:
        log.info("postgres role: %s (read-only)", role)
    else:
        log.warning("postgres role: %s, expected %s: check MATCHING_DATABASE_URL",
                    role, EXPECTED_PG_ROLE)


def check_swipe_actions(pg):
    with pg.cursor() as cur:
        cur.execute("SELECT DISTINCT action::text FROM swipes")
        present = {r[0] for r in cur.fetchall()}
    unmapped = present - set(SWIPE_ACTIONS.values())
    if unmapped:
        log.warning("swipe actions with no graph mapping: %s", sorted(unmapped))


# ================================================= step 1: deletion guarantee
def differential_delete(pg, neo):
    """Remove candidates gone from PostgreSQL, in their own transactions."""
    with pg.cursor() as cur:
        cur.execute(SQL_CANDIDATE_IDS)
        pg_ids = {r[0] for r in cur.fetchall()}
    graph_ids = neo.execute_read(
        lambda tx: [r["id"] for r in tx.run("MATCH (c:Candidate) RETURN c.id AS id")])
    gone = sorted(set(graph_ids) - pg_ids)
    for i in range(0, len(gone), BATCH):
        neo.execute_write(
            lambda tx, ids: tx.run(
                "UNWIND $ids AS id MATCH (c:Candidate {id: id}) DETACH DELETE c",
                ids=ids).consume(),
            gone[i:i + BATCH])
    log.info("differential deletion: %d candidate(s) removed (24h guarantee)", len(gone))
    return len(gone)


# ========================================================= step 2: rebuild
def rebuild(pg, neo, sid):
    expected = {}
    for key, sql, cypher in STEPS:
        read, written = copy(pg, neo, sql, cypher, sid)
        expected[key] = read
        level = logging.INFO if read == written else logging.WARNING
        log.log(level, "%-14s read %6d  written %6d", key, read, written)
        if FAIL_REBUILD:   # test only: fail after a partial copy
            raise RuntimeError("injected rebuild failure (GRAPH_SYNC_FAIL_REBUILD=1)")
    return expected


def sweep(neo, sid):
    rels = neo.run(SWEEP_RELS, sid=sid).consume().counters
    nodes = neo.run(SWEEP_NODES, sid=sid).consume().counters
    log.info("sweep: %d stale relationship(s), %d stale node(s) removed",
             rels.relationships_deleted, nodes.nodes_deleted)


def verify(neo, expected):
    parts = []
    for key in expected:
        pattern = f"()-[:{key}]->()" if key.isupper() else f"(:{key})"
        parts.append(f"COUNT {{ {pattern} }} AS `{key}`")
    actual = dict(neo.run("RETURN " + ", ".join(parts)).single())
    log.info("neo4j holds: %s", actual)
    diff = {k: (expected[k], actual[k]) for k in expected if expected[k] != actual[k]}
    if diff:
        raise RuntimeError(f"count mismatch (postgres, neo4j): {diff}")
    log.info("counts OK: graph matches PostgreSQL")


# =================================================================== driver
def sync_once(db_url):
    t0 = time.time()
    sid = int(t0 * 1000)
    with GraphDatabase.driver(NEO4J_URI, auth=NEO4J_AUTH) as driver, \
            psycopg.connect(db_url, connect_timeout=3,
                            options="-c default_transaction_read_only=on") as pg, \
            driver.session() as neo:
        pg.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ  # one snapshot

        for cypher in CONSTRAINTS:
            neo.run(cypher).consume()
        log_pg_role(pg)
        check_swipe_actions(pg)

        for attempt in range(1, RETRIES + 2):
            try:
                differential_delete(pg, neo)
            except Exception as exc:                      # noqa: BLE001
                log.error("removing deleted candidates failed: %s", exc)
                pg.rollback()
                return False   # retried at the next run
            try:
                expected = rebuild(pg, neo, sid)
                sweep(neo, sid)
                verify(neo, expected)
                pg.commit()
                log.info("sync finished in %.2fs (attempt %d)", time.time() - t0, attempt)
                return True
            except Exception as exc:                      # noqa: BLE001
                pg.rollback()
                log.warning("rebuild attempt %d/%d failed: %s", attempt, RETRIES + 1, exc)
                if attempt <= RETRIES:
                    time.sleep(BACKOFF_S * attempt)
        log.error("rebuild failed after %d retries: previous graph kept "
                  "(deletions from step 1 already applied)", RETRIES)
        return False


def main():
    parser = argparse.ArgumentParser(description="Copy PostgreSQL into the Neo4j graph.")
    parser.add_argument("--loop", type=int, metavar="SECONDS",
                        help="run forever, every SECONDS seconds")
    args = parser.parse_args()
    try:
        db_url = check_config()
    except RuntimeError as exc:
        log.error("configuration error: %s", exc)
        sys.exit(2)
    log.info("environment: %s", ENV_FILE or "process environment only")

    if args.loop:
        log.info("loop mode: every %ds", args.loop)
        while True:
            try:
                sync_once(db_url)
            except Exception:                              # noqa: BLE001
                log.exception("sync run failed; next run in %ds", args.loop)
            time.sleep(args.loop)
    else:
        try:
            ok = sync_once(db_url)
        except Exception:                                  # noqa: BLE001
            log.exception("sync run failed")
            ok = False
        sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
