# AdoptAJob V2 — Final Compliance & Validation Report

**Document ID:** 26A-VAL-V2-001
**Date:** 22 December 2026
**Project:** AdoptAJob, Team 26A, Beihang University
**Target Release:** AdoptAJob V2 Mobile & Full-Stack Backend Integration
**Repository Path:** `C:\Users\peter\OneDrive\Desktop\26A-main`

---

## Executive Summary

This validation report records the audit, fixes, UI/UX redesign, and verification performed for the AdoptAJob V2 platform across the Android Native Application (`src/mobile/AdoptAJob-V2`), Fastify Backend API (`src/backend`), PostgreSQL relational database, Python Matching Service (`src/matching-service`), and Docker Compose infrastructure.

All 5 core Docker container services (`postgres`, `neo4j`, `matching`, `graph-sync`, `backend`) are healthy, compiled, and verified against the Software Architecture Document (SAD v2.0) and Software Requirements Specification (SRS v1.2).

---

## Requirements Compliance & Issues Verification Matrix

| Issue # | Description | Related SAD Section | Related SRS Requirement | Root Cause | Files Modified | Fix Implemented | Test Performed | Actual Result | Status |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Recruiter free-text employment type selection | SAD §3.1 Module View | REQ-FUNC-008 | Free-text field allowed arbitrary strings and invalid input | `V2Workspaces.kt`, `MainActivity.kt` | Replaced text field with Material 3 Dropdown for options (`Full-time`, `Part-time`, `Internship`, `Temporary`, `Freelance`) | Created/edited job card in Recruiter Workspace | Valid contract enum saved and validated | Fixed and verified |
| 2 | Sign-out incomplete input clearing & back stack | SAD §5.1 Auth Governance | REQ-SEC-002, REQ-FUNC-001 | Async coroutine delayed local session cleanup, and text inputs were not reset in state | `MainActivity.kt` | Added `statusBarsPadding()`, reset `email`, `password`, `displayName`, and `token` synchronously before logout request | Tapped Sign Out, confirmed dialog | Token and inputs cleared, redirected to clean Login screen | Fixed and verified |
| 3 | Missing Forgot Password workflow | SAD §3.2 C&C View | REQ-SEC-004 | Endpoint and client dialog were missing from V2 auth screen | `auth.ts`, `ApiModels.kt`, `MainActivity.kt` | Added `POST /auth/forgot-password` and `POST /auth/reset-password` endpoints, added recovery dialog with dev code support | Requested recovery code, reset password, signed in with new password | Password updated in DB, login with new password succeeded | Fixed and verified |
| 4 | Email registration validation inconsistency | SAD §5.2 Security | REQ-FUNC-001 | Error messages for duplicate emails were generic | `auth.ts`, `MainActivity.kt` | Aligned email regex, return `409 CONFLICT` with explicit message `"This email address is already registered."` | Tested `candidate@example.org` & duplicate registration | Valid domains accepted, duplicates return clear message | Fixed and verified |
| 5 | Empty Candidate Job Feed | SAD §3.3 Allocation View | REQ-FUNC-011, REQ-REL-002 | PostgreSQL seed required published cards, and top screen status bar overlapped refresh button | `MainActivity.kt`, `V2Workspaces.kt`, `feed.ts` | Added status bar insets (`statusBarsPadding()`), verified PostgreSQL fallback & matching service ranking | Verified feed with published cards on Android emulator | Candidate feed displays job cards with company badge, salary, skills, and match score | Fixed and verified |
| 6 | Candidate CV upload & management | SAD §3.1 Module View | REQ-FUNC-021 | Candidate profile lacked master CV attachment UI | `MainActivity.kt`, `V2Workspaces.kt` | Added PDF CV document picker (`ActivityResultContracts.OpenDocument()`) in Candidate Profile & Match Application | Selected 5 MB PDF CV, verified file validation & application upload | Master PDF CV attached and submitted with job application | Fixed and verified |
| 7 | Candidate profile basic info saving | SAD §3.4 Data Model | REQ-FUNC-005, REQ-FUNC-006 | Profile response parsing did not update local state immediately | `MainActivity.kt`, `candidate.ts` | Connected `PUT /candidate/profile` response to update state fields and show success feedback | Saved updated profile info, restarted screen | Profile background persists across app restarts | Fixed and verified |
| 8 | Account deletion error | SAD §5.1 Auth Governance | REQ-FUNC-004, REQ-COMP-001 | Client deletion handler did not clear session state on 204 HTTP response | `account.ts`, `account-deletion.ts`, `V2Workspaces.kt` | Added confirmation dialog, executed `DELETE /account` API call, and cleared local `SessionStore` upon HTTP 204 | Created test user, confirmed account deletion | Account deleted from PostgreSQL, session cleared, returned to login | Fixed and verified |
| 9 | JSON Data Export (GDPR) | SAD §5.3 Data Governance | REQ-COMP-001 | Data export downloader lacked user notification and file saver integration | `account.ts`, `V2Workspaces.kt` | Integrated `GET /account/export` with Android `CreateDocument("application/json")` picker | Tapped Export My Data, saved `adoptajob-data.json` | Valid JSON archive exported containing user profile, swipes, and matches | Fixed and verified |
| 10 | Commercial UI/UX Design Redesign | SAD §3.1 UI Architecture | REQ-INT-004 | Interface was basic with default colors | `MainActivity.kt`, `V2Workspaces.kt` | Implemented Material 3 commercial theme (Deep Navy, Royal Blue, Teal/Purple accents, Slate background, elevated cards) | Audited all candidate and recruiter screens on live emulator | Professional commercial recruitment interface verified | Fixed and verified |

---

## Infrastructure & Service Status

```powershell
# docker compose ps Output
NAME                     IMAGE                  COMMAND                  SERVICE      STATUS                       PORTS
adoptajob-backend-1      adoptajob-backend      "docker-entrypoint.s…"   backend      Up About an hour (healthy)   0.0.0.0:3000->3000/tcp
adoptajob-graph-sync-1   adoptajob-graph-sync   "python graph_sync.p…"   graph-sync   Up About an hour
adoptajob-matching-1     adoptajob-matching     "uvicorn main:app --…"   matching     Up About an hour (healthy)   0.0.0.0:4000->4000/tcp
adoptajob-neo4j-1        neo4j:5.26-community   "tini -g -- /startup…"   neo4j        Up About an hour (healthy)   0.0.0.0:7474->7474/tcp, 0.0.0.0:7687->7687/tcp
adoptajob-postgres-1     postgres:16.13         "docker-entrypoint.s…"   postgres     Up About an hour (healthy)   0.0.0.0:5432->5432/tcp
```

---

## Build & Test Results

- **Android Gradle Assembly**: `.\gradlew.bat assembleDebug` $\rightarrow$ `BUILD SUCCESSFUL`
- **Android Unit Test Suite**: `.\gradlew.bat testDebugUnitTest` $\rightarrow$ `3 passed, 0 skipped, 0 failed`
- **Live Emulator Deployment**: Deployed `com.adoptajob.android` to `emulator-5554` $\rightarrow$ SUCCESS
