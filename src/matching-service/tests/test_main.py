import os
import sys
from pathlib import Path
from datetime import datetime, timezone
from unittest.mock import MagicMock, patch

import pytest
import torch
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Set required env vars BEFORE importing main
os.environ.setdefault("MATCHING_DATABASE_URL", "postgresql://matching_readonly:pass@localhost:5432/adoptajob?schema=public")
os.environ.setdefault("MATCHING_SERVICE_API_KEY", "test-secret-key")
os.environ.setdefault("NEO4J_PASSWORD", "test-neo4j-pass")


os.environ.setdefault("MATCHING_DATABASE_URL", "postgresql://matching_readonly:pass@localhost:5432/adoptajob?schema=public")
os.environ.setdefault("MATCHING_SERVICE_API_KEY", "test-secret-key")
os.environ.setdefault("NEO4J_PASSWORD", "test-neo4j-pass")

import main  # noqa: E402


class FakeEmbeddingModel:
    """Deterministic lightweight embedder for fast unit tests without HuggingFace."""

    def encode(self, texts, convert_to_tensor=True):
        vectors = []
        for t in texts:
            tl = t.lower()
            # Dimension 0: Python/Backend, Dimension 1: Frontend/React, Dimension 2: Marketing
            v = [0.05, 0.05, 0.05]
            if any(k in tl for k in ("python", "fastapi", "backend", "sql")):
                v[0] = 1.0
            if any(k in tl for k in ("react", "frontend", "css", "typescript")):
                v[1] = 1.0
            if any(k in tl for k in ("marketing", "seo", "brand")):
                v[2] = 1.0
            tensor = torch.tensor(v, dtype=torch.float32)
            tensor = tensor / tensor.norm()
            vectors.append(tensor)
        return torch.stack(vectors)


@pytest.fixture(autouse=True)
def reset_state(monkeypatch):
    """Isolate embedding cache and model across every test."""
    main._embedding_cache.clear()
    monkeypatch.setattr(main, "get_model", lambda: FakeEmbeddingModel())
    monkeypatch.setattr(main, "MATCHING_API_KEY", "test-secret-key")


def make_mock_pg(eligible_cards, profile=None, candidate_tags=None, flag_swipes=None, card_tags=None):
    """Build a mock psycopg connection returning scripted query results in order."""
    cur = MagicMock()
    cur.fetchall.side_effect = [
        eligible_cards,
        candidate_tags or [],
        flag_swipes or [],
        card_tags or [],
    ]
    cur.fetchone.return_value = profile

    conn = MagicMock()
    conn.__enter__.return_value = conn
    conn.cursor.return_value.__enter__.return_value = cur
    return conn


# ---------------------------------------------------------------------------
# 1. API & Security Tests
# ---------------------------------------------------------------------------
def test_health_endpoint():
    client = TestClient(main.app)
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_auth_rejects_missing_or_wrong_key():
    client = TestClient(main.app)
    res_missing = client.post("/internal/matching/rank", json={"candidateId": "cand-1"})
    assert res_missing.status_code == 401

    res_wrong = client.post(
        "/internal/matching/rank",
        headers={"X-API-Key": "wrong-key"},
        json={"candidateId": "cand-1"},
    )
    assert res_wrong.status_code == 401


def test_auth_500_when_server_key_unconfigured(monkeypatch):
    monkeypatch.setattr(main, "MATCHING_API_KEY", None)
    client = TestClient(main.app)
    res = client.post(
        "/internal/matching/rank",
        headers={"X-API-Key": "any"},
        json={"candidateId": "cand-1"},
    )
    assert res.status_code == 500


def test_get_clean_database_url_strips_schema(monkeypatch):
    monkeypatch.setenv("MATCHING_DATABASE_URL", "postgresql://u:p@localhost:5432/db?schema=public&sslmode=disable")
    cleaned = main.get_clean_database_url()
    assert "schema=" not in cleaned
    assert "sslmode=disable" in cleaned


def test_get_clean_database_url_raises_if_missing(monkeypatch):
    monkeypatch.delenv("MATCHING_DATABASE_URL", raising=False)
    with pytest.raises(RuntimeError):
        main.get_clean_database_url()


# ---------------------------------------------------------------------------
# 2. Cold Start & Semantic Ranking Tests
# ---------------------------------------------------------------------------
def test_cold_start_sorts_by_published_at_desc():
    t_old = datetime(2026, 10, 1, tzinfo=timezone.utc)
    t_new = datetime(2026, 11, 1, tzinfo=timezone.utc)
    cards = [
        {"id": "card-old", "company_id": "comp-1", "title": "Job Old", "published_at": t_old},
        {"id": "card-new", "company_id": "comp-2", "title": "Job New", "published_at": t_new},
    ]
    mock_conn = make_mock_pg(eligible_cards=cards)

    with patch("psycopg.connect", return_value=mock_conn):
        client = TestClient(main.app)
        res = client.post(
            "/internal/matching/rank",
            headers={"X-API-Key": "test-secret-key", "X-Request-Id": "req-cold-1"},
            json={"candidateId": "cand-1"},
        )

    assert res.status_code == 200
    assert res.headers["X-Request-Id"] == "req-cold-1"
    body = res.json()
    assert [i["cardId"] for i in body["items"]] == ["card-new", "card-old"]
    assert all(i["score"] == 0.0 for i in body["items"])


def test_semantic_ranking_and_feed_endpoint():
    t1 = datetime(2026, 11, 1, tzinfo=timezone.utc)
    cards = [
        {"id": "card-mkt", "company_id": "comp-1", "title": "SEO Marketing Lead", "published_at": t1},
        {"id": "card-py", "company_id": "comp-2", "title": "Python FastAPI Developer", "published_at": t1},
    ]
    profile = {"education_level": "MASTER", "years_experience": 2}
    tags = [{"label": "Python", "type": "SKILL"}]
    mock_conn = make_mock_pg(eligible_cards=cards, profile=profile, candidate_tags=tags)

    with patch("psycopg.connect", return_value=mock_conn), patch.object(main, "get_collaborative_scores", return_value={}):
        ranked = main.get_recommended_feed("cand-1")

    assert ranked[0][0]["id"] == "card-py"
    assert ranked[0][1] > ranked[1][1]
    assert len(main._embedding_cache) == 3  # 1 candidate text + 2 card texts


# ---------------------------------------------------------------------------
# 3. Red Flags Tests (Hide similar jobs from same company)
# ---------------------------------------------------------------------------
def test_red_flag_hides_similar_job_from_same_company_only():
    t1 = datetime(2026, 11, 1, tzinfo=timezone.utc)
    cards = [
        # Similar Python job at SAME company -> MUST BE HIDDEN
        {"id": "card-py-same-co", "company_id": "comp-bad", "title": "Senior Python Backend Engineer", "published_at": t1},
        # Different role (Marketing) at SAME company -> MUST STAY
        {"id": "card-mkt-same-co", "company_id": "comp-bad", "title": "Marketing Specialist", "published_at": t1},
        # Similar Python job at DIFFERENT company -> MUST STAY
        {"id": "card-py-other-co", "company_id": "comp-good", "title": "Python FastAPI Engineer", "published_at": t1},
    ]
    flag_swipes = [
        {
            "action": "RED_FLAG",
            "id": "card-red-1",
            "company_id": "comp-bad",
            "kind": "JOB",
            "title": "Python Backend Developer",
            "description": "FastAPI and SQL",
            "location": "Paris",
            "contract_type": "FULL_TIME",
        }
    ]
    profile = {"education_level": "MASTER", "years_experience": 3}
    mock_conn = make_mock_pg(eligible_cards=cards, profile=profile, flag_swipes=flag_swipes)

    with patch("psycopg.connect", return_value=mock_conn), patch.object(main, "get_collaborative_scores", return_value={}):
        ranked = main.get_recommended_feed("cand-1")

    returned_ids = [c["id"] for c, _ in ranked]
    assert "card-py-same-co" not in returned_ids
    assert "card-mkt-same-co" in returned_ids
    assert "card-py-other-co" in returned_ids


def test_red_flag_on_company_card_hides_all_company_jobs():
    t1 = datetime(2026, 11, 1, tzinfo=timezone.utc)
    cards = [
        {"id": "card-1", "company_id": "comp-blocked", "title": "Marketing Role", "published_at": t1},
        {"id": "card-2", "company_id": "comp-ok", "title": "Marketing Role", "published_at": t1},
    ]
    flag_swipes = [
        {
            "action": "RED_FLAG",
            "id": "card-company-1",
            "company_id": "comp-blocked",
            "kind": "COMPANY",
            "title": "Toxic Corp",
            "description": "",
            "location": None,
            "contract_type": None,
        }
    ]
    mock_conn = make_mock_pg(eligible_cards=cards, flag_swipes=flag_swipes)

    with patch("psycopg.connect", return_value=mock_conn), patch.object(main, "get_collaborative_scores", return_value={}):
        ranked = main.get_recommended_feed("cand-1")

    assert [c["id"] for c, _ in ranked] == ["card-2"]


# ---------------------------------------------------------------------------
# 4. Green Flags Tests (REQ-ML-003)
# ---------------------------------------------------------------------------
def test_green_flag_boosts_similar_jobs():
    t1 = datetime(2026, 11, 1, tzinfo=timezone.utc)
    cards = [
        {"id": "card-mkt", "company_id": "comp-1", "title": "SEO Marketing Specialist", "published_at": t1},
        {"id": "card-react", "company_id": "comp-2", "title": "React Frontend Developer", "published_at": t1},
    ]
    # Candidate has NO profile/tags yet, only a GREEN_FLAG on a React job
    flag_swipes = [
        {
            "action": "GREEN_FLAG",
            "id": "card-green-1",
            "company_id": "comp-3",
            "kind": "JOB",
            "title": "Frontend React TypeScript Engineer",
            "description": "CSS and UI",
            "location": "Remote",
            "contract_type": "FULL_TIME",
        }
    ]
    mock_conn = make_mock_pg(eligible_cards=cards, flag_swipes=flag_swipes)

    with patch("psycopg.connect", return_value=mock_conn), patch.object(main, "get_collaborative_scores", return_value={}):
        ranked = main.get_recommended_feed("cand-1")

    assert ranked[0][0]["id"] == "card-react"
    assert ranked[0][1] > ranked[1][1]


# ---------------------------------------------------------------------------
# 5. Neo4j Collaborative Filtering & Fallback Tests
# ---------------------------------------------------------------------------
def test_neo4j_collaborative_filtering_boosts_co_liked_card():
    t1 = datetime(2026, 11, 1, tzinfo=timezone.utc)
    cards = [
        {"id": "card-a", "company_id": "comp-1", "title": "Python Developer", "published_at": t1},
        {"id": "card-b", "company_id": "comp-2", "title": "Python Engineer", "published_at": t1},
    ]
    profile = {"education_level": "BACHELOR", "years_experience": 1}
    mock_conn = make_mock_pg(eligible_cards=cards, profile=profile)

    fake_session = MagicMock()
    fake_session.__enter__.return_value = fake_session
    fake_session.run.return_value = [
        {"cardId": "card-b", "coLikes": 4},
        {"cardId": "card-a", "coLikes": 1},
    ]
    fake_driver = MagicMock()
    fake_driver.session.return_value = fake_session

    with patch("psycopg.connect", return_value=mock_conn), patch.object(main, "get_neo4j_driver", return_value=fake_driver):
        ranked = main.get_recommended_feed("cand-1")

    assert ranked[0][0]["id"] == "card-b"
    assert ranked[0][1] > ranked[1][1]


def test_neo4j_slow_or_error_falls_back_gracefully():
    fake_session = MagicMock()
    fake_session.__enter__.return_value = fake_session
    fake_session.run.side_effect = TimeoutError("Neo4j query exceeded 250ms")
    fake_driver = MagicMock()
    fake_driver.session.return_value = fake_session

    with patch.object(main, "get_neo4j_driver", return_value=fake_driver):
        scores = main.get_collaborative_scores("cand-1", ["card-a", "card-b"])

    # Must not raise; must fall back cleanly to empty dict
    assert scores == {}