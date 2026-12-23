# AdoptAJob — V2 Mobile Application

Native Android frontend for AdoptAJob, built using Kotlin and Jetpack Compose.

## 1. Technology stack

| Component | Technology |
|---|---|
| Mobile application | Native Android |
| Programming language | Kotlin |
| UI framework | Jetpack Compose |
| Design system | Material 3 |
| API communication | HTTP REST/JSON |
| JSON serialization | Gson |
| Authentication | JWT Bearer tokens |
| Secure local storage | AndroidX Security Crypto |
| Asynchronous operations | Kotlin Coroutines |
| Build system | Gradle |
| Android Gradle Plugin | 8.7.3 |
| Kotlin | 2.0.21 |
| Java | 17 |

## 2. Project structure

```text
src/mobile/
├── README.md
└── AdoptAJob/
    ├── app/
    │   ├── src/
    │   │   ├── main/
    │   │   │   ├── java/com/adoptajob/android/
    │   │   │   │   ├── data/
    │   │   │   │   │   ├── ApiClient.kt
    │   │   │   │   │   └── ApiModels.kt
    │   │   │   │   └── MainActivity.kt
    │   │   │   └── AndroidManifest.xml
    │   │   └── test/
    │   └── build.gradle.kts
    ├── gradle/
    ├── build.gradle.kts
    ├── settings.gradle.kts
    └── gradlew.bat
```

The mobile application communicates with the Fastify backend. It does not connect directly to PostgreSQL, Neo4j or the Python matching service.

## 3. API URL configuration

The Fastify backend uses port **3000** for local development.

When running the Android application in the Android Studio emulator, use `10.0.2.2` to access services running on your computer.

**Default API URL:**

```text
http://10.0.2.2:3000/
```

The URL is configured through `BuildConfig.API_BASE_URL`, so it can be changed without modifying Kotlin source code.

### Android emulator (default)

Run from the Android project directory:

```powershell
.\gradlew.bat assembleDebug
```

### Physical Android phone on the same LAN

Replace the example IP with your computer's actual LAN IP address:

```powershell
.\gradlew.bat assembleDebug -PAPI_BASE_URL=http://192.168.1.20:3000/
```

Make sure the phone and computer are connected to the same network, the backend is reachable from the LAN, and the computer firewall permits the connection.

### Hosted backend

```powershell
.\gradlew.bat assembleDebug -PAPI_BASE_URL=https://your-api.example.org/
```

### Environment variable

Alternatively, configure the `API_BASE_URL` environment variable.

```powershell
$env:API_BASE_URL = "http://10.0.2.2:3000/"
.\gradlew.bat assembleDebug
```

The Gradle property takes precedence if both the Gradle property and environment variable are provided.

The default value is defined in:

`app/build.gradle.kts`

```kotlin
val configuredApiUrl = providers.gradleProperty("API_BASE_URL")
    .orElse(providers.environmentVariable("API_BASE_URL"))
    .getOrElse("http://10.0.2.2:3000/")

buildConfigField("String", "API_BASE_URL", "\"$configuredApiUrl\"")
```

### HTTP and HTTPS security

- Debug builds permit cleartext HTTP for local development.
- Release builds disable cleartext HTTP.
- Hosted deployments should use HTTPS.
- Never embed production secrets or signing credentials in the Android application.

## 4. Backend integration

The Android application uses the Node.js, TypeScript and Fastify backend located at:

`src/backend/`

The backend is responsible for:

- User authentication and authorization.
- Candidate and recruiter profiles.
- Job and company cards.
- Candidate swipes.
- Recruiter decisions.
- Match creation and retrieval.
- Messaging.
- Applications and CV handling.
- Account operations and reports.
- Communication with the matching service.

The backend uses PostgreSQL as its source of truth. The Python matching service and Neo4j graph projection are internal backend infrastructure.

**Important:** Android must communicate with the Fastify API, not directly with the database or matching service.

## 5. Starting the complete local backend

Before testing the Android application against real backend services, start Docker Desktop.

Open PowerShell at the repository root:

```powershell
docker compose up --build -d
```

Check container status:

```powershell
docker compose ps
```

The local stack includes:

- PostgreSQL database.
- Neo4j graph database.
- Python matching API.
- Graph synchronization service.
- Fastify backend.

The backend applies committed Prisma migrations during container startup.

### Configure local environment

If you have not configured the root environment file:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and replace all placeholder values with random local-only secrets before starting the services.

### Load synthetic demo data

From the repository root:

```powershell
cd src/backend
npm ci
npm run db:generate
npm run db:seed
```

**Warning:** The seed operation clears application tables before loading synthetic demo data. Never execute it against data you need to retain.

Use Node.js 22.12 or later, but below Node.js 23, as required by the backend.

### Verify backend availability

From PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/health
Invoke-RestMethod http://localhost:3000/ready
```

The health endpoint checks backend liveness. The readiness endpoint checks PostgreSQL and the matching service.

Do not proceed with Android integration testing until the backend is healthy and ready.

For additional backend setup instructions, see:

`src/backend/README.md`

## 6. Android API integration

The Android client uses the shared API client and data models.

| Feature | HTTP method | Endpoint |
|---|---|---|
| Register | POST | `/auth/register` |
| Login | POST | `/auth/login` |
| Restore session | GET | `/auth/me` |
| Logout | POST | `/auth/logout` |
| Read candidate profile | GET | `/candidate/profile` |
| Update candidate profile | PUT | `/candidate/profile` |
| Candidate feed | GET | `/candidate/feed` |
| Candidate swipe | POST | `/candidate/swipes` |
| Recruiter cards | GET | `/recruiter/cards` |
| Create recruiter card | POST | `/recruiter/cards` |
| Interested candidates | GET | `/recruiter/interested` |
| Recruiter decision | POST | `/recruiter/interested/{swipeId}/decision` |
| Matches | GET | `/matches` |

The backend provides additional V2 functionality, including company invitations, card publishing and deletion, notifications, chat, applications, CV handling, reports and account export/deletion.

These backend capabilities must not automatically be interpreted as completed Android functionality. Each requires corresponding mobile screens, API methods, data models and testing.

## 7. Authentication and request handling

The application uses JWT authentication.

After successful registration or login, the backend returns a user object and token.

The mobile client must:

1. Receive the authentication response.
2. Store the JWT securely.
3. Include the token in protected API requests.
4. Restore the session using `/auth/me`.
5. Clear local authentication data on logout.

Protected API requests use:

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
Accept: application/json
```

Candidate swipe requests must also include an `Idempotency-Key` containing a UUID v4.

The API uses camelCase JSON property names.

## 8. Demo accounts

The backend provides synthetic accounts for local testing.

| Account | Email | Password |
|---|---|---|
| Candidate | `candidate.demo@example.test` | `adoptajob-demo` |
| New candidate | `candidate.new@example.test` | `adoptajob-demo` |
| Recruiter | `recruiter.demo@example.test` | `adoptajob-demo` |

These accounts are for local development and demonstration only.

Do not use real personal information or production credentials in the demo environment.

## 9. Build and test

Run these commands from:

`src/mobile/AdoptAJob/`

### Run unit tests

```powershell
.\gradlew.bat test
```

### Build debug APK

```powershell
.\gradlew.bat assembleDebug
```

### Clean and rebuild

```powershell
.\gradlew.bat clean
.\gradlew.bat assembleDebug
```

The debug APK is normally generated at:

```text
app/build/outputs/apk/debug/app-debug.apk
```

### Install on a connected emulator or device

```powershell
.\gradlew.bat installDebug
```

A successful build confirms that Gradle compiled the application. It does not prove that all backend endpoints, user flows or integrations work correctly.

## 10. Manual integration testing

After starting the backend and launching the Android emulator, verify the following:

### Candidate flow

- Register or log in as a candidate.
- Restore the authenticated session.
- Read and update the candidate profile.
- Load the job feed.
- Like or pass on a job.
- Verify that the swipe is persisted.
- Check the matches screen.

### Recruiter flow

- Log in as a recruiter.
- Load company job cards.
- Create or manage a job card where supported.
- View interested candidates.
- Accept or decline a candidate.
- Verify that an accepted candidate creates the expected match.

### Additional V2 backend flows

The following require explicit mobile implementation and verification before being reported as complete:

- Company invitations and joining a company.
- Recruiter notifications.
- Card publishing and unpublishing.
- Match messaging and unmatching.
- Job applications and CV uploads/downloads.
- User reports.
- Account data export.
- Account deletion.

For the full integration test procedure, see:

`tests/manual/MANUAL_V2_TEST.md`

## 11. Known integration boundaries

The backend has a wider V2 feature set than the current Android client.

The Android application should only be reported as fully integrated with a feature when all of the following are verified:

1. The backend route exists.
2. The Android API client calls the correct route.
3. The Android DTO matches the actual backend response.
4. The relevant screen supports the operation.
5. The operation succeeds against the running backend.
6. The result is verified through an integration test or recorded demonstration.

A successful Android build alone is not sufficient evidence of full integration.

## 12. GitHub and development practices

- Do not commit `.env`, `local.properties`, signing keys, API secrets or generated build files.
- Keep the Gradle wrapper and project source under version control.
- Use feature branches and pull requests according to the team's agreed workflow.
- Coordinate API changes with the backend developer.
- Update this README whenever the API URL configuration, build process or integration status changes.
- Keep the API contract synchronized with the actual backend implementation.

## 13. Related documentation

| Document | Purpose |
|---|---|
| `src/backend/README.md` | Backend setup and database instructions |
| `docs/design/API_CONTRACT_V2.md` | Shared V2 API contract |
| `docs/design/database.md` | Database schema and relationships |
| `tests/manual/MANUAL_V2_TEST.md` | Manual end-to-end test procedure |

---

**Project principle:** The Android frontend, Fastify backend, PostgreSQL database and matching services must work together as one tested system. Features must be reported according to verified implementation status, not merely because an endpoint or screen exists.
