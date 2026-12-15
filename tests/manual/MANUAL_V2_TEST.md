# AdoptAJob V2 Backend Manual Test

**Status:** Procedure prepared; live Docker/Android execution is pending.  
**Environment:** Disposable local database, synthetic accounts and synthetic
CV only. Never run the seed against data that must be kept.

This procedure verifies the V2 backend slice against SRS v1.2. It does not
claim that the Android client is integrated with every new endpoint.

## 1. Prerequisites and clean startup

1. Install Node.js 22.12 or newer within major version 22 (the backend's
   `engines` range is `>=22.12 <23`), npm and
   Docker Desktop. Start Docker Desktop before continuing.
2. In PowerShell, from the repository root, confirm the tools and copy the
   local environment template:

   ```powershell
   node --version
   npm --version
   docker --version
   docker compose version
   Copy-Item .env.example .env
   ```

   Replace every placeholder in `.env` with a random local-only value. Do not
   commit `.env` or use real personal data.
3. Validate Compose configuration and start all services:

   ```powershell
   docker compose config
   docker compose up --build -d
   docker compose ps
   ```

   Wait until PostgreSQL, Neo4j, matching and backend health checks are
   healthy. The backend container applies Prisma migrations during startup.
4. Install backend dependencies and load demo data into the **disposable
   local database**:

   ```powershell
   Push-Location src/backend
   npm ci
   npm run db:generate
   npm run db:seed
   Pop-Location
   ```

   **Warning:** `npm run db:seed` empties application tables before inserting
   synthetic fixtures. Do not run it against a shared or valuable database.
5. Verify liveness and readiness:

   ```powershell
   Invoke-RestMethod http://localhost:3000/health
   Invoke-RestMethod http://localhost:3000/ready
   ```

   Both must return HTTP 200. If readiness fails, inspect `docker compose ps`
   and `docker compose logs backend matching postgres`.

## 2. Create isolated test accounts

Run the following once for a fresh test run. The generated email addresses
avoid collisions between runs; the password is only for this local demo:

```powershell
$base = "http://localhost:3000"
$run = [guid]::NewGuid().ToString("N")
$password = "V2-Test-$run-Aa9!"

$candidate = Invoke-RestMethod -Method Post -Uri "$base/auth/register" `
  -ContentType "application/json" `
  -Body (@{
    email = "candidate.$run@example.test"
    password = $password
    role = "candidate"
    displayName = "Synthetic Candidate"
    ageConfirmed = $true
    privacyAccepted = $true
  } | ConvertTo-Json)
$candidateToken = $candidate.token
$candidateId = $candidate.user.id

$recruiterA = Invoke-RestMethod -Method Post -Uri "$base/auth/register" `
  -ContentType "application/json" `
  -Body (@{
    email = "recruiter-a.$run@example.test"
    password = $password
    role = "recruiter"
    displayName = "Synthetic Recruiter A"
    ageConfirmed = $true
    privacyAccepted = $true
  } | ConvertTo-Json)
$recruiterAToken = $recruiterA.token

$recruiterB = Invoke-RestMethod -Method Post -Uri "$base/auth/register" `
  -ContentType "application/json" `
  -Body (@{
    email = "recruiter-b.$run@example.test"
    password = $password
    role = "recruiter"
    displayName = "Synthetic Recruiter B"
    ageConfirmed = $true
    privacyAccepted = $true
  } | ConvertTo-Json)
$recruiterBToken = $recruiterB.token

$recruiterC = Invoke-RestMethod -Method Post -Uri "$base/auth/register" `
  -ContentType "application/json" `
  -Body (@{
    email = "recruiter-c.$run@example.test"
    password = $password
    role = "recruiter"
    displayName = "Synthetic Recruiter C"
    ageConfirmed = $true
    privacyAccepted = $true
  } | ConvertTo-Json)
$recruiterCToken = $recruiterC.token

$candidateHeaders = @{ Authorization = "Bearer $candidateToken" }
$recruiterAHeaders = @{ Authorization = "Bearer $recruiterAToken" }
$recruiterBHeaders = @{ Authorization = "Bearer $recruiterBToken" }
$recruiterCHeaders = @{ Authorization = "Bearer $recruiterCToken" }
```

Check `GET /auth/me` for each token. An unauthenticated request to
`GET /matches` must return 401 with `{ "code": "...", "message": "..." }`.
These checks cover REQ-FUNC-001, REQ-FUNC-002 and REQ-INT-007.

## 3. Company membership and invitation

Create a company using recruiter A, then generate a single-use invitation and
join with recruiter B:

```powershell
$company = Invoke-RestMethod -Method Post -Uri "$base/recruiter/company" `
  -Headers $recruiterAHeaders -ContentType "application/json" `
  -Body (@{ name = "Synthetic V2 Company $run"; sector = "Technology" } | ConvertTo-Json)
$invite = Invoke-RestMethod -Method Post -Uri "$base/recruiter/company/invitations" `
  -Headers $recruiterAHeaders
$inviteBody = @{ invitationCode = $invite.invitation.code } | ConvertTo-Json -Compress
Invoke-RestMethod -Method Post -Uri "$base/recruiter/company/join" `
  -Headers $recruiterBHeaders -ContentType "application/json" `
  -Body $inviteBody
curl.exe -sS -o NUL -w "%{http_code}`n" -X POST `
  -H "Authorization: Bearer $recruiterCToken" `
  -H "Content-Type: application/json" -d $inviteBody `
  "$base/recruiter/company/join"
$secondInvite = Invoke-RestMethod -Method Post -Uri "$base/recruiter/company/invitations" `
  -Headers $recruiterAHeaders
$secondInviteBody = @{ invitationCode = $secondInvite.invitation.code } | ConvertTo-Json -Compress
curl.exe -sS -o NUL -w "%{http_code}`n" -X POST `
  -H "Authorization: Bearer $recruiterBToken" `
  -H "Content-Type: application/json" -d $secondInviteBody `
  "$base/recruiter/company/join"
```

The first join response must be successful; recruiter C reusing that code must
receive 404, and recruiter B attempting to join another company must receive
409. Verify that recruiters A and B can see/manage the same company's cards.
This covers REQ-FUNC-003 and REQ-FUNC-025.

Create a separate company and published card with recruiter C. It will be
used to check company isolation and the last-recruiter deletion behavior:

```powershell
$otherCompany = Invoke-RestMethod -Method Post -Uri "$base/recruiter/company" `
  -Headers $recruiterCHeaders -ContentType "application/json" `
  -Body (@{ name = "Isolated Synthetic Company $run"; sector = "Design" } | ConvertTo-Json)
$isolatedCard = Invoke-RestMethod -Method Post -Uri "$base/recruiter/cards" `
  -Headers $recruiterCHeaders -ContentType "application/json" `
  -Body (@{
    kind = "JOB"
    title = "Isolated test position $run"
    description = "Synthetic company-isolation test."
    location = "Remote"
    contractType = "FULL_TIME"
    tags = @("test")
    status = "PUBLISHED"
  } | ConvertTo-Json)
$isolatedCardId = $isolatedCard.card.id
```

## 4. Card create, edit, publish, hide and delete

Create a draft Job Card, publish it, and verify that it appears in the
candidate feed:

```powershell
$card = Invoke-RestMethod -Method Post -Uri "$base/recruiter/cards" `
  -Headers $recruiterAHeaders -ContentType "application/json" `
  -Body (@{
    kind = "JOB"
    title = "Synthetic Backend Engineer $run"
    description = "A synthetic test position."
    location = "Remote"
    contractType = "FULL_TIME"
    tags = @("typescript", "backend")
    status = "DRAFT"
  } | ConvertTo-Json)
$cardId = $card.card.id

Invoke-RestMethod -Method Post -Uri "$base/recruiter/cards/$cardId/publish" `
  -Headers $recruiterAHeaders
$feed = Invoke-RestMethod -Uri "$base/candidate/feed" -Headers $candidateHeaders
$feed.cards | Where-Object { $_.id -eq $cardId }
```

The published card must be in the feed. `PATCH /recruiter/cards/{cardId}` to
Change its title and verify the edited title in the next feed request. Attempt
to patch recruiter C's card with recruiter A; the API must not reveal or modify
it (expect 404):

```powershell
Invoke-RestMethod -Method Patch -Uri "$base/recruiter/cards/$cardId" `
  -Headers $recruiterAHeaders -ContentType "application/json" `
  -Body (@{ title = "Edited Synthetic Engineer $run" } | ConvertTo-Json)
curl.exe -sS -o NUL -w "%{http_code}`n" -X PATCH `
  -H "Authorization: Bearer $recruiterAToken" `
  -H "Content-Type: application/json" `
  -d '{"title":"Must not be applied"}' `
  "$base/recruiter/cards/$isolatedCardId"
```

The second request must return 404.

Create a second draft as a lifecycle-only card. Publish, unpublish and verify
it disappears from the feed; publish it again, then delete it and verify it
stays absent:

```powershell
$lifecycleCard = Invoke-RestMethod -Method Post -Uri "$base/recruiter/cards" `
  -Headers $recruiterAHeaders -ContentType "application/json" `
  -Body (@{
    kind = "JOB"
    title = "Lifecycle Test $run"
    description = "Synthetic card for publish/hide/delete checks."
    location = "Remote"
    contractType = "FULL_TIME"
    tags = @("test")
    status = "DRAFT"
  } | ConvertTo-Json)
$lifecycleId = $lifecycleCard.card.id
Invoke-RestMethod -Method Post -Uri "$base/recruiter/cards/$lifecycleId/publish" `
  -Headers $recruiterAHeaders
Invoke-RestMethod -Method Post -Uri "$base/recruiter/cards/$lifecycleId/unpublish" `
  -Headers $recruiterAHeaders
(Invoke-RestMethod -Uri "$base/candidate/feed" -Headers $candidateHeaders).cards |
  Where-Object { $_.id -eq $lifecycleId }
Invoke-RestMethod -Method Post -Uri "$base/recruiter/cards/$lifecycleId/publish" `
  -Headers $recruiterAHeaders
Invoke-WebRequest -Method Delete -Uri "$base/recruiter/cards/$lifecycleId" `
  -Headers $recruiterAHeaders
```

A deleted card must not appear in the interested list. For a card with an
existing match, unpublishing or deleting must preserve the match as
`Position closed`. This covers REQ-FUNC-008 and REQ-FUNC-009.

The current backend does not implement card-image upload. SRS Appendix B
issue 10 leaves upload-security/storage decisions open; do not treat image
upload as passed.

## 5. Candidate swipe, recruiter notification and independent decisions

Like the first published Job Card:

```powershell
$swipeHeaders = @{
  Authorization = "Bearer $candidateToken"
  "Idempotency-Key" = [guid]::NewGuid().ToString()
}
Invoke-RestMethod -Method Post -Uri "$base/candidate/swipes" `
  -Headers $swipeHeaders -ContentType "application/json" `
  -Body (@{ cardId = $cardId; action = "LIKE" } | ConvertTo-Json)
```

Verify that another feed request no longer contains that card. Open recruiter
A's `GET /recruiter/notifications`: the card should have one new like; opening
the route again should advance the checkpoint and not count that like as new.
`GET /recruiter/interested` should show the candidate without exposing their
email address.

Accept as recruiter A:

```powershell
$interested = Invoke-RestMethod -Uri "$base/recruiter/interested" `
  -Headers $recruiterAHeaders
$swipeId = ($interested.swipes | Where-Object { $_.cardId -eq $cardId }).id
Invoke-RestMethod -Method Post -Uri "$base/recruiter/interested/$swipeId/decision" `
  -Headers $recruiterAHeaders -ContentType "application/json" `
  -Body (@{ decision = "ACCEPT" } | ConvertTo-Json)
```

Before deciding as recruiter B, verify the same candidate remains in B's
interested list. Accept as B and verify the candidate receives two separate
matches, one for each accepting recruiter. Check `recruiter_decisions` in
PostgreSQL and confirm there is one decision row per recruiter. This covers
REQ-FUNC-012, REQ-FUNC-016, REQ-FUNC-017 and REQ-FUNC-024.

Also swipe `GREEN_FLAG`, `RED_FLAG` and `PASS` on separate published cards.
The following loop creates three fresh cards and records one action on each:

```powershell
foreach ($action in @("GREEN_FLAG", "RED_FLAG", "PASS")) {
  $signalCard = Invoke-RestMethod -Method Post -Uri "$base/recruiter/cards" `
    -Headers $recruiterAHeaders -ContentType "application/json" `
    -Body (@{
      kind = "JOB"
      title = "$action test $run"
      description = "Synthetic signal test card."
      location = "Remote"
      contractType = "FULL_TIME"
      tags = @("signal-test")
      status = "PUBLISHED"
    } | ConvertTo-Json)
  $signalHeaders = @{
    Authorization = "Bearer $candidateToken"
    "Idempotency-Key" = [guid]::NewGuid().ToString()
  }
  Invoke-RestMethod -Method Post -Uri "$base/candidate/swipes" `
    -Headers $signalHeaders -ContentType "application/json" `
    -Body (@{ cardId = $signalCard.card.id; action = $action } | ConvertTo-Json)
}
```

Each card must leave the feed; none of those actions may create a recruiter
interest notification. This covers REQ-FUNC-011, REQ-FUNC-013, REQ-FUNC-014
and REQ-FUNC-015.

## 6. Match indicators, chat, application and CV

Call `GET /matches` as the candidate and as each recruiter. Verify each
response contains only that participant's matches, displays the other
participant and Job Card, and includes the latest message when present.
The first request after a new match must report `isNew: true`; after the list
has been opened, the `matches_seen_at` checkpoint is updated. This covers
REQ-FUNC-018 and REQ-FUNC-019.

Send a message as the candidate and read it as recruiter A:

```powershell
$candidateMatch = (Invoke-RestMethod -Uri "$base/matches" `
  -Headers $candidateHeaders).matches |
  Where-Object { $_.cardId -eq $cardId -and $_.recruiterDisplayName -eq "Synthetic Recruiter A" } |
  Select-Object -First 1
$matchId = $candidateMatch.id
$sent = Invoke-RestMethod -Method Post -Uri "$base/matches/$matchId/messages" `
  -Headers $candidateHeaders -ContentType "application/json" `
  -Body (@{ message = "Synthetic V2 test message." } | ConvertTo-Json)
Invoke-RestMethod -Uri "$base/matches/$matchId/messages" -Headers $recruiterAHeaders
```

Apply as the candidate and read the application as recruiter A:

```powershell
Invoke-RestMethod -Method Post -Uri "$base/matches/$matchId/application" `
  -Headers $candidateHeaders -ContentType "application/json" `
  -Body (@{ message = "Synthetic application message." } | ConvertTo-Json)
Invoke-RestMethod -Uri "$base/matches/$matchId/application" -Headers $recruiterAHeaders
```

For CV storage validation, use the separate match with recruiter B so the
earlier no-CV application does not occupy this match:

```powershell
$candidateMatchB = (Invoke-RestMethod -Uri "$base/matches" `
  -Headers $candidateHeaders).matches |
  Where-Object { $_.cardId -eq $cardId -and $_.recruiterDisplayName -eq "Synthetic Recruiter B" } |
  Select-Object -First 1
$matchIdWithCv = $candidateMatchB.id
$badCvPath = Join-Path $env:TEMP "adoptajob-bad-$run.pdf"
[System.IO.File]::WriteAllText($badCvPath, "not a PDF")
curl.exe -sS -o NUL -w "%{http_code}`n" -X POST "$base/matches/$matchIdWithCv/application" `
  -H "Authorization: Bearer $candidateToken" `
  -F "message=Synthetic CV test" -F "cv=@$badCvPath;type=application/pdf"

$largeCvPath = Join-Path $env:TEMP "adoptajob-large-$run.pdf"
$stream = [System.IO.File]::Create($largeCvPath)
$stream.SetLength(5242881)
$stream.Dispose()
curl.exe -sS -o NUL -w "%{http_code}`n" -X POST "$base/matches/$matchIdWithCv/application" `
  -H "Authorization: Bearer $candidateToken" `
  -F "message=Synthetic CV test" -F "cv=@$largeCvPath;type=application/pdf"

$cvPath = Join-Path $env:TEMP "adoptajob-$run.pdf"
[System.IO.File]::WriteAllBytes($cvPath, [System.Text.Encoding]::ASCII.GetBytes(
  "%PDF-1.4`n% synthetic test PDF`n%%EOF`n"))
curl.exe -sS -X POST "$base/matches/$matchIdWithCv/application" `
  -H "Authorization: Bearer $candidateToken" `
  -F "message=Synthetic CV application" -F "cv=@$cvPath;type=application/pdf"
curl.exe -sS -o (Join-Path $env:TEMP "adoptajob-download-$run.pdf") `
  -H "Authorization: Bearer $recruiterBToken" `
  "$base/matches/$matchIdWithCv/application/cv"
curl.exe -sS -o NUL -w "%{http_code}`n" `
  -H "Authorization: Bearer $candidateToken" `
  "$base/matches/$matchIdWithCv/application/cv"
```

Verify that:

- a file without the `%PDF-` signature is rejected with 422;
- a file larger than 5 MiB is rejected with 413;
- the candidate cannot download the CV;
- the recruiter in the match can download it;
- the file is absent from static/public routes.

Only use a generated test PDF; never upload a real CV. This covers
REQ-FUNC-020 and REQ-FUNC-021. The local filesystem volume is a demo-only
choice; production upload security remains open under SRS Appendix B issue 10.

## 7. Report, export, unmatch and account deletion

Create reports for the test card, another user, and the message recruiter A
received from the candidate. Verify each response is 201 and each report is
persisted with the correct reporter, target, reason and timestamp:

```powershell
Invoke-RestMethod -Method Post -Uri "$base/reports" -Headers $candidateHeaders `
  -ContentType "application/json" `
  -Body (@{ targetType = "CARD"; targetId = $cardId; reason = "Synthetic card report" } | ConvertTo-Json)
Invoke-RestMethod -Method Post -Uri "$base/reports" -Headers $candidateHeaders `
  -ContentType "application/json" `
  -Body (@{ targetType = "USER"; targetId = $recruiterA.user.id; reason = "Synthetic user report" } | ConvertTo-Json)
Invoke-RestMethod -Method Post -Uri "$base/reports" -Headers $recruiterAHeaders `
  -ContentType "application/json" `
  -Body (@{ targetType = "MESSAGE"; targetId = $sent.message.id; reason = "Synthetic message report" } | ConvertTo-Json)
```

A sender must not report their own message through the message target route.
This covers REQ-FUNC-023.

Call `GET /account/export` as the candidate. Confirm it returns JSON with the
candidate's account/profile, swipes/flags, matches, messages authored by that
candidate and candidate applications. Confirm the export contains neither
CV bytes nor the other participant's messages. Broader export categories
remain pending SRS Appendix B issue 9 (REQ-COMP-002).

Unmatch the CV match. A further message send must return 409 and the local CV
must be removed (the final CV download request must return 404):

```powershell
Invoke-WebRequest -Method Post -Uri "$base/matches/$matchIdWithCv/unmatch" `
  -Headers $candidateHeaders
curl.exe -sS -o NUL -w "%{http_code}`n" -X POST `
  -H "Authorization: Bearer $candidateToken" `
  -H "Content-Type: application/json" `
  -d '{"message":"Must be rejected after unmatch"}' `
  "$base/matches/$matchIdWithCv/messages"
curl.exe -sS -o NUL -w "%{http_code}`n" `
  -H "Authorization: Bearer $recruiterBToken" `
  "$base/matches/$matchIdWithCv/application/cv"
```

The message request must return 409. This covers REQ-FUNC-022.

Finally delete the candidate account:

```powershell
Invoke-WebRequest -Method Delete -Uri "$base/account" -Headers $candidateHeaders
```

Check invalid sign-in and the revoked deleted-account token:

```powershell
$loginBody = @{
  email = "candidate.$run@example.test"
  password = "Definitely-not-the-test-password"
} | ConvertTo-Json -Compress
curl.exe -sS -o NUL -w "%{http_code}`n" -X POST `
  -H "Content-Type: application/json" -d $loginBody "$base/auth/login"
curl.exe -sS -o NUL -w "%{http_code}`n" `
  -H "Authorization: Bearer $candidateToken" "$base/auth/me"
```

Both requests must return 401. Verify the other party sees `Account deleted`,
and can no longer message that match.
the other party sees `Account deleted`, and can no longer message that match.
Delete recruiter C, who is the only recruiter in the isolated company, and
verify that the company's published card becomes `UNPUBLISHED`:

```powershell
Invoke-WebRequest -Method Delete -Uri "$base/account" -Headers $recruiterCHeaders
docker compose exec postgres psql -U adoptajob -d adoptajob `
  -c "SELECT status FROM cards WHERE id = '$isolatedCardId';"
```

The card status must be `UNPUBLISHED`. Inspect PostgreSQL immediately and the
graph after the next graph-sync interval (300 seconds by default); the
deleted candidate identifier must be absent from both:

```powershell
docker compose exec postgres psql -U adoptajob -d adoptajob `
  -c "SELECT COUNT(*) FROM users WHERE id = '$candidateId';"
docker compose exec neo4j cypher-shell -u neo4j -p "$env:NEO4J_PASSWORD" `
  "MATCH (c:Candidate {id: '$candidateId'}) RETURN count(c) AS remainingCandidates;"
```

Both counts must be zero. This covers REQ-FUNC-004 and REQ-COMP-002.
The isolated synthetic temporary files can be removed after the checks:

```powershell
@(
  $badCvPath,
  $largeCvPath,
  $cvPath,
  (Join-Path $env:TEMP "adoptajob-download-$run.pdf")
) | Remove-Item -Force -ErrorAction SilentlyContinue
```

## 8. Sign-in timestamp, decision table and final checks

Sign in to a test recruiter account, then inspect its account row and check
`last_sign_in_at`:

```powershell
docker compose exec postgres psql -U adoptajob -d adoptajob `
  -c "SELECT email, last_sign_in_at FROM users WHERE email = 'recruiter-a.$run@example.test';"
```

Inspect decisions and match checkpoints using the locally configured database
user if it differs from `adoptajob`:

```powershell
docker compose exec postgres psql -U adoptajob -d adoptajob `
  -c "SELECT swipe_id, recruiter_id, decision, decided_at FROM recruiter_decisions ORDER BY decided_at DESC LIMIT 10;"
docker compose exec postgres psql -U adoptajob -d adoptajob `
  -c "SELECT email, matches_seen_at, interests_seen_at FROM users ORDER BY updated_at DESC LIMIT 10;"
```

Record pass/fail, tested commit SHA, OS, Node/npm/Docker versions, and any
runtime logs in the test report. Re-run backend checks:

```powershell
Push-Location src/backend
npm run db:validate
npm run typecheck
npm test
npm run build
Pop-Location
```

Do not mark the V2 E2E complete until all relevant manual steps have been
executed successfully on a fresh local stack.
