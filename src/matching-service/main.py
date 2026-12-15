import os
import threading
from collections import OrderedDict
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse, parse_qs, urlencode, urlunparse
from dotenv import load_dotenv
import psycopg
from psycopg.rows import dict_row
import logging
from fastapi import FastAPI, Header, Depends, HTTPException, Response, status
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer, util
import secrets
import torch


# Load .env file from the repository root (26A/.env) when running locally
env_path = Path(__file__).resolve().parents[2] / ".env"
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

app = FastAPI()

logger = logging.getLogger("matching-service")
logging.basicConfig(level=logging.INFO)

def verify_api_key(x_api_key: Optional[str] = Header(default=None)):
    # If the environment variable is not configured on the server side, we block it for security reasons.
    if not MATCHING_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Matching service API key is not configured",
        )
    # Constant-time verification (avoids timing attacks)
    if not x_api_key or not secrets.compare_digest(x_api_key, MATCHING_API_KEY):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-API-Key",
        )

# Load the Sentence Transformer model once at startup
model = SentenceTransformer("all-MiniLM-L6-v2")

# Embeddings cache: text -> vector. A card's text only changes when the card or
# its tags change, so each text is encoded once and reused by every request
# (REQ-PERF-001). Keyed by the text itself, so an edited card is re-encoded
# automatically. The lock lets one request at a time run the model: parallel
# encodes on CPU slow each other down.
EMBEDDING_CACHE_SIZE = int(os.getenv("EMBEDDING_CACHE_SIZE", "50000"))
_embedding_cache: "OrderedDict[str, torch.Tensor]" = OrderedDict()
_embedding_lock = threading.Lock()


def embed(texts: list[str]) -> torch.Tensor:
    """Embeddings of `texts`, in order, encoding only texts not seen before."""
    with _embedding_lock:
        missing = [t for t in dict.fromkeys(texts) if t not in _embedding_cache]
        if missing:
            for text, vector in zip(missing, model.encode(missing, convert_to_tensor=True)):
                _embedding_cache[text] = vector
        for text in texts:
            _embedding_cache.move_to_end(text)
        vectors = torch.stack([_embedding_cache[t] for t in texts])
        while len(_embedding_cache) > EMBEDDING_CACHE_SIZE:
            _embedding_cache.popitem(last=False)
    return vectors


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
            # 2. FETCH CANDIDATE PROFILE & TAGS (Candidate & Cards)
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

            # Cold-start fallback: no tags or profile info -> sort by published_at DESC
            has_profile_info = profile and (
                profile.get("education_level") or profile.get("years_experience") is not None
            )
            if not candidate_tags and not has_profile_info:
                eligible_cards.sort(
                    key=lambda c: c["published_at"].timestamp() if c["published_at"] else 0,
                    reverse=True,
                )
                selected = eligible_cards[:limit] if limit else eligible_cards
                return [(card, 0.0) for card in selected]

            card_ids = [c["id"] for c in eligible_cards]
            # One row per card with its tag labels already joined: about
            # 7 times fewer rows to convert than one row per tag (REQ-PERF-001).
            # The fixed order keeps a card's text identical between requests,
            # so its cached embedding is reused.
            cur.execute(
                """
                SELECT ct.card_id, string_agg(t.label, ', ' ORDER BY t.type, t.label) AS labels
                FROM card_tags ct
                JOIN tags t ON t.id = ct.tag_id
                WHERE ct.card_id = ANY(%s::uuid[])
                GROUP BY ct.card_id
                """,
                (card_ids,),
            )
            card_tags_map = {row["card_id"]: row["labels"] for row in cur.fetchall()}

    # -------------------------------------------------------------
    # 3. NLP SCORING WITH SENTENCE TRANSFORMERS (Embeddings)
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

    candidate_text = "Candidate profile. " + ". ".join(profile_parts)

    card_texts = []
    for card in eligible_cards:
        tags_str = card_tags_map.get(card["id"], "")
        text = (
            f"{card['title']}. {card.get('description') or ''} "
            f"Location: {card.get('location') or ''}. "
            f"Contract: {card.get('contract_type') or ''}. Tags: {tags_str}"
        )
        card_texts.append(text)

    # Encode texts into dense vectors and compute cosine similarity
    candidate_emb = embed([candidate_text])[0]
    card_embs = embed(card_texts)
    similarities = util.cos_sim(candidate_emb, card_embs)[0]

    scored_cards = []
    for idx, card in enumerate(eligible_cards):
        score = float(similarities[idx])
        #card["score"] = round(score, 4)
        scored_cards.append((score, card))

    # -------------------------------------------------------------
    # 4. FINAL RANKING (Similarity score DESC, then published_at DESC)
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
    cards = [card for card, _ in ranked]  # <-- On extrait juste la carte (sans le score)
    return {
        "success": True,
        "count": len(cards),
        "data": cards,
    }