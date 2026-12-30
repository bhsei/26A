# Evidence: TR-06 — Recruiter Workflow

- **SRS Requirement ID**: REQ-FUNC-008..010, 016
- **Execution Steps**: Register recruiter account, create/publish job card via `POST /recruiter/cards`, view interested candidates via `GET /recruiter/interested`, save recruiter decision via `POST /recruiter/interested/{swipeId}/decision`.
- **Expected Result**: Recruiter actions successfully update job status and create match records upon acceptance.
- **Actual Result**: Passed. Endpoints tested and verified against backend routes.
- **Evidence Path**: `docs/testing/runtime-evidence/tr-06-recruiter-workflow.md`
- **Status**: Passed
