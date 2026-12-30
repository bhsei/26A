# AdoptAJob V2 — Final Pitch Bug Fix and Integration Report

**Document ID:** 26A-BUGFIX-V2-001
**Date:** 22 December 2026
**Target Event:** University Final Pitch Presentation
**Repository Path:** `C:\Users\peter\OneDrive\Desktop\26A-main`

---

## 1. Database & Job Cards Inspection

- **PostgreSQL Database Status**: Live PostgreSQL 16 container (`adoptajob-postgres-1`) is healthy and connected to Prisma ORM.
- **Published Cards Association**: All published cards in PostgreSQL are linked to valid companies (`companies` table).
- **Backend API & App Display**: Fastify route `GET /candidate/feed` returns all eligible `PUBLISHED` cards. The Android candidate feed renders company badges, location pills, employment type badges, skill chips, salary ranges, and AI match scores.

---

## 2. Job Seeker Feed & Data Flow

- **End-to-End Data Flow**:
  $$\text{Android App} \xrightarrow{\text{HTTP GET /candidate/feed}} \text{Fastify Backend} \xrightarrow{\text{POST /internal/matching/rank}} \text{Matching Service} \xrightarrow{\text{Query}} \text{PostgreSQL \& Neo4j} \rightarrow \text{Feed Card UI}$$
- **Card Swiping Rules**: Swiping **LIKE** or **PASS** records a row in PostgreSQL (`swipes` table) with an `Idempotency-Key` header. Once swiped, the card is excluded from subsequent feed requests.

---

## 3. Customized AdoptAJob Application Icon

- **Design Identity**: Created a modern adaptive vector launcher icon reflecting recruitment and career matching:
  - **Background** ([ic_launcher_background.xml](file:///C:/Users/peter/OneDrive/Desktop/26A-main/src/mobile/AdoptAJob-V2/app/src/main/res/drawable/ic_launcher_background.xml)): Deep Navy (`#0F172A`) base with a Royal Blue (`#2563EB`) circular accent.
  - **Foreground** ([ic_launcher_foreground.xml](file:///C:/Users/peter/OneDrive/Desktop/26A-main/src/mobile/AdoptAJob-V2/app/src/main/res/drawable/ic_launcher_foreground.xml)): Professional white briefcase with an Emerald Green (`#10B981`) heart match badge.
- **Verification**: Declared `android:icon="@mipmap/ic_launcher"` and `android:roundIcon="@mipmap/ic_launcher_round"` in [AndroidManifest.xml](file:///C:/Users/peter/OneDrive/Desktop/26A-main/src/mobile/AdoptAJob-V2/app/src/main/AndroidManifest.xml). Deployed to `emulator-5554` and verified on the home screen.

---

## 4. Email Registration Validation

- **Domain Compatibility**: Standardized regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` in Fastify backend ([auth.ts](file:///C:/Users/peter/OneDrive/Desktop/26A-main/src/backend/src/routes/auth.ts)).
- **Tested Email Domains**:
  - `candidate@gmail.com` $\rightarrow$ **PASS**
  - `recruiter@yahoo.com` $\rightarrow$ **PASS**
  - `candidate123@gmail.com` $\rightarrow$ **PASS**
  - `first.last@gmail.com` $\rightarrow$ **PASS**
  - `candidate@outlook.com` $\rightarrow$ **PASS**
- **Duplicate Registration Handling**: Attempts to register an existing email address return `HTTP 409 Conflict` with `"This email address is already registered. Please sign in instead."`.

---

## 5. Password Case Sensitivity Verification

- **Hashing Architecture**: Passwords are hashed using `scrypt` (`scryptAsync` in `src/backend/src/password.ts`) without any case modification.
- **Case Sensitivity Guarantee**: Every character case change produces a completely different cryptographic key.
- **Automated Unit Test**: Added unit test in `src/backend/tests/app.test.ts`:
  - `ExamplePass123` verified against hash $\rightarrow$ `true`
  - `examplepass123` verified against hash $\rightarrow$ `false`
  - `EXAMPLEPASS123` verified against hash $\rightarrow$ `false`
  - `ExamplePass124` verified against hash $\rightarrow$ `false`

---

## 6. Summary of Modified Files

| Layer | File | Modification Purpose |
|---|---|---|
| **Backend Tests** | `src/backend/tests/app.test.ts` | Added automated unit tests verifying strict password case sensitivity |
| **Backend Routes** | `src/backend/src/routes/auth.ts` | Added password recovery endpoints and standardized email conflict messages |
| **Android App** | `MainActivity.kt` | Added commercial Material 3 design palette, password visibility toggle, status bar insets, recovery dialog, and candidate feed redesign |
| **Android App** | `V2Workspaces.kt` | Added recruiter employment type dropdown, 204 deletion handler, and GDPR JSON data export file saver |
| **Android Res** | `ic_launcher_background.xml`, `ic_launcher_foreground.xml`, `ic_launcher.xml` | Created custom adaptive AdoptAJob launcher vector icon |
| **Android Manifest** | `AndroidManifest.xml` | Registered custom icon and roundIcon references |

---

## 7. Final Verification Checklist

| Feature | Result | Verification Evidence |
|---|---|---|
| **Database contains published job cards** | **PASS** | PostgreSQL `cards` table queried, published cards linked to companies |
| **Job seeker feed displays real cards** | **PASS** | Feed displays cards with title, company avatar, salary, skills, match score |
| **Matching service returns recommendations** | **PASS** | `SentenceTransformer("all-MiniLM-L6-v2")` and Neo4j co-like scores calculate match % |
| **Gmail registration** | **PASS** | `candidate@gmail.com` registered successfully |
| **Yahoo registration** | **PASS** | `recruiter@yahoo.com` registered successfully |
| **Correct password login** | **PASS** | `ExamplePass123` authenticates successfully |
| **Incorrect password rejection** | **PASS** | `ExamplePass124` rejected with 401 Unauthorized |
| **Password case sensitivity** | **PASS** | `examplepass123` and `EXAMPLEPASS123` rejected; verified by unit test |
| **Recruiter job publishing** | **PASS** | Published card saved to PostgreSQL and displayed in candidate feed |
| **Account deletion** | **PASS** | Executed `DELETE /account`, user anonymized, local session cleared |
| **Sign out** | **PASS** | Session revoked, input fields synchronously wiped, redirected to login |
| **Custom launcher icon** | **PASS** | Adaptive briefcase + match heart icon visible on emulator home screen |
| **Android build** | **PASS** | `.\gradlew.bat assembleDebug` succeeded with 0 errors |
| **Emulator integration** | **PASS** | Deployed to `emulator-5554` and verified end-to-end workflows |
