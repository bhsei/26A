import logging
import os
import secrets
import threading
from collections import OrderedDict
from pathlib import Path
from typing import Optional
from urllib.parse import parse_qs, urlencode, urlunparse, urlparse

import psycopg
import torch
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Response, status
from neo4j import GraphDatabase
from psycopg.rows import dict_row
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer, util

# Load .env from the repository root (26A/.env) when running locally. Inside the
# Docker image main.py sits at /app/main.py, which has no repository root above
# it, so skip the file there and rely on the environment that Compose passes in.
_parents = Path(__file__).resolve().parents
if len(_parents) > 2:
    env_path = _parents[2] / ".env"
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)


def get_clean_database_url() -> str:
    raw_url = os.getenv("MATCHING_DATABASE_URL")
    if not raw_url:
        raise RuntimeError("MATCHING_DATABASE_URL must be set (read-only role required)")
    parsed = urlparse(raw_url)
    query_params = parse_qs(parsed.query)
    query_params.pop("schema", None)
    clean_query = urlencode(query_params, doseq=True)
    return urlunparse(parsed._replace(query=clean_query))


DATABASE_URL = get_clean_database_url()
MATCHING_API_KEY = os.getenv("MATCHING_SERVICE_API_KEY")

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "")
NEO4J_QUERY_TIMEOUT = float(os.getenv("NEO4J_QUERY_TIMEOUT", "0.25"))  # 250 ms max

RED_FLAG_SIMILARITY_THRESHOLD = float(os.getenv("RED_FLAG_SIMILARITY_THRESHOLD", "0.70"))
GREEN_FLAG_WEIGHT = float(os.getenv("GREEN_FLAG_WEIGHT", "0.1"))
GRAPH_COLLAB_WEIGHT = float(os.getenv("GRAPH_COLLAB_WEIGHT", "0.15"))

app = FastAPI()

logger = logging.getLogger("matching-service")
logging.basicConfig(level=logging.INFO)


def verify_api_key(x_api_key: Optional[str] = Header(default=None)):
    if not MATCHING_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Matching service API key is not configured",
        )
    if not x_api_key or not secrets.compare_digest(x_api_key, MATCHING_API_KEY):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-API-Key",
        )


# Lazy/singleton model loader so unit tests can mock it without downloading weights
_model: Optional[SentenceTransformer] = None
_model_lock = threading.Lock()


def get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                _model = SentenceTransformer("all-MiniLM-L6-v2")
    return _model


# Lazy/singleton Neo4j driver with tight timeout for fast fallback
_neo4j_driver = None
_neo4j_lock = threading.Lock()


def get_neo4j_driver():
    global _neo4j_driver
    if not NEO4J_PASSWORD:
        return None
    if _neo4j_driver is None:
        with _neo4j_lock:
            if _neo4j_driver is None:
                _neo4j_driver = GraphDatabase.driver(
                    NEO4J_URI,
                    auth=(NEO4J_USER, NEO4J_PASSWORD),
                    connection_timeout=0.3,
                    max_transaction_retry_time=0.2,
                )
    return _neo4j_driver


# Embeddings cache: text -> vector (REQ-PERF-001)
EMBEDDING_CACHE_SIZE = int(os.getenv("EMBEDDING_CACHE_SIZE", "50000"))
_embedding_cache: "OrderedDict[str, torch.Tensor]" = OrderedDict()
_embedding_lock = threading.Lock()


def embed(texts: list[str]) -> torch.Tensor:
    """Embeddings of `texts`, in order, encoding only texts not seen before."""
    if not texts:
        return torch.empty((0, 384))
    with _embedding_lock:
        missing = [t for t in dict.fromkeys(texts) if t not in _embedding_cache]
        if missing:
            encoded = get_model().encode(missing, convert_to_tensor=True)
            for text, vector in zip(missing, encoded):
                _embedding_cache[text] = vector
        for text in texts:
            _embedding_cache.move_to_end(text)
        vectors = torch.stack([_embedding_cache[t] for t in texts])
        while len(_embedding_cache) > EMBEDDING_CACHE_SIZE:
            _embedding_cache.popitem(last=False)
    return vectors


def build_card_text(card: dict, tags_str: str) -> str:
    return (
        f"{card['title']}. {card.get('description') or ''} "
        f"Location: {card.get('location') or ''}. "
        f"Contract: {card.get('contract_type') or ''}. Tags: {tags_str}"
    )


def get_collaborative_scores(candidate_id: str, card_ids: list[str]) -> dict[str, float]:
    """
    Query Neo4j for 'people who liked the same jobs' collaborative filtering signal.
    Returns normalized scores in [0.0, 1.0] per cardId.
    Falls back immediately to empty dict if Neo4j is slow, unreachable, or unconfigured.
    """
    if not card_ids:
        return {}
    driver = get_neo4j_driver()
    if driver is None:
        return {}

    cypher = """
    MATCH (me:Candidate {id: $candidateId})-[:LIKED|GREEN_FLAGGED]->(liked:Card)
          <-[:LIKED|GREEN_FLAGGED]-(other:Candidate)
          -[:LIKED|GREEN_FLAGGED]->(rec:Card)
    WHERE rec.id IN $cardIds AND other.id <> $candidateId
    RETURN rec.id AS cardId, count(DISTINCT other) AS coLikes
    """
    try:
        with driver.session() as session:
            result = session.run(
                cypher,
                {"candidateId": candidate_id, "cardIds": [str(cid) for cid in card_ids]},
                timeout=NEO4J_QUERY_TIMEOUT,
            )
            counts = {str(record["cardId"]): int(record["coLikes"]) for record in result}
        if not counts:
            return {}
        max_likes = max(counts.values())
        return {cid: (count / max_likes) for cid, count in counts.items()}
    except Exception as exc:  # noqa: BLE001
        logger.warning("Neo4j collaborative lookup failed or timed out; falling back (%s)", type(exc).__name__)
        return {}


class RankRequest(BaseModel):
    candidateId: str
    limit: Optional[int] = None


def get_recommended_feed(candidate_id: str, limit: Optional[int] = None):
    with psycopg.connect(DATABASE_URL, row_factory=dict_row, connect_timeout=3) as conn:
        with conn.cursor() as cur:
            # -------------------------------------------------------------
            # 1. HARD RULES (SQL): Only published cards not yet swiped
            # -------------------------------------------------------------
            cur.execute(
                """
                SELECT c.*
                FROM cards c
                WHERE c.status = 'PUBLISHED'
                  AND c.published_at IS NOT NULL
                  AND NOT EXISTS (
                      SELECT 1
                      FROM swipes s
                      WHERE s.card_id = c.id
                        AND s.candidate_id = %s::uuid
                  )
                """,
                (candidate_id,),
            )
            eligible_cards = cur.fetchall()

            if not eligible_cards:
                return []

            # -------------------------------------------------------------
            # 2. FETCH CANDIDATE PROFILE, TAGS & FLAG SWIPES
            # -------------------------------------------------------------
            cur.execute(
                """
                SELECT education_level, years_experience
                FROM candidate_profiles
                WHERE user_id = %s::uuid
                """,
                (candidate_id,),
            )
            profile = cur.fetchone()

            cur.execute(
                """
                SELECT t.label, t.type
                FROM candidate_tags ct
                JOIN tags t ON t.id = ct.tag_id
                WHERE ct.candidate_id = %s::uuid
                """,
                (candidate_id,),
            )
            candidate_tags = cur.fetchall()

            # Fetch candidate's RED_FLAG and GREEN_FLAG cards to apply company blocks and boosts
            cur.execute(
                """
                SELECT s.action::text AS action, c.id, c.company_id, c.kind::text AS kind,
                       c.title, c.description, c.location, c.contract_type
                FROM swipes s
                JOIN cards c ON c.id = s.card_id
                WHERE s.candidate_id = %s::uuid
                  AND s.action IN ('RED_FLAG', 'GREEN_FLAG')
                """,
                (candidate_id,),
            )
            flag_swipes = cur.fetchall()

            red_flag_cards = [r for r in flag_swipes if r["action"] == "RED_FLAG"]
            green_flag_cards = [r for r in flag_swipes if r["action"] == "GREEN_FLAG"]

            # Gather tags for both eligible cards and flagged cards in one deterministic query
            all_card_ids = list({c["id"] for c in eligible_cards} | {c["id"] for c in flag_swipes})
            cur.execute(
                """
                SELECT ct.card_id, string_agg(t.label, ', ' ORDER BY t.type, t.label) AS labels
                FROM card_tags ct
                JOIN tags t ON t.id = ct.tag_id
                WHERE ct.card_id = ANY(%s::uuid[])
                GROUP BY ct.card_id
                """,
                (all_card_ids,),
            )
            card_tags_map = {row["card_id"]: row["labels"] for row in cur.fetchall()}

    # -------------------------------------------------------------
    # 3. RED FLAG FILTERING (Hide similar jobs from same company)
    # -------------------------------------------------------------
    if red_flag_cards:
        blocked_company_ids = {
            r["company_id"] for r in red_flag_cards if r.get("kind") == "COMPANY"
        }
        red_job_cards = [r for r in red_flag_cards if r.get("kind") != "COMPANY"]
        red_job_texts = [build_card_text(r, card_tags_map.get(r["id"], "")) for r in red_job_cards]
        red_job_embs = embed(red_job_texts) if red_job_texts else None

        filtered_cards = []
        for card in eligible_cards:
            comp_id = card.get("company_id")
            if comp_id in blocked_company_ids:
                continue

            # Check similarity against red-flagged jobs from the SAME company
            same_company_red_indices = [
                idx for idx, r in enumerate(red_job_cards) if r.get("company_id") == comp_id
            ]
            if same_company_red_indices and red_job_embs is not None:
                card_emb = embed([build_card_text(card, card_tags_map.get(card["id"], ""))])[0]
                company_red_embs = red_job_embs[same_company_red_indices]
                max_red_sim = float(util.cos_sim(card_emb, company_red_embs).max())
                if max_red_sim >= RED_FLAG_SIMILARITY_THRESHOLD:
                    continue

            filtered_cards.append(card)
        eligible_cards = filtered_cards

    if not eligible_cards:
        return []

    # -------------------------------------------------------------
    # 4. COLD-START FALLBACK (if no profile, no tags, and no green flags)
    # -------------------------------------------------------------
    has_profile_info = profile and (
        profile.get("education_level") or profile.get("years_experience") is not None
    )
    if not candidate_tags and not has_profile_info and not green_flag_cards:
        eligible_cards.sort(
            key=lambda c: c["published_at"].timestamp() if c["published_at"] else 0,
            reverse=True,
        )
        selected = eligible_cards[:limit] if limit else eligible_cards
        return [(card, 0.0) for card in selected]

    # -------------------------------------------------------------
    # 5. HYBRID SCORING: Semantic + Green Flags (REQ-ML-003) + Neo4j
    # -------------------------------------------------------------
    profile_parts = []
    if profile:
        if profile.get("education_level") and profile["education_level"] != "NONE":
            profile_parts.append(f"Education: {profile['education_level']}")
        if profile.get("years_experience") is not None:
            profile_parts.append(f"Experience: {profile['years_experience']} years")
    if candidate_tags:
        tags_desc = ", ".join(f"{t['label']} ({t['type'].lower()})" for t in candidate_tags)
        profile_parts.append(f"Skills and preferences: {tags_desc}")

    has_semantic_profile = bool(profile_parts)
    candidate_text = "Candidate profile. " + ". ".join(profile_parts)

    card_texts = [
        build_card_text(card, card_tags_map.get(card["id"], "")) for card in eligible_cards
    ]
    card_embs = embed(card_texts)

    if has_semantic_profile:
        candidate_emb = embed([candidate_text])[0]
        base_similarities = util.cos_sim(candidate_emb, card_embs)[0]
    else:
        base_similarities = torch.zeros(len(eligible_cards))

    # Green flags boost (REQ-ML-003)
    green_boosts = torch.zeros(len(eligible_cards))
    if green_flag_cards:
        green_texts = [
            build_card_text(g, card_tags_map.get(g["id"], "")) for g in green_flag_cards
        ]
        green_embs = embed(green_texts)
        # Max similarity between each candidate card and any green-flagged card
        green_sim_matrix = util.cos_sim(card_embs, green_embs)
        max_green_sims = green_sim_matrix.max(dim=1).values
        green_company_ids = {g.get("company_id") for g in green_flag_cards if g.get("company_id")}

        for idx, card in enumerate(eligible_cards):
            sim_val = max(0.0, float(max_green_sims[idx]))
            company_bonus = 0.05 if card.get("company_id") in green_company_ids else 0.0
            green_boosts[idx] = (GREEN_FLAG_WEIGHT * sim_val) + company_bonus

    # Neo4j collaborative filtering ("people who liked the same jobs") with fast fallback
    collab_scores = get_collaborative_scores(
        candidate_id, [str(c["id"]) for c in eligible_cards]
    )

    scored_cards = []
    for idx, card in enumerate(eligible_cards):
        semantic_score = float(base_similarities[idx])
        green_score = float(green_boosts[idx])
        collab_score = GRAPH_COLLAB_WEIGHT * collab_scores.get(str(card["id"]), 0.0)
        total_score = semantic_score + green_score + collab_score
        scored_cards.append((total_score, card))

    # -------------------------------------------------------------
    # 6. FINAL RANKING (Total score DESC, then published_at DESC)
    # -------------------------------------------------------------
    scored_cards.sort(
        key=lambda item: (
            round(item[0], 4),
            item[1]["published_at"].timestamp() if item[1]["published_at"] else 0,
        ),
        reverse=True,
    )
    ranked = [(card, round(score, 4)) for score, card in scored_cards]
    return ranked[:limit] if limit else ranked


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/internal/matching/rank", dependencies=[Depends(verify_api_key)])
def internal_rank(
    payload: RankRequest,
    response: Response,
    x_request_id: Optional[str] = Header(default=None),
):
    if x_request_id:
        response.headers["X-Request-Id"] = x_request_id
        logger.info("Processing rank request | request_id=%s", x_request_id)

    ranked = get_recommended_feed(payload.candidateId, payload.limit)
    return {
        "requestId": x_request_id,
        "candidateId": payload.candidateId,
        "items": [
            {"cardId": str(card["id"]), "score": score}
            for card, score in ranked
        ],
    }


@app.get("/feed/{candidate_id}", dependencies=[Depends(verify_api_key)])
def read_feed(candidate_id: str):
    ranked = get_recommended_feed(candidate_id)
    cards = [card for card, _ in ranked]
    return {
        "success": True,
        "count": len(cards),
        "data": cards,
    }