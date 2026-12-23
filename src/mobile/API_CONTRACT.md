
# AdoptAJob — V2 Frontend-to-Backend API Contract

**Document status:** Repository-aligned V2 implementation contract  
**Repository:** `bhsei/26A`  
**Branch reviewed:** `main`  
**API style:** REST / JSON  
**Backend:** Node.js, Fastify, TypeScript, Prisma  
**Database:** PostgreSQL  
**Matching:** Python FastAPI + Neo4j graph projection  
**Mobile client:** Native Android, Kotlin, Jetpack Compose  
**Base URL:** `http://10.0.2.2:3000` for the Android emulator

---

## 1. Purpose and integration boundary

This document describes the V2 backend interface as implemented in the repository.

It replaces the earlier, smaller API proposal as the reference for future Android/backend integration.

The architecture has four main responsibilities:

1. **Android:** Displays the application, collects user input, and sends authenticated HTTP requests.
2. **Fastify backend:** Validates requests, authenticates users, enforces permissions, coordinates operations and returns API responses.
3. **PostgreSQL:** Stores canonical accounts, companies, profiles, cards, swipes, decisions, matches, messages, applications and reports.
4. **Matching services:** Generate ranking results and maintain a derived graph projection. They do not own canonical application records.

**Important:** The existence of a backend endpoint does not mean that the Android interface already uses it. The Android integration status is identified separately in Section 12.

## 2. Base URL and configuration

| Environment | Base URL |
|---|---|
| Android emulator | `http://10.0.2.2:3000` |
| Physical Android device | `http://HOST_LAN_IP:3000` |
| Local backend testing | `http://localhost:3000` |
| Production | HTTPS deployment URL, when available |

The Android client uses `BuildConfig.API_BASE_URL`.

The backend listens on port `3000` by default.

The current local API uses root-level paths, such as `/auth/login` and `/candidate/feed`. Do not add `/v1` to the base URL unless the backend is explicitly changed to introduce that prefix.

## 3. Common HTTP rules

### 3.1 Request headers

| Header | Requirement |
|---|---|
| `Accept` | `application/json` |
| `Content-Type` | `application/json` for JSON request bodies |
| `Authorization` | `Bearer <token>` for protected routes |
| `Idempotency-Key` | Required for candidate swipe requests; UUID v4 |
| `X-Request-ID` | Request correlation header, when supplied |

File uploads use `multipart/form-data`.

### 3.2 Authentication

The backend issues a JWT after successful registration or login.

Authentication response:

```json
{
  "user": {
    "id": "USER_UUID",
    "email": "candidate@example.test",
    "role": "CANDIDATE",
    "displayName": "Demo Candidate"
  },
  "token": "JWT_TOKEN"
}
```

The Android client must:

- Read the `token` property.
- Store the token in encrypted local storage.
- Send it using `Authorization: Bearer <token>`.
- Call `/auth/me` when restoring a saved session.
- Clear local session data when signing out or when the session is invalid.

Roles are `CANDIDATE` and `RECRUITER` in backend responses. Registration accepts lowercase role input such as `candidate` and `recruiter`.

### 3.3 Error response

The backend's normalized error structure is:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "A valid request is required."
}
```

Relevant error codes:

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `BAD_REQUEST` | Malformed or invalid request structure |
| 401 | `UNAUTHORIZED` | Authentication missing or invalid |
| 403 | `FORBIDDEN` | Insufficient permissions |
| 404 | `NOT_FOUND` | Resource unavailable |
| 409 | `CONFLICT` | Conflicting or repeated state transition |
| 413 | `PAYLOAD_TOO_LARGE` | Upload exceeds permitted size |
| 422 | `VALIDATION_ERROR` | Invalid field values |
| 500 | `INTERNAL_SERVER_ERROR` | Unexpected server error |
| 503 | `SERVICE_UNAVAILABLE` | Required service unavailable |

The client should display the server's `message` where possible, rather than exposing raw stack traces.

## 4. Health and readiness

### 4.1 Backend health

`GET /health`

Authentication: Not required.

Success response:

```json
{
  "status": "ok",
  "service": "backend"
}
```

This checks backend process liveness.

### 4.2 Backend readiness

`GET /ready`

Authentication: Not required.

Success response:

```json
{
  "status": "ready",
  "database": "up",
  "matchingService": "up"
}
```

The backend checks PostgreSQL and the matching service.

If a dependency is unavailable, the backend returns HTTP `503` with the standard error envelope.

## 5. Authentication endpoints

### 5.1 Register

`POST /auth/register`

Authentication: Public.

Candidate request:

```json
{
  "email": "candidate.demo@example.test",
  "password": "adoptajob-demo",
  "role": "candidate",
  "displayName": "Demo Candidate",
  "ageConfirmed": true,
  "privacyAccepted": true
}
```

Recruiter registration can additionally include:

```json
{
  "companyName": "Example Company",
  "companySector": "Technology"
}
```

Required fields:

- `email`
- `password`
- `role`
- `displayName`
- `ageConfirmed`
- `privacyAccepted`

Recruiter company information is optional during registration in the current implementation. A recruiter without a company must create or join one before using company-dependent features.

Success: HTTP `201`.

Response: `{ "user": {...}, "token": "..." }`.

### 5.2 Login

`POST /auth/login`

Authentication: Public.

Request:

```json
{
  "email": "candidate.demo@example.test",
  "password": "adoptajob-demo"
}
```

Success: HTTP `200`.

Response: Authentication response containing `user` and `token`.

### 5.3 Restore session

`GET /auth/me`

Authentication: Required.

Success:

```json
{
  "user": {
    "id": "USER_UUID",
    "email": "candidate@example.test",
    "role": "CANDIDATE",
    "displayName": "Demo Candidate"
  }
}
```

### 5.4 Logout

`POST /auth/logout`

Authentication: Required.

Success: HTTP `204`, no response body.

The backend records token revocation. Android must clear its local session.

## 6. Candidate endpoints

### 6.1 Read candidate profile

`GET /candidate/profile`

Role: `CANDIDATE`.

Success:

```json
{
  "profile": {
    "userId": "USER_UUID",
    "displayName": "Demo Candidate",
    "desiredRoles": "Backend Engineer, Mobile Engineer",
    "skills": ["Kotlin", "SQL", "Python"],
    "educationLevel": "Bachelor",
    "experienceYears": "2",
    "preferredLocations": "Remote, Beijing",
    "contractType": "Full-time"
  }
}
```

### 6.2 Update candidate profile

`PUT /candidate/profile`

Role: `CANDIDATE`.

Request:

```json
{
  "displayName": "Demo Candidate",
  "desiredRoles": "Backend Engineer, Mobile Engineer",
  "skills": ["Kotlin", "SQL", "Python"],
  "educationLevel": "Bachelor",
  "experienceYears": "2",
  "preferredLocations": "Remote, Beijing",
  "contractType": "Full-time"
}
```

Success: HTTP `200`.

Response: `{ "profile": {...} }`.

Important implementation rules:

- `experienceYears` is a non-negative integer represented as a string in the API.
- The backend normalizes candidate skills, desired roles, locations and contract preferences into tag records.
- Supported education values are mapped to the backend education enumeration.
- The response preserves the client-facing profile structure.

### 6.3 Candidate feed

`GET /candidate/feed`

Role: `CANDIDATE`.

Optional query parameter:

| Parameter | Default | Maximum |
|---|---:|---:|
| `limit` | 20 | 50 |

Success:

```json
{
  "cards": [
    {
      "id": "CARD_UUID",
      "kind": "JOB",
      "companyName": "Example Company",
      "sector": "Technology",
      "title": "Junior Backend Engineer",
      "description": "Build and maintain backend services.",
      "location": "Remote",
      "contractType": "Full-time",
      "tags": ["Python", "SQL", "FastAPI"],
      "salaryRange": "70000-90000",
      "perks": "Remote work",
      "matchScore": 8,
      "status": "PUBLISHED",
      "published": true,
      "createdAt": "2026-12-01T08:00:00.000Z"
    }
  ],
  "source": "MATCHING_SERVICE",
  "nextCursor": null
}
```

The response may use either:

- `MATCHING_SERVICE`
- `POSTGRESQL_FALLBACK`

The backend excludes previously swiped cards and unpublished or deleted cards. If ranking is unavailable, it falls back to publication-date ordering.

The current implementation returns `nextCursor: null`; cursor-based feed pagination is not yet implemented in this route.

### 6.4 Candidate swipe

`POST /candidate/swipes`

Role: `CANDIDATE`.

Required headers:

```http
Authorization: Bearer JWT_TOKEN
Idempotency-Key: UUID_V4
Content-Type: application/json
```

Request:

```json
{
  "cardId": "CARD_UUID",
  "action": "LIKE"
}
```

Allowed actions:

- `LIKE`
- `PASS`
- `GREEN_FLAG`
- `RED_FLAG`

Success response:

```json
{
  "recorded": true,
  "cardId": "CARD_UUID",
  "action": "LIKE"
}
```

The idempotency key must be a UUID v4. Replaying the same key and request must not create another swipe. Reusing a key with a different request returns a conflict.

Only a candidate can swipe. A recruiter decision is required to create a match after a candidate likes a job card.

## 7. Recruiter and company endpoints

### 7.1 Create recruiter company

`POST /recruiter/company`

Role: `RECRUITER`.

Request:

```json
{
  "name": "Example Company",
  "sector": "Technology"
}
```

Success: HTTP `201`.

Response:

```json
{
  "company": {
    "id": "COMPANY_UUID",
    "name": "Example Company",
    "sector": "Technology"
  }
}
```

A recruiter who already belongs to a company cannot create another company through this endpoint.

### 7.2 Create company invitation

`POST /recruiter/company/invitations`

Role: `RECRUITER`, with an existing company membership.

Request body: Not required.

Success: HTTP `201`.

Response:

```json
{
  "invitation": {
    "id": "INVITATION_UUID",
    "companyId": "COMPANY_UUID",
    "code": "32_CHARACTER_HEX_CODE",
    "createdAt": "2026-12-01T08:00:00.000Z"
  }
}
```

The invitation code is used by another recruiter to join the company.

### 7.3 Join company

`POST /recruiter/company/join`

Role: `RECRUITER`.

Request:

```json
{
  "invitationCode": "32_CHARACTER_HEX_CODE"
}
```

Success:

```json
{
  "company": {
    "id": "COMPANY_UUID",
    "name": "Example Company",
    "sector": "Technology"
  }
}
```

A recruiter already assigned to a company cannot join another company through this endpoint. An invitation code can only be used once.

### 7.4 List recruiter cards

`GET /recruiter/cards`

Role: `RECRUITER`, with company membership.

Success:

```json
{
  "cards": [
    {
      "id": "CARD_UUID",
      "kind": "JOB",
      "companyName": "Example Company",
      "sector": "Technology",
      "title": "Backend Engineer",
      "description": "Develop backend services.",
      "location": "Remote",
      "contractType": "Full-time",
      "tags": ["Python", "SQL"],
      "salaryRange": "70000-90000",
      "perks": "Remote work",
      "matchScore": null,
      "status": "PUBLISHED",
      "createdAt": "2026-12-01T08:00:00.000Z"
    }
  ]
}
```

### 7.5 Create recruiter card

`POST /recruiter/cards`

Role: `RECRUITER`, with company membership.

Request:

```json
{
  "kind": "JOB",
  "title": "Backend Engineer",
  "description": "Develop backend services.",
  "location": "Remote",
  "contractType": "Full-time",
  "tags": ["Python", "SQL", "FastAPI"],
  "salaryRange": "70000-90000",
  "perks": "Remote work",
  "status": "PUBLISHED"
}
```

Supported card kinds:

- `JOB`
- `COMPANY`

Supported initial statuses:

- `DRAFT`
- `PUBLISHED`

Job cards require a location and supported contract type. At least one tag is required.

The company and sector are derived from the authenticated recruiter's company membership. A client cannot gain company ownership by submitting a different company name.

Success: HTTP `201`, response `{ "card": {...} }`.

### 7.6 Update recruiter card

`PATCH /recruiter/cards/{cardId}`

Role: `RECRUITER`, owning company only.

The request may contain fields to update:

```json
{
  "title": "Senior Backend Engineer",
  "description": "Maintain and improve backend services.",
  "location": "Beijing",
  "contractType": "Full-time",
  "tags": ["Python", "FastAPI", "PostgreSQL"],
  "salaryRange": "80000-100000",
  "perks": "Hybrid work"
}
```

Only supplied fields are updated. The backend validates the card and its company ownership.

Success: HTTP `200`, response `{ "card": {...} }`.

### 7.7 Publish card

`POST /recruiter/cards/{cardId}/publish`

Success:

```json
{
  "cardId": "CARD_UUID",
  "status": "PUBLISHED"
}
```

The card must satisfy the publication requirements.

### 7.8 Unpublish card

`POST /recruiter/cards/{cardId}/unpublish`

Success:

```json
{
  "cardId": "CARD_UUID",
  "status": "UNPUBLISHED"
}
```

### 7.9 Delete card

`DELETE /recruiter/cards/{cardId}`

Success: HTTP `204`.

The backend marks the card as deleted rather than exposing a physical database deletion operation.

## 8. Recruiter interested candidates and decisions

### 8.1 List interested candidates

`GET /recruiter/interested`

Role: `RECRUITER`, with company membership.

Success:

```json
{
  "swipes": [
    {
      "id": "SWIPE_UUID",
      "cardId": "CARD_UUID",
      "cardTitle": "Backend Engineer",
      "candidateId": "CANDIDATE_UUID",
      "candidateDisplayName": "Demo Candidate",
      "candidateSkills": ["Python", "SQL"],
      "action": "LIKE",
      "createdAt": "2026-12-01T08:00:00.000Z"
    }
  ]
}
```

The backend returns likes for job cards belonging to the recruiter's company, excluding decisions already made by that recruiter.

A recruiter cannot access another company's candidate interests.

### 8.2 Accept or decline a candidate

`POST /recruiter/interested/{swipeId}/decision`

Role: `RECRUITER`, authorized for the card's company.

Accept request:

```json
{
  "decision": "ACCEPT"
}
```

Decline request:

```json
{
  "decision": "DECLINE"
}
```

For `ACCEPT`, the backend creates or retrieves the match for the candidate, recruiter and card.

Response structure:

```json
{
  "swipeId": "SWIPE_UUID",
  "decision": "ACCEPT",
  "match": {
    "id": "MATCH_UUID",
    "cardId": "CARD_UUID",
    "candidateId": "CANDIDATE_UUID",
    "recruiterId": "RECRUITER_UUID",
    "status": "MATCHED",
    "createdAt": "2026-12-01T08:00:00.000Z"
  }
}
```

For `DECLINE`, the `match` value is `null`.

Only the recruiter's own decision is recorded. Different authorized recruiters can independently accept the same candidate's like and receive distinct matches.

## 9. Recruiter notifications

### 9.1 Read recruiter notifications

`GET /recruiter/notifications`

Role: `RECRUITER`, with company membership.

Success:

```json
{
  "notifications": [
    {
      "cardId": "CARD_UUID",
      "cardTitle": "Backend Engineer",
      "newLikes": 3
    }
  ],
  "unreadCount": 3,
  "checkedAt": "2026-12-01T08:00:00.000Z"
}
```

The backend groups new candidate likes by job card and updates the recruiter's notification checkpoint.

## 10. Matches, chat and applications

### 10.1 List matches

`GET /matches`

Role: `CANDIDATE` or `RECRUITER`.

Candidate response includes candidate-visible match details, including:

- `id`
- `cardId`
- `cardTitle`
- `companyName`
- `recruiterDisplayName`
- `lastMessage`
- `isNew`
- `createdAt`
- `status`

Recruiter response includes recruiter-visible match details, including:

- `id`
- `cardId`
- `cardTitle`
- `candidateDisplayName`
- `lastMessage`
- `isNew`
- `createdAt`
- `status`

The backend returns participant-scoped information. Do not expose private contact details simply because a match exists.

Possible statuses include `MATCHED`, `POSITION_CLOSED` and `ACCOUNT_DELETED`.

### 10.2 Read match messages

`GET /matches/{matchId}/messages`

Role: A participant in the match.

Optional query parameters:

| Parameter | Default | Maximum |
|---|---:|---:|
| `limit` | 50 | 100 |
| `before` | None | Valid timestamp |

Response:

```json
{
  "messages": [
    {
      "id": "MESSAGE_UUID",
      "senderId": "USER_UUID",
      "body": "Hello, thank you for your interest.",
      "createdAt": "2026-12-01T08:00:00.000Z"
    }
  ],
  "nextCursor": null
}
```

### 10.3 Send match message

`POST /matches/{matchId}/messages`

Role: A participant in the match.

Request:

```json
{
  "message": "Hello, thank you for your interest."
}
```

Success: HTTP `201`.

Response:

```json
{
  "message": {
    "id": "MESSAGE_UUID",
    "senderId": "USER_UUID",
    "body": "Hello, thank you for your interest.",
    "createdAt": "2026-12-01T08:00:00.000Z"
  }
}
```

Messages must contain 1–1000 characters. Closed matches cannot receive messages.

### 10.4 Unmatch

`POST /matches/{matchId}/unmatch`

Role: A participant in the match.

Success: HTTP `204`.

The match is ended. Associated CV storage is scheduled for cleanup by the implemented flow.

### 10.5 Submit application

`POST /matches/{matchId}/application`

Role: `CANDIDATE`, for a valid open job match.

JSON request without a CV:

```json
{
  "message": "I am interested in this position."
}
```

Alternatively, use `multipart/form-data` with:

- `message`: application message.
- `cv`: optional PDF file.

CV limit: 5 MB.

Success: HTTP `201`.

Response:

```json
{
  "application": {
    "id": "APPLICATION_UUID",
    "matchId": "MATCH_UUID",
    "message": "I am interested in this position.",
    "cvSizeBytes": null,
    "createdAt": "2026-12-01T08:00:00.000Z",
    "cvAvailable": false
  }
}
```

An application can only be submitted once per match.

CV uploads are disabled unless the backend configuration enables them. The local file-storage implementation is for demonstration only, not a production storage/security decision.

### 10.6 Read application

`GET /matches/{matchId}/application`

Role: The authorized recruiter.

Success:

```json
{
  "application": {
    "id": "APPLICATION_UUID",
    "matchId": "MATCH_UUID",
    "message": "I am interested in this position.",
    "cvSizeBytes": null,
    "cvAvailable": false,
    "createdAt": "2026-12-01T08:00:00.000Z"
  }
}
```

### 10.7 Download application CV

`GET /matches/{matchId}/application/cv`

Role: The authorized recruiter.

Returns PDF file bytes with `Content-Type: application/pdf` when an available CV exists.

This is a binary response, not a JSON response.

## 11. Reports and account data

### 11.1 Submit report

`POST /reports`

Role: Authenticated user.

Request:

```json
{
  "targetType": "CARD",
  "targetId": "CARD_UUID",
  "reason": "This card contains misleading information."
}
```

Supported `targetType` values:

- `CARD`
- `USER`
- `MESSAGE`

The reason must contain 1–500 characters.

Success: HTTP `201`.

Response:

```json
{
  "report": {
    "id": "REPORT_UUID",
    "targetType": "CARD",
    "createdAt": "2026-12-01T08:00:00.000Z"
  }
}
```

### 11.2 Export account data

`GET /account/export`

Role: Authenticated user.

Returns an account-data JSON export containing the account and applicable profile, swipes, matches, messages and applications.

The export scope has a documented outstanding SRS issue. Do not describe it as a fully verified GDPR-compliant export.

### 11.3 Delete account

`DELETE /account`

Role: Authenticated user.

Success: HTTP `204`.

The backend runs account deletion and attempts to clean up associated local CV files. A cleanup failure can return an error requiring attention even after the account deletion operation has occurred.

## 12. Internal matching-service contract

The Android app must never call the matching service directly.

The Fastify gateway calls the matching service internally.

### 12.1 Ranking endpoint

`POST /internal/matching/rank`

Required internal headers:

```http
Content-Type: application/json
X-API-Key: MATCHING_SERVICE_API_KEY
X-Request-ID: REQUEST_ID
```

Request:

```json
{
  "candidateId": "CANDIDATE_UUID",
  "limit": 20,
  "cursor": null
}
```

Response:

```json
{
  "items": [
    {
      "cardId": "CARD_UUID",
      "score": 8
    }
  ],
  "nextCursor": null
}
```

The gateway:

1. Authenticates the candidate.
2. Requests ranking results from the matching service.
3. Loads canonical card records from PostgreSQL.
4. Filters cards that are no longer eligible.
5. Returns public card DTOs to Android.

If ranking fails or times out, the gateway falls back to PostgreSQL publication-date ordering.

### 12.2 Health endpoint

`GET /health`

The matching service exposes a health check used by backend readiness.

### 12.3 Data ownership

- PostgreSQL is the source of truth.
- Neo4j is a derived graph projection.
- The matching service must not write canonical accounts, cards, swipes or matches back to PostgreSQL.
- The matching graph must exclude sensitive attributes and personal information not approved for ranking.

## 13. Android DTO compatibility

The Android project currently defines its API data models in:

`app/src/main/java/com/adoptajob/android/data/ApiModels.kt`

The client should use the following field
