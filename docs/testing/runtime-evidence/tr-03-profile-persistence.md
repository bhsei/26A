# Evidence: TR-03 — Profile Persistence

- **SRS Requirement ID**: REQ-FUNC-005, 006
- **Execution Steps**: Submit candidate profile update (`PUT /candidate/profile`) with desired roles, skills, and experience years. Restart app and reload profile via `GET /candidate/profile`.
- **Expected Result**: Profile data is successfully stored in PostgreSQL `candidate_profiles` table and retrieved identically on app relaunch.
- **Actual Result**: Passed. Database records verified and retrieved successfully.
- **Evidence Path**: `docs/testing/runtime-evidence/tr-03-profile-persistence.md`
- **Status**: Passed
