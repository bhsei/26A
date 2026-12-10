// ============================================================================
// recommendation.cypher, v0.4 (project part 2: aligned with the matching
// service code, SRS v0.8, DB design v0.2)
// Owner: Levis → for Nils (matching service, main.py). Neo4j 5.x, read-only.
//
// PURPOSE: CO-LIKE GRAPH SCORE complementing Nils' NLP score.
//   main.py ranks eligible cards by cosine similarity between the candidate
//   profile and each card (Sentence Transformers all-MiniLM-L6-v2). That
//   score only sees what is written. The graph adds behaviour:
//   "Candidates who liked the same cards as me also liked these cards."
//
// v0.4 changes:
//   - Nils' score is no longer the +3/+2/+1 tag score but an NLP similarity
//     in [-1, 1]. The graph score is therefore normalised before combining
//     (see COMBINATION below); v0.3's "w = 2" no longer applies.
//   - Query 1 also requires rec.publishedAt IS NOT NULL, like main.py's SQL.
//   - Query 1 is called with a larger $limit (200) than the feed: it scores
//     cards, main.py ranks them.
//   - Query 2 (cold-start tag overlap) retired: the NLP score already uses the
//     candidate tags, and main.py's cold-start branch (no tags, no profile)
//     is exactly where Query 2 returned nothing. Numbering of Query 3/4 kept.
//   - Card ids are text (lowercase UUID), equal to the `cardId` strings of
//     POST /internal/matching/rank. Pass $candidateId as str(uuid.UUID(...)).
//
// LITERALS (checked against schema.prisma): Card.kind 'JOB' | 'COMPANY',
//   Tag.type 'SKILL' | 'ROLE' | 'SECTOR' | 'LOCATION' | 'CONTRACT',
//   Card.status 'PUBLISHED'.
// INTERPRETATION TO CONFIRM (REQ-ML-004 "same company/role"):
//   red-flagged Company Card -> every card of that company is excluded;
//   red-flagged Job Card     -> cards of the same company sharing a ROLE tag.
// KNOWN GAP: main.py does not apply this exclusion yet (database.md §8.4).
//   The graph filter below only stops the graph from boosting those cards.
// ============================================================================

// ==== Query 1: co-like score (main) =========================================
// Positive swipe = LIKED or GREEN_FLAGGED, both card kinds (a Company Card
// like is a ranking signal only, F-04). A green flag from a similar
// candidate counts double.
// Parameters: $candidateId (string, lowercase UUID), $limit (int, use 200)
MATCH (me:Candidate {id: $candidateId})-[:LIKED|GREEN_FLAGGED]->(:Card)
      <-[:LIKED|GREEN_FLAGGED]-(other:Candidate)
WHERE other <> me
MATCH (other)-[pos:LIKED|GREEN_FLAGGED]->(rec:Card)
WHERE rec.status = 'PUBLISHED'
  AND rec.publishedAt IS NOT NULL
  // HARD FILTER 1: never re-propose a card I already swiped (any action),
  // same rule as main.py's NOT EXISTS on swipes
  AND NOT EXISTS { (me)-[:LIKED|PASSED|GREEN_FLAGGED|RED_FLAGGED]->(rec) }
  // HARD FILTER 2: REQ-ML-004 red-flag exclusion (A-01)
  AND NOT EXISTS {
    MATCH (me)-[:RED_FLAGGED]->(f:Card)-[:BELONGS_TO]->(:Company)<-[:BELONGS_TO]-(rec)
    WHERE f.kind = 'COMPANY'
       OR EXISTS { (f)-[:TAGGED_WITH]->(:Tag {type: 'ROLE'})<-[:TAGGED_WITH]-(rec) }
  }
WITH rec, other, max(CASE type(pos) WHEN 'GREEN_FLAGGED' THEN 1 ELSE 0 END) AS green
WITH rec, count(other) AS collabScore, sum(green) AS greenBoost
RETURN rec.id AS cardId, rec.kind AS kind, collabScore + greenBoost AS graphScore
ORDER BY graphScore DESC, rec.publishedAt DESC
LIMIT $limit;
// COMBINATION (in main.py, see database.md §8.2):
//   graphNorm = graphScore / max(graphScore of this result)      -> [0, 1]
//   final     = similarity + w * graphNorm   (start w = 0.2, env GRAPH_WEIGHT)
//   cold-start branch (score 0.0): final = w * graphNorm, ties by published_at
//   cards absent from this result get graphNorm = 0
// REQ-REL-002: if Neo4j does not answer within NEO4J_TIMEOUT_MS (proposal
// 500 ms) or is down, graphNorm = 0 for every card: NLP ranking alone.

// ==== Query 2: retired in v0.4 ==============================================
// Cold start is handled by main.py (most recent first, score 0.0).

// ==== Query 3: F-01/A-04 deletion evidence ==================================
// After deleting the candidate in PostgreSQL + one sync run (also with
// GRAPH_SYNC_FAIL_REBUILD=1). Expected: nodes = 0, relationships = 0.
RETURN COUNT { (:Candidate {id: $deletedId}) }       AS nodes,
       COUNT { (:Candidate {id: $deletedId})--() }   AS relationships;

// ==== Query 4: A-01 test evidence, cards excluded by my red flags ===========
// None of the excludedCards may appear in Query 1, nor in the items of
// POST /internal/matching/rank once main.py applies the exclusion.
// Run once with a red-flagged Job Card and once with a red-flagged Company Card.
MATCH (me:Candidate {id: $candidateId})-[:RED_FLAGGED]->(f:Card)
OPTIONAL MATCH (f)-[:BELONGS_TO]->(:Company)<-[:BELONGS_TO]-(rec:Card)
WHERE f.kind = 'COMPANY'
   OR EXISTS { (f)-[:TAGGED_WITH]->(:Tag {type: 'ROLE'})<-[:TAGGED_WITH]-(rec) }
WITH f, collect(DISTINCT rec.id) AS covered
RETURN f.id AS flaggedCard, f.kind AS kind, [f.id] + covered AS excludedCards;

// ==== Sanity checks (Neo4j Browser; graph_sync.py checks them automatically) =
RETURN COUNT { (:Candidate) }               AS candidates,   // = live candidates in users
       COUNT { (:Card) }                    AS cards,        // = cards with status <> 'DELETED'
       COUNT { (:Company) }                 AS companies,    // = companies
       COUNT { (:Tag) }                     AS tags,         // = tags
       COUNT { ()-[:LIKED]->() }            AS liked,        // = swipes LIKE (live ends)
       COUNT { ()-[:PASSED]->() }           AS passed,       // = swipes PASS
       COUNT { ()-[:GREEN_FLAGGED]->() }    AS greenFlags,   // = swipes GREEN_FLAG
       COUNT { ()-[:RED_FLAGGED]->() }      AS redFlags;     // = swipes RED_FLAG
