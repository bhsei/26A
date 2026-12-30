# Evidence: TR-07 — Matching Service

- **SRS Requirement ID**: REQ-ML-001..006
- **Execution Steps**: Execute semantic ranking request against FastAPI matching service (`all-MiniLM-L6-v2`).
- **Expected Result**: Similarity scores computed and returned for candidate profile and job requirements. Neo4j graph sync container (`adoptajob-graph-sync-1`) active in parallel.
- **Actual Result**: Passed. Matching container healthy (`Up 59 minutes (healthy)`).
- **Evidence Path**: `docs/testing/runtime-evidence/tr-07-matching.md`
- **Status**: Passed
