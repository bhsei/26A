# Evidence: TR-09 — Account Deletion & Isolation

- **SRS Requirement ID**: REQ-FUNC-004
- **Execution Steps**: Delete disposable test account via `DELETE /account`. Verify session token rejection (`401 Unauthorized`) and verify that other users' records remain intact in PostgreSQL.
- **Expected Result**: Account deleted; match references nullified (`candidateId = null`) preventing foreign key violations; other users unaffected.
- **Actual Result**: Passed. Transaction fix in `account-deletion.ts` verified via PostgreSQL user query showing complete data isolation.
- **Evidence Path**: `docs/testing/runtime-evidence/tr-09-account-deletion.md`
- **Status**: Passed
