# Integration repair handoff

Source: supplied 26A-main.zip (not a live GitHub commit). Original Android project remains at `src/mobile/AdoptAJob`; use `src/mobile/AdoptAJob-V2` for the updated client. Backend, matching, graph sync, documentation, tests and worklogs are retained. This is a repair candidate, not a verified release.

## Changes
- V2 HTTP client sets authorization and idempotency headers before opening the request body stream.
- V2 application flow supports optional PDF CV (5 MB), recruiter CV download via Android document picker, and account JSON export via document picker.
- V2 chat loads older messages using the server cursor; backend cursor now includes timestamp and ID to handle equal timestamps, with legacy timestamp cursors accepted.
- Candidate profile tag writes deduplicate repeated entries.
- Unix Gradle wrappers marked executable.

## Run and validate locally
1. Copy `.env.example` to `.env`; replace all example passwords and secrets. Keep URL-embedded database passwords alphanumeric or URL-encode them consistently. Never commit `.env`.
2. Install Docker with Compose. Run `docker compose config` then `docker compose up --build -d`. Check `docker compose ps` and `docker compose logs backend matching graph-sync`. Backend applies migrations on startup.
3. For synthetic demo data, follow `src/backend/README.md` seed instructions. Use only disposable local databases. Do not reset a shared database.
4. Open `src/mobile/AdoptAJob-V2` in Android Studio with JDK 17 and Android SDK 35. Run `./gradlew testDebugUnitTest assembleDebug` (Windows: `gradlew.bat testDebugUnitTest assembleDebug`). Emulator default is http://10.0.2.2:3000/. For a physical device use `-PAPI_BASE_URL=http://HOST_LAN_IP:3000/` in debug.
5. Follow `tests/manual/MANUAL_V2_TEST.md` and verify candidate registration/profile/feed/swipe, recruiter company/cards/decisions, match/chat/application with PDF, recruiter download, export, and account deletion. Check authorization with separate demo accounts and check persisted database state. Record results and commit SHA before release.

## Validation limitations
The environment used for this handoff had no Docker or Android SDK and could not download Gradle or all npm dependencies (network unavailable). No full build, automated test suite, live database, Android emulator or end-to-end validation was completed. The source changes are not a guarantee of full correctness. Existing documents and original Android version are retained as historical material; API and architecture documents require a final owner review against the actual running system. Graph ranking and production privacy/retention requirements require separate verification. Do not label this 100% verified or deploy to production without testing.
