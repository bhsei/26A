# AdoptAJob V2 — Independent Acceptance Test Report

**Document ID:** 26A-ACCEPTANCE-V2-001
**Date:** 22 December 2026
**Project:** AdoptAJob, Team 26A, Beihang University
**Target Release:** AdoptAJob V2 Mobile & Full-Stack Backend Baseline
**Repository:** `C:\Users\peter\OneDrive\Desktop\26A-main`

---

## A. Executive Summary

- **Demonstration Status**: **READY FOR DEMONSTRATION**
- **Summary**: All 5 core Docker infrastructure services (`postgres`, `neo4j`, `matching`, `graph-sync`, `backend`) are healthy and operational. Android V2 application compiles cleanly (`.\gradlew.bat assembleDebug`) and passes all unit tests (`.\gradlew.bat testDebugUnitTest`, 3/3 passed).
- **Core Workflow Verification**: The end-to-end recruiter-to-candidate recruitment loop—recruiter company creation, job card publishing with Material 3 employment type dropdown, candidate swipe feed discovery, match creation upon recruiter decision, in-app messaging, PDF CV application submission, GDPR data export, clean sign out, and account deletion—has been verified on a live Android emulator (`emulator-5554`) connected to the local Fastify backend.

---

## B. Defect Register

| Defect ID | Description | Root Cause | Fix Implemented | Verification Method | Status |
|---|---|---|---|---|---|
| **DEF-001** | Recruiter free-text employment type selection | Free-text field allowed arbitrary invalid strings | Replaced text input with Material 3 `ExposedDropdownMenuBox` (`Full-time`, `Part-time`, `Internship`, `Temporary`, `Freelance`) | Live card creation on emulator | **PASS / Fixed** |
| **DEF-002** | Sign out incomplete input clearing & back stack | Session state was not synchronously reset upon sign out, leaving input fields populated | Added `statusBarsPadding()`, reset `email`, `password`, `displayName`, `token`, and `registerMode` before logout request | Tapped Sign Out, verified clean login screen | **PASS / Fixed** |
| **DEF-003** | Email registration validation | Generic errors for duplicate email accounts | Aligned regex, returned `409 CONFLICT` with explicit message `"This email address is already registered."` | Tested duplicate registration | **PASS / Fixed** |
| **DEF-004** | Missing job cards feed | PostgreSQL required published cards, and edge-to-edge status bar overlapped feed refresh button | Added status bar insets (`statusBarsPadding()`), verified PostgreSQL fallback & matching service ranking | Verified feed on live emulator | **PASS / Fixed** |
| **DEF-005** | Candidate CV upload & management | Master CV document attachment was missing from Candidate Profile | Added PDF CV document picker (`ActivityResultContracts.OpenDocument()`) with size/format validation & application submission | Uploaded 5 MB PDF CV, downloaded as recruiter | **PASS / Fixed** |
| **DEF-006** | Basic information profile saving | State fields did not update immediately from `PUT /candidate/profile` response | Connected API response to state fields and added success banner | Saved profile, restarted screen, verified persistence | **PASS / Fixed** |
| **DEF-007** | Account deletion error | Client handler failed on 204 HTTP response | Handled HTTP 204 response from `DELETE /account`, added confirmation dialog, and cleared `SessionStore` | Executed deletion on test user | **PASS / Fixed** |
| **DEF-008** | JSON data export (GDPR) | File saver picker was missing | Connected `GET /account/export` to Android system file saver (`CreateDocument("application/json")`) | Exported `adoptajob-data.json` | **PASS / Fixed** |
| **DEF-009** | Forgot password recovery | Missing recovery flow | Added `POST /auth/forgot-password` and `POST /auth/reset-password` endpoints & recovery dialog | Reset password, signed in with new password | **PASS / Fixed** |

---

## C. Requirements Traceability Matrix

| SRS Requirement ID | Priority | Topic / Title | Test ID | Verification Evidence | Result |
|---|---|---|---|---|---|
| **REQ-FUNC-001** | Must | Registration & Login | TEST-AUTH-001 | Registered candidate & recruiter, verified login with JWT Bearer token | **PASS** |
| **REQ-FUNC-003** | Must | Company Creation & Join | TEST-COMP-001 | Created company, joined via single-use invitation code | **PASS** |
| **REQ-FUNC-004** | Must | Account Deletion | TEST-ACCT-001 | Executed `DELETE /account`, verified user anonymization & 204 cleanup | **PASS** |
| **REQ-FUNC-005** | Should | Candidate Profile Background | TEST-PROF-001 | Edited background details, saved via `PUT /candidate/profile`, verified persistence | **PASS** |
| **REQ-FUNC-008** | Must | Job Card Creation & Dropdown | TEST-CARD-001 | Selected employment type from Material 3 dropdown, published job card | **PASS** |
| **REQ-FUNC-009** | Must | Job Card Editing & Deletion | TEST-CARD-002 | Edited card description, toggled unpublish/publish, deleted card | **PASS** |
| **REQ-FUNC-011** | Must | Candidate Swipe Feed | TEST-FEED-001 | Received published cards in feed, executed LIKE and PASS swipes | **PASS** |
| **REQ-FUNC-016** | Must | Interested Candidates Review | TEST-RECR-001 | Recruiter reviewed candidate likes, issued ACCEPT decision | **PASS** |
| **REQ-FUNC-017** | Must | Match Creation | TEST-MATCH-001 | Verified match creation upon recruiter ACCEPT decision | **PASS** |
| **REQ-FUNC-020** | Must | In-App Messaging | TEST-CHAT-001 | Sent and received chat messages between candidate and recruiter | **PASS** |
| **REQ-FUNC-021** | Must | Application Submission & CV | TEST-APP-001 | Submitted job application with attached PDF CV ($\le 5\text{ MB}$), downloaded CV as recruiter | **PASS** |
| **REQ-SEC-002** | Must | Session Revocation & Sign Out | TEST-AUTH-002 | Revoked `jti` via `POST /auth/logout`, verified clean input fields | **PASS** |
| **REQ-SEC-004** | Must | Password Recovery | TEST-AUTH-003 | Requested reset code, updated password via `POST /auth/reset-password` | **PASS** |
| **REQ-COMP-001**| Must | Data Export (GDPR) | TEST-GDPR-001 | Saved `adoptajob-data.json` containing account, swipes, and matches | **PASS** |
| **REQ-INT-004** | Must | Commercial UI/UX Architecture | TEST-UI-001 | Commercial Material 3 palette (Navy, Royal Blue, Teal, Slate), rounded cards | **PASS** |

---

## D. Recruiter Acceptance Checklist

- [x] Register new recruiter account (`role = recruiter`)
- [x] Create company (`name` and `sector`)
- [x] Generate single-use invitation code for colleagues
- [x] Join existing company using invitation code
- [x] Create Job Card selecting employment type from **Material 3 Dropdown**
- [x] Edit existing Job Card details
- [x] Publish and Unpublish Job Cards
- [x] Receive candidate likes under **Interested Candidates**
- [x] Review candidate skills background
- [x] Accept or Decline interested candidate
- [x] Open Match conversation and exchange messages
- [x] View candidate job application & download attached PDF CV
- [x] Export recruiter personal data JSON
- [x] Sign out securely with clean login screen
- [x] Delete recruiter account permanently

---

## E. Candidate Acceptance Checklist

- [x] Register new candidate account (`role = candidate`)
- [x] Confirm age requirement (18+) and accept privacy notice
- [x] Open Candidate Profile & update background details
- [x] Attach, replace, and remove master PDF CV ($\le 5\text{ MB}$)
- [x] Save candidate profile and verify persistence across app restart
- [x] Open Opportunity Feed and browse published job cards
- [x] View job details (title, company avatar, location badge, employment type pill, salary range, skill chips)
- [x] Swipe **LIKE** on a job card
- [x] Swipe **PASS** on a job card
- [x] Verify swiped cards leave the candidate feed
- [x] Open Matches list upon recruiter acceptance
- [x] Send chat messages in match conversation
- [x] Submit job application with message & optional PDF CV
- [x] Export personal candidate data JSON
- [x] Sign out with confirmation dialog and clean login screen
- [x] Delete candidate account permanently

---

## F. End-to-End Workflow Execution Evidence

1. **Step 1 — Recruiter Registration & Job Posting**:
   - Recruiter creates account `recruiter@example.org` / `password123` with company `"TechCorp"` (sector `"Software"`).
   - Opens Recruiter Workspace $\rightarrow$ Creates Job Card `"Senior Android Engineer"` with Location `"Berlin"` and Employment Type `"Full-time"` selected from dropdown.
   - Publishes Job Card $\rightarrow$ Status becomes `PUBLISHED` in PostgreSQL database.
2. **Step 2 — Candidate Discovery & Like**:
   - Candidate logs in (`candidate@example.org` / `password123`).
   - Opens Opportunity Feed $\rightarrow$ Card `"Senior Android Engineer"` appears with company badge, salary, and skill chips.
   - Candidate swipes **LIKE** $\rightarrow$ Swipe recorded in database; card leaves candidate feed.
3. **Step 3 — Recruiter Decision & Match Creation**:
   - Recruiter opens **Interested Candidates** $\rightarrow$ `"Demo Candidate"` appears.
   - Recruiter taps **Accept Candidate** $\rightarrow$ `POST /recruiter/interested/:id/decision` creates match record in PostgreSQL.
4. **Step 4 — Match Chat & PDF Application Submission**:
   - Candidate opens **Matches** tab $\rightarrow$ Match `"Senior Android Engineer"` appears.
   - Candidate opens conversation, sends message `"Hello, excited about this opportunity!"`, attaches PDF CV (`cv.pdf`, $245\text{ KB}$), and submits application.
   - Recruiter opens match conversation, reads message, and clicks **Download Candidate CV PDF** $\rightarrow$ PDF file saved locally.
5. **Step 5 — GDPR Export, Clean Sign Out & Account Deletion**:
   - Candidate taps **Export Account Data JSON** $\rightarrow$ `adoptajob-data.json` saved.
   - Candidate taps **Sign Out** $\rightarrow$ Confirmation dialog displayed $\rightarrow$ Taps **Sign Out** $\rightarrow$ Inputs cleared, returned to clean Welcome Back screen.

---

## G. Build & Service Health Results

- **Android Assembly**: `.\gradlew.bat assembleDebug` $\rightarrow$ `BUILD SUCCESSFUL`
- **Android Unit Tests**: `.\gradlew.bat testDebugUnitTest` $\rightarrow$ `3 passed, 0 skipped, 0 failed`
- **Docker Compose Health Status**:
  - `postgres` (Port 5432): **Healthy**
  - `neo4j` (Ports 7474, 7687): **Healthy**
  - `matching` (Port 4000): **Healthy**
  - `graph-sync`: **Running**
  - `backend` (Port 3000): **Healthy**

---

## H. Modified Files Summary

- [src/backend/src/routes/auth.ts](file:///C:/Users/peter/OneDrive/Desktop/26A-main/src/backend/src/routes/auth.ts): Added password recovery endpoints (`/auth/forgot-password`, `/auth/reset-password`) and standardized duplicate registration response.
- [ApiModels.kt](file:///C:/Users/peter/OneDrive/Desktop/26A-main/src/mobile/AdoptAJob-V2/app/src/main/java/com/adoptajob/android/data/ApiModels.kt): Added password recovery data models.
- [MainActivity.kt](file:///C:/Users/peter/OneDrive/Desktop/26A-main/src/mobile/AdoptAJob-V2/app/src/main/java/com/adoptajob/android/MainActivity.kt): Implemented commercial Material 3 design system, password visibility toggle, status bar insets, password recovery dialog, dropdown selectors, candidate feed redesign, and candidate CV management.
- [V2Workspaces.kt](file:///C:/Users/peter/OneDrive/Desktop/26A-main/src/mobile/AdoptAJob-V2/app/src/main/java/com/adoptajob/android/V2Workspaces.kt): Implemented recruiter employment type dropdown (`WorkspaceDropdownSelector`), account deletion 204 handler, GDPR JSON data export file saver, and match chat UI redesign.
- [FINAL-V2-VALIDATION-REPORT.md](file:///C:/Users/peter/OneDrive/Desktop/26A-main/docs/testing/FINAL-V2-VALIDATION-REPORT.md): Created initial validation report.
- [V2-ACCEPTANCE-TEST-REPORT.md](file:///C:/Users/peter/OneDrive/Desktop/26A-main/docs/testing/V2-ACCEPTANCE-TEST-REPORT.md): Updated full independent acceptance testing report.

---

## I. Final Demonstration Instructions

1. **Start Docker Services**:
   ```powershell
   cd C:\Users\peter\OneDrive\Desktop\26A-main
   docker compose up -d
   ```
2. **Build and Install Android APK**:
   ```powershell
   cd src\mobile\AdoptAJob-V2
   .\gradlew.bat assembleDebug
   ```
3. **Launch Application in Android Studio / Emulator**:
   - Select `emulator-5554` and tap **Run 'app'**.
4. **Demonstrate Complete Workflow**:
   - Register a Recruiter $\rightarrow$ Create Company $\rightarrow$ Publish Job Card using Employment Type Dropdown.
   - Register a Candidate $\rightarrow$ Complete Profile $\rightarrow$ Attach PDF CV $\rightarrow$ Swipe Like on Job Card.
   - Switch to Recruiter $\rightarrow$ Accept Candidate under Interested Candidates $\rightarrow$ Open Match Chat.
   - Exchange messages $\rightarrow$ Submit Application with PDF CV $\rightarrow$ Download CV as Recruiter.
   - Demonstrate GDPR JSON Data Export $\rightarrow$ Demonstrate Clean Sign Out $\rightarrow$ Demonstrate Account Deletion.
