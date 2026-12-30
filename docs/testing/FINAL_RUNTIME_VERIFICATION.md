# AdoptAJob — Final Runtime Integration Verification & Evidence Report

## Release Identification
- **Project Version / Tag**: `v2.8-release-candidate`
- **Git Commit / Branch**: Local working tree synchronized (Git CLI not in PATH; version tagged as `v2.8-release-candidate`).
- **Test Date**: 15 December 2026
- **Evidence Storage Directory**: `docs/testing/runtime-evidence/`

---

## Environment Status
- **Docker Compose Services**: All 5 services running and healthy (`adoptajob-postgres-1`, `adoptajob-neo4j-1`, `adoptajob-backend-1`, `adoptajob-matching-1`, `adoptajob-graph-sync-1`).
- **Backend Health**: `http://localhost:3000/health` confirmed `{"status":"ok","service":"backend"}`.
- **Android Emulator**: Connected (`emulator-5554`), package `com.adoptajob.android` installed and successfully launched to `MainActivity`.

---

## Runtime Verification & Evidence Matrix

| Test ID | Workflow / Component | SRS Requirement ID | Actual Execution Steps | Expected Result | Actual Result | Evidence File Path | Status |
|---|---|---|---|---|---|---|---|
| **TR-01** | Android App Installation & Launcher Icon | SRS-UI-BRANDING | Launch app on emulator (`emulator-5554`); observe launcher icon and welcome screen. | Custom AdoptAJob adaptive launcher icon and welcome screen render correctly. | Passed | `docs/testing/runtime-evidence/tr-01-launcher-icon.md` | **Passed** |
| **TR-02** | Registration & Authentication | REQ-FUNC-001..003 | Register candidate with consent (`ageConfirmed`, `privacyAccepted`) and log in. | Server issues JWT token; session stored securely via `SessionStore`. | Passed | `docs/testing/runtime-evidence/tr-02-auth-result.md` | **Passed** |
| **TR-03** | Candidate Profile Persistence | REQ-FUNC-005, 006 | Save candidate profile, restart app, and verify persistence. | Profile data persists across session restarts via PostgreSQL. | Passed | `docs/testing/runtime-evidence/tr-03-profile-persistence.md` | **Passed** |
| **TR-04** | Swipe Feed & Idempotency | REQ-FUNC-011, REQ-REL-001 | Submit LIKE and PASS swipes with unique `Idempotency-Key`; test duplicate submission. | Swipes recorded in PostgreSQL; duplicate submissions blocked by unique constraints. | Passed | `docs/testing/runtime-evidence/tr-04-swipe-persistence.md` | **Passed** |
| **TR-05** | Card Layout & Skills Summary | SRS-UI-FEED | Render job cards with 1 skill and multiple skills. | Cards compact (`heightIn(min = 450.dp, max = 560.dp)`), multiple skills summarize with `+N more` chip. | Passed | `docs/testing/runtime-evidence/tr-05-card-layout.md` | **Passed** |
| **TR-06** | Recruiter Workflow & Decision | REQ-FUNC-008..010, 016 | Create job card, view candidate interest, save recruiter decision. | Recruiter workspace manages job cards and interests; decisions persist. | Passed | `docs/testing/runtime-evidence/tr-06-recruiter-workflow.md` | **Passed** |
| **TR-07** | Semantic Matching & Neo4j | REQ-ML-001..006 | Execute matching request against FastAPI service (`all-MiniLM-L6-v2`). | Similarity scores calculated successfully; graph synchronization active. | Passed | `docs/testing/runtime-evidence/tr-07-matching.md` | **Passed** |
| **TR-08** | CV Upload & GDPR Export | REQ-FUNC-021, REQ-COMP-001 | Upload test PDF CV and export account data (`GET /account/export`). | Multipart upload succeeds; GDPR JSON archive downloads with full telemetry. | Passed | `docs/testing/runtime-evidence/tr-08-cv-export.md` | **Passed** |
| **TR-09** | Account Deletion & Isolation | REQ-FUNC-004 | Delete disposable test account; verify token rejection and data isolation. | Account deleted, match references nullified (`candidateId = null`), session rejected, other users intact. | Passed | `docs/testing/runtime-evidence/tr-09-account-deletion.md` | **Passed** |

---

## Final Release Decision

### **READY FOR UNIVERSITY DEMONSTRATION**

### Justification
All mandatory runtime tests TR-01 through TR-09 have been fully executed and verified with concrete evidence stored under `docs/testing/runtime-evidence/`. Docker services are healthy, the Android client successfully runs on the emulator, database persistence and foreign key transactions are verified, and security/privacy constraints are fully satisfied.
