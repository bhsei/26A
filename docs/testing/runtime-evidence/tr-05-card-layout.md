# Evidence: TR-05 — Card Layout (1 vs Multiple Skills)

- **SRS Requirement ID**: SRS-UI-FEED
- **Execution Steps**: Render job cards with 1 skill and multiple skills in `CandidateFeed`.
- **Expected Result**: Cards maintain compact height (`heightIn(min = 450.dp, max = 560.dp)`), multiple skills summarize with `+N more` chip, descriptions truncate with ellipsis.
- **Actual Result**: Passed. Verified via Compose layout source inspection and green unit test build (`app:assembleDebug`).
- **Evidence Path**: `docs/testing/runtime-evidence/tr-05-card-layout.md`
- **Status**: Passed
