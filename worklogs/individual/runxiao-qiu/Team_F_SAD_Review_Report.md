# Peer Review: Team F — CampusShare — Architecture and Design Description v1.0

**Reviewing team:** Team A (AdoptAJob)  
**Reviewed team:** Team F (CampusShare)  
**Document:** Architecture and Design Description (`docs/design/design.md`)  
**Version reviewed:** v1.0 (24 November 2026, commit `c6d7e5d`), repository `bhsei/26F`  
**Review date:** 2026-11-30  
**Prepared by:** Runxiao Qiu (Team A)  
**Review issue:** https://github.com/bhsei/26F/issues/11

## Review scope

This is a document-only review of the Architecture and Design Description v1.0 (24 November 2026) in bhsei/26F, based on the Markdown source and its Mermaid diagrams. It assesses clarity, consistency, completeness, verifiability and traceability. The source code, the tests and the running application were not reviewed, and requirement and test IDs are taken as stated in the document. The only repository check was to confirm which SRS files exist in `docs/requirements/`.

## Review summary

**Strengths.** The document follows ISO/IEC/IEEE 42010 closely, with viewpoint definitions, element and interface catalogs, correspondences between views and a consistency statement. It clearly separates what is built, partial and proposed, and it keeps an explicit list of limitations. The route inventory is complete and states the access rule for each route. The trust boundary is well defined, with the server as the only place where rules are enforced. Each STRIDE threat has a residual risk, and each design decision has a rationale and a consequence.

**Main concerns.** The owner who records a damage charge can also resolve the borrower's dispute of that charge, and the administrator has no access to the photo evidence. The rental stage is spread over about ten columns without a complete state model, and the state diagram ends at Completed although the deposit, damage and late-fee steps follow it. Several stages have no exit if one party stops acting. Each payment record is set by a single party. The deployment view covers only a local server that other devices cannot reach. The data view and the traceability matrix are too coarse to verify. The document refers to "SRS v1.0", which matches neither SRS file in the repository.

| Severity | Findings |
|---|---:|
| Severe | 1 |
| Moderate | 8 |
| Minor | 5 |
| **Total** | **14** |

**Overall recommendation:** revision recommended before the document is used as the baseline for further development, testing and the final demonstration.

## Findings index

| # | Title | Location | Type | Severity |
|---|---|---|---|---|
| 1 | The owner can decide a dispute about their own damage charge | Section 2; Section 4.3; Section 4.4.3; Section 4.5; Section 5.3; Section 5.4; D-11 and D-13; Section 9 item 4; Appendix A | Consistency | Severe |
| 2 | No complete state model for a rental, and the state diagram stops too early | Section 4.3; Section 4.4.2; Section 4.4.3; Section 4.4.4; Section 4.8; D-05; P-03 | Completeness | Moderate |
| 3 | Several stages have no exit if one party stops acting | Section 4.4.2; Section 4.4.3; Section 4.4.4; D-09 and D-11; Appendix A | Completeness | Moderate |
| 4 | Each payment record is set by a single party | Section 4.4.2; Section 4.6.2; Section 5.3; D-07; Appendix A | Consistency | Moderate |
| 5 | The deployment view only shows a local development server | Section 1.2; Section 2; Section 4.1; Section 4.5; Section 4.6.2; Section 5.5; P-12; Section 7; Section 9 items 1 and 10 | Completeness | Moderate |
| 6 | The data view cannot be checked against the database | Section 4.3; Section 4.8; D-02 and D-06 | Completeness | Moderate |
| 7 | Traceability is only by group and shows partial items as covered | Section 8; Section 4.8; Section 4.6.2; Section 5.5; Section 7 step 2; Section 9 | Traceability | Moderate |
| 8 | Rules for account deletion, suspension and data retention are missing | Section 3; Section 4.3; Section 4.5; Section 5.3; Section 5.4; Section 8; Appendix A | Completeness | Moderate |
| 9 | The SRS and code versions cited do not match the repository | Header table; Revision history; Section 1.3; Section 4.4.2; Section 4.8; Section 8 | Traceability | Moderate |
| 10 | Late fee and damage charge rules are incomplete | Section 4.4.3; Section 5.4; D-06 and D-11; Section 9 item 6; Appendix B | Ambiguity | Minor |
| 11 | It is unclear when the administrator role is given or removed | Section 4.5; Section 5.3; D-03; Appendix B | Ambiguity | Minor |
| 12 | The overdue check and the performance result do not consider SQLite's single writer | Section 3; Section 4.4.4; Section 4.5; Section 5.3; D-02 and D-09; Section 9 item 10 | Verifiability | Minor |
| 13 | Some diagrams do not show what their viewpoint promises | Section 1.4; Section 2.1; Section 4.1; Section 4.2; Section 4.4; Section 7 | Consistency | Minor |
| 14 | References to sources outside the listed documents | D-01, D-08 and D-12 in Section 6.1; Section 4.8; Header table | Traceability | Minor |

## Detailed findings

### Finding 1 of 14 — The owner can decide a dispute about their own damage charge (Severe)

**Location:** Section 2 (owner and borrower concerns); Section 4.3 (`rental_condition_photos`); Section 4.4.3; Section 4.5 (`CAMPUSSHARE_ADMIN_EMAILS`); Section 5.3 (pickup photos row); Section 5.4; D-11 and D-13; Section 9 item 4; Appendix A (`/damage-dispute/<id>/resolve`)

**Type:** Consistency

**Severity:** Severe

**Finding:** The dispute is the borrower's only protection against an unfair damage charge. Section 2 lists fair damage decisions as a concern for both owners and borrowers. But the owner who makes the charge can also resolve the dispute, because `/damage-dispute/<id>/resolve` is open to "Owner or Admin" (Appendix A, 4.4.3, D-11). The document does not say when the administrator should decide instead of the owner, or what happens if nobody decides. The administrator is also optional (`CAMPUSSHARE_ADMIN_EMAILS` is not required, 4.5), so without one only the owner can resolve disputes. When an administrator does decide, they cannot open the pickup photos (5.3, 9 item 4), even though 5.4 calls the pickup photo the reference. There is no return photo either: the table allows a `return` stage, but no route uploads one. Photos are also not in the backup (D-13). As a result, the borrower has neither an independent decision maker nor access to evidence.

**Recommendation:** State who decides a dispute in 4.4.3, 5.4, D-11 and Appendix A. For example, the owner may accept the dispute or lower the charge, but only the administrator may uphold it. Add a deadline and a default outcome, and say what happens when no administrator is set up. Give the administrator access to the photos of a disputed rental, and update the access rules in I-05. Until this is done, list the risk in 5.3.

### Finding 2 of 14 — No complete state model for a rental, and the state diagram stops too early (Moderate)

**Location:** Section 4.3 (value sets); Section 4.4.2; Section 4.4.3; Section 4.4.4; Section 4.8 (third rule); D-05; P-03

**Type:** Completeness

**Severity:** Moderate

**Finding:** Section 4.3 says the stage of a rental is "the combination of columns". These columns are `status`, `meetup_status`, the two inspection confirmations, `payment_status`, `deposit_status`, `late_fee_status`, `damage_status`, `damage_dispute_status` and the handover times. The only state model, however, is the five-state diagram in 4.4.4. The document does not say which combinations are valid or which route changes which column (D-05 says this is checked in SQL, and P-03 is not done). The diagram also disagrees with 4.4.3: it ends at Completed, but the late fee, damage report, dispute, settlement and refund all happen after Completed. Some transitions also have no matching value. When the owner rejects a request after payment, the fee is refunded, but `payment_status` in 4.3 only has Unpaid and Paid. It is also not said what happens to a deposit that is already Held. The check in 4.8 only confirms that the value names match, not that the rules agree.

**Recommendation:** Add one state model for the whole rental, either a state diagram with sub-states (meetup, inspection, payment, active, return, settlement) or a table of valid column combinations. For each transition, give the route, who can do it, and the condition. Extend 4.4.4 beyond Completed or add a final "closed" state. Add the missing values, such as a refunded rental fee, and say what happens to a Held deposit when a request is rejected.

### Finding 3 of 14 — Several stages have no exit if one party stops acting (Moderate)

**Location:** Section 4.4.2; Section 4.4.3; Section 4.4.4 ("Overdue marking"); D-09 and D-11; Appendix A (`/requests/<id>/reject`, `/settle-damage/<id>`, `/refund-deposit/<id>`)

**Type:** Completeness

**Severity:** Moderate

**Finding:** Each step is performed by one party, and the only automatic time rule is Approved to Overdue. The document does not say what happens in these cases:

- (a) The owner never answers a Pending request. It never expires, and the borrower cannot cancel it (only the owner can reject).
- (b) A meetup is proposed but never confirmed, or needs to be moved.
- (c) A rental is Approved but never handed over. The document says it "is never marked Overdue", so it remains Approved indefinitely.
- (d) An Overdue item is never returned or is lost. The only way out of Overdue is the owner marking it returned.
- (e) The owner never settles the charge or refunds the deposit. 4.4.3 says "Charge settled after 48 hours" and "Remaining deposit refunded" as if this happens on its own, but `/settle-damage/<id>` and `/refund-deposit/<id>` are owner actions. If these are manual, the borrower's deposit depends on the owner, which is the dead end D-11 wants to avoid. If they are automatic, the document does not show how (D-09 says there is no background process).

**Recommendation:** For each waiting stage, say who can cancel it, whether it expires, and who gets notified. Allow the borrower to cancel before payment. Say whether settlement and refund are automatic or manual, and if manual, add a deadline after which the administrator can act. Add an outcome for items that are never returned. Show these in the state model from Finding 2.

### Finding 4 of 14 — Each payment record is set by a single party (Moderate)

**Location:** Section 4.4.2; Section 4.6.2 (I-03); Section 5.3 ("Borrower marks own rental Paid" and Repudiation rows); D-07; Appendix A (`/qr-payment/...`, `/confirm-deposit/<id>`, `/pay-late-fee/<id>`, `/refund-deposit/<id>`)

**Type:** Consistency

**Severity:** Moderate

**Finding:** In the STRIDE table, the control for "Borrower marks own rental Paid" is "the signed QR confirmation by the borrower". But the borrower opens the payment page and also confirms the link (`/qr-payment/<id>` and `/qr-payment/confirm/<token>` are both borrower routes). So the control against the borrower is the borrower's own action. The signature shows the link was not changed. It does not show that the owner got paid. The other payment records also depend on one person, each in a different way:

- The deposit becomes Held when the owner says so. The document never says how the deposit is transferred between the two students.
- The late fee becomes Paid through a plain POST by the borrower, without a QR link.
- The refund is recorded by the owner alone.

None of these needs the other person to confirm. Payment is simulated (D-07), which is acceptable for the course. But the Repudiation row ("an owner denies a charge or a borrower a payment") depends on these records, and a record that one person can set alone cannot settle that kind of disagreement.

**Recommendation:** In 4.4.2 and D-07, explain what each record means in the simulation, meaning who pays whom and whether it happens inside or outside the app. Use the same rule for the rental fee, deposit, late fee and refund, for example "the payer declares, the receiver confirms". Change the Tampering row so the control and residual risk match what the QR link really proves.

### Finding 5 of 14 — The deployment view only shows a local development server (Moderate)

**Location:** Section 1.2; Section 2; Section 4.1; Section 4.5; Section 4.6.2 (I-02, I-03); Section 5.5 (SEC-12); P-12; Section 7; Section 9 items 1 and 10

**Type:** Completeness

**Severity:** Moderate

**Finding:** The only deployment described is `python app.py` on `127.0.0.1:5000`, using the built-in server that "is for local use only" (4.5). The setup with a proxy and a WSGI server is in Section 7 and is "not required for the course deliverable". So the document never shows how owners, borrowers and the administrator use the system from their own devices, although 1.2 says the runtime environment is in scope. This affects the designed flows. The QR payment is a link meant to be scanned with a phone (I-03), and the verification and reset links are sent by email. The document does not say which address these links use. If the server only listens on 127.0.0.1, a phone or another computer cannot open them. It is also unclear whether the demonstration runs all roles in one browser on one laptop. If it does, the session, CSRF and access-control behaviour is only shown in that setup, and the performance result is in-process only (9 item 10).

**Recommendation:** Add the deployment used for the demonstration: the host, how other devices connect, the base URL used in email and QR links, and whether HTTPS is used. Say which security controls apply in that setup. If the course version only runs on one machine, say so in 1.2 and 4.5, and explain how the QR and email links are exercised in the demonstration.

### Finding 6 of 14 — The data view cannot be checked against the database (Moderate)

**Location:** Section 4.3 (ER diagram, table list, value sets, `add_missing_columns`); Section 4.8 (second rule); D-02 and D-06

**Type:** Completeness

**Severity:** Moderate

**Finding:** The ER diagram shows 8 of the 10 tables. It leaves out `login_attempts` and `verification_email_attempts`. It also misses some relationships from the table list: the message receiver (only "sends" is drawn), the rated user in `ratings` (only "gives"), and who uploaded a photo in `rental_condition_photos`. No table shows its primary key, foreign keys, column types, null rules or constraints, apart from a few notes such as "unique email and student ID". `borrowing_requests` has about thirty columns described in one sentence. Some other points are also missing:

- The money fields (price, deposit, total, late fee, damage charge) have no type, number of decimals, currency or rounding rule, although D-06 saves a price and a total when a request is made.
- The value sets are marked "(code)", but it is not said whether the database enforces them (for example with CHECK constraints) or only the route code does.
- Schema changes rely on `add_missing_columns` with no version number, so the reader cannot tell which version of the schema is described.

**Recommendation:** Show all ten tables and all foreign keys in the ER diagram, and name each link when a table points to `users` twice. Add a column table, at least for `borrowing_requests` and `equipment`, with the key, type, null rule, default value and constraints. Say how money is stored and rounded, and where each value set is enforced.

### Finding 7 of 14 — Traceability is only by group and shows partial items as covered (Moderate)

**Location:** Section 8; Section 4.8 (last rule); Section 4.6.2 (SRS column); Section 5.5; Section 7 step 2; Section 9

**Type:** Traceability

**Severity:** Moderate

**Finding:** The table in Section 8 links whole ranges ("FR-PAY-01 to 15", "FR-MTG-01 to 07") to one component and two example tests. So the reader cannot see which design element or test covers a single requirement. 4.8 says every requirement group maps to a component and a test, but its check column only says "See section 8". Some IDs used elsewhere in the document are missing from the table: FR-EXT-03 and FR-EXT-06 (4.6.2, 9 item 7) and NFR-MNT-02 (7, 9 item 8). FR-EXT-07 is the only FR-EXT ID listed. The table also has no status column. FR-MTG-04 ("no test", 9 item 5), FR-MTG-05 (administrator cannot see photos, 9 item 4) and SEC-08, SEC-09 and SEC-12 ("Partial" in 5.5) are included in ranges that look fully covered.

**Recommendation:** Use one row per requirement, or per small group with the exceptions listed. Give the design element, the test name (or "manual") and a status (Met, Partial, Not met) that matches 5.5 and Section 9. Add the missing FR-EXT and NFR-MNT IDs. In 4.8, give the actual result of the check, such as how many IDs are mapped and how many are partial.

### Finding 8 of 14 — Rules for account deletion, suspension and data retention are missing (Moderate)

**Location:** Section 3 (`retention_cleanup.py`); Section 4.3 (`users.deleted_at`, `suspended`); Section 4.5 (Scheduling); Section 5.3 (Repudiation residual risk); Section 5.4 (last row); Section 8 (FR-DAT-01/02); Appendix A (`/account/delete`, `/admin/users/<id>/suspension`)

**Type:** Completeness

**Severity:** Moderate

**Finding:** The system stores personal data of real students (5.1), but the privacy rules are only mentioned, not described. 5.4 says account deletion "keeps only what the other party needs", but it does not say what that is. It does not say which data in `users`, messages, ratings, photos and rental records is deleted, made anonymous or kept. It also does not say what happens if the user has an open request, an active rental, a Held deposit, or listings with history (P-07 blocks deleting those listings). `retention_cleanup.py` applies "data retention rules", but the rules, time limits and tables are not listed. The script is run by hand, and the 90-day log retention is not automated (5.3). It is not said whether backups keep deleted users' data or for how long. Suspension has the same gap: it is not said what happens to the suspended user's listings, requests, active rentals and deposits, or to the other person in those rentals.

**Recommendation:** Add a table that gives, for each table and file folder, how long the data is kept, what happens to it when an account is deleted, and how backups handle it. Say when deletion is blocked (for example, while a rental or deposit is still open) and what suspension does to open rentals. Link each rule to FR-DAT-01/02 and to a test.

### Finding 9 of 14 — The SRS and code versions cited do not match the repository (Moderate)

**Location:** Header table (Baseline, Related documents); Revision history (v1.0); Section 1.3; Section 4.4.2 ("SRS section 4.2"); Section 4.8 (date, "SRS section 3.5"); Section 8

**Type:** Traceability

**Severity:** Moderate

**Finding:** The document links to "`SRS.md` v1.0". In the repository, `docs/requirements/SRS.md` is v0.3 (2026-10-27), and the newer SRS is `docs/requirements/SRS4.0.md`, v0.4.1 (2026-11-29). Neither is v1.0. So it is not clear which SRS the requirement IDs, "SRS section 4.2" and "SRS section 3.5" refer to, or whether the table in Section 8 is still correct. The code version is also unclear. The header says "snapshot `26F-main` dated 2026-11-17 (95 automated tests pass)", the revision history says v1.0 was written for "the current `main`", and the checks in 4.8 are dated 2026-11-24. No commit is given for v1.0, although v0.1 gave commit `2403816`. So numbers like "about 5,350 lines" and "54 routes" cannot be linked to a version. Finally, Section 1.3 defines the (code), (test) and (proposed) labels, but only a few statements use them. Most statements in Sections 4 and 5 have no label, so the reader cannot tell which ones were checked.

**Recommendation:** Name the SRS file and its real version, and make the section references and the IDs in Section 8 match it. Give the code version as a commit or tag, and use the same one in the header and in 4.8. Either add the labels to every factual statement in Sections 4 and 5, or remove them from 1.3.

### Finding 10 of 14 — Late fee and damage charge rules are incomplete (Minor)

**Location:** Section 4.4.3; Section 5.4 ("What if it is late?"); D-06 and D-11; Section 9 item 6; Appendix B (Late fee, Deposit)

**Type:** Ambiguity

**Severity:** Minor

**Finding:** The late fee is "the saved rate times the late days" (Appendix B, 4.4.3). D-06 allows hourly rentals, where the saved rate is per hour, so it is not clear how an hourly rental is charged when late. It is also not said how a partial late day is counted, or which time zone is used to compare dates. The damage charge must be "within the deposit", but there is no rule for damage worth more than the deposit. It is also not said whether an unpaid late fee can be taken from the deposit or stops the refund. As written, `late_fee_status` can remain Unpaid with no consequence.

**Recommendation:** Give the late fee formula for daily and hourly rentals, with the rounding rule and the time zone. Say how an unpaid late fee and damage above the deposit are handled (taken from the deposit, handled in a dispute, or out of scope), and add examples to the tests.

### Finding 11 of 14 — It is unclear when the administrator role is given or removed (Minor)

**Location:** Section 4.5 (`CAMPUSSHARE_ADMIN_EMAILS`); Section 5.3 ("Becoming administrator"); D-03; Appendix B (Administrator)

**Type:** Ambiguity

**Severity:** Minor

**Finding:** The `admin` role is "set only from the configured email list, never at registration" (5.3), and it is stored in `users.role` (4.3). The document does not say when the role is written: at start-up, at login, or on each request. It does not say what happens when an email is removed from the list, whether the stored role is removed, or when. It also does not say whether an administrator can suspend another administrator or themselves. Since the setting is optional, the document should also say what the system does when no administrator is set up (see Finding 1).

**Recommendation:** Say when the role is given and removed, which source is the reference (the email list or the database column), and what happens when the list is empty. Add these cases to 5.3 and to the tests.

### Finding 12 of 14 — The overdue check and the performance result do not consider SQLite's single writer (Minor)

**Location:** Section 3 (`BEGIN IMMEDIATE`); Section 4.4.4 ("Overdue marking"); Section 4.5 (Scheduling); Section 5.3 (Denial of service); D-02 and D-09; Section 9 item 10

**Type:** Verifiability

**Severity:** Minor

**Finding:** `mark_overdue_rentals` runs before every request, so even a normal page view first runs an update on the database. SQLite allows only one writer at a time (D-02). The multi-step routes lock the database with `BEGIN IMMEDIATE`, and the reminder and backup scripts use the same file. The document does not say whether the check also runs for static files, what busy timeout is set, or what the user sees if the database is locked. It also does not say whether the benchmark (p95 of 1.07 s with 50 workers) included this check. The NFR-PERF-01 target is not given next to the result, so the reader cannot tell if it passes.

**Recommendation:** Say which requests run the overdue check and whether it only writes when something needs to change. Give the busy timeout and what happens when the database is locked. Put the NFR-PERF-01 target next to the measured result, and describe the test conditions.

### Finding 13 of 14 — Some diagrams do not show what their viewpoint promises (Minor)

**Location:** Section 1.4 (last sentence); Section 2.1 (Context and Logical viewpoints); Section 4.1; Section 4.2; Section 4.4; Section 7 (diagram)

**Type:** Consistency

**Severity:** Minor

**Finding:** The Context viewpoint is about "what is inside the system", but the diagram in 4.1 has no system boundary. It draws the database, the photo folder and the scheduled scripts outside the application, as if they were external, although 1.2 puts them in scope and 4.1 says the mail service is "the only external system". The Logical viewpoint is about "who depends on whom", but the diagram in 4.2 shows nine components with no links between them. These links are only in the "Uses" column of 4.6.1 (for example, the rental workflow uses notifications). Section 1.4 says each view "uses one notation", but 4.4 uses sequence, flowchart and state diagrams. In the Section 7 diagram, `APP` is used both as a node (`APP[create_app factory]`) and as a subgraph name, so Mermaid treats them as the same element and the diagram does not show what was intended.

**Recommendation:** Draw the system boundary in 4.1, with the database, photo folder and scripts inside it. Add the links between components to the 4.2 diagram. Change 1.4 to say that each view lists its notations. Give the factory node in Section 7 its own name.

### Finding 14 of 14 — References to sources outside the listed documents (Minor)

**Location:** D-01, D-08 and D-12 in Section 6.1; Section 4.8 (known inconsistency); Header table (Related documents)

**Type:** Traceability

**Severity:** Minor

**Finding:** Some design decisions use IDs that are not explained in this document or in the related documents: G-28 (D-01), G-30 (D-12), and "peer-review findings F-01, F-11" (D-08). Section 4.8 also refers to the HTTPS switch "described in `CAMPUSSHARE_PROGRESS.md`". That file is not listed as a related document, so the description of a security feature depends on a progress file.

**Recommendation:** Link the source of the G- and F- IDs, for example the gap list or the review issue they come from, or replace them with a short description. Describe the HTTPS switch in Section 4.5 itself, or add the progress file to the related documents.

## Response tracking

To be completed when Team F has replied in the review issue. Team A verifies the revised document before marking a finding as resolved.

| # | Team F disposition | Revision / commit | Team A verification |
|---|---|---|---|
| 1 | Pending | | |
| 2 | Pending | | |
| 3 | Pending | | |
| 4 | Pending | | |
| 5 | Pending | | |
| 6 | Pending | | |
| 7 | Pending | | |
| 8 | Pending | | |
| 9 | Pending | | |
| 10 | Pending | | |
| 11 | Pending | | |
| 12 | Pending | | |
| 13 | Pending | | |
| 14 | Pending | | |
