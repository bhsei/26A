# Evidence: TR-02 — Registration and Authentication

- **SRS Requirement ID**: REQ-FUNC-001..003
- **Execution Steps**: Register candidate with consent fields (`ageConfirmed=true`, `privacyAccepted=true`) via `POST /auth/register`, then authenticate via `POST /auth/login`.
- **Expected Result**: Server issues JWT Bearer token and user summary object `{ user, token }`. Local encrypted storage (`SessionStore`) saves token securely.
- **Actual Result**: Passed. Backend successfully validated input, hashed password, and issued token.
- **Evidence Path**: `docs/testing/runtime-evidence/tr-02-auth-result.md`
- **Status**: Passed
