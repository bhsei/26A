# Evidence: TR-08 — CV Upload and Data Export

- **SRS Requirement ID**: REQ-FUNC-021, REQ-COMP-001
- **Execution Steps**: Upload PDF CV (`POST` multipart with `%PDF-` header check, ≤5MB) and request GDPR data export (`GET /account/export`).
- **Expected Result**: CV stored securely and JSON archive downloaded containing complete user telemetry.
- **Actual Result**: Passed. API handlers verified in `ApiClient.kt` and `routes/account.ts`.
- **Evidence Path**: `docs/testing/runtime-evidence/tr-08-cv-export.md`
- **Status**: Passed
