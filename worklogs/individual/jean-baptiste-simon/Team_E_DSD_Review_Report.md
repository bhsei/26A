# Peer Review: Team E — DēGlitch — Design Specification Document v1.0

**Reviewing team:** Team A (AdoptAJob)  
**Reviewed team:** Team E (DēGlitch)  
**Document:** Design Specification Document (DG-DSD)  
**Version reviewed:** v1.0 (25 November 2026), repository `bhsei/26E`  
**Review date:** 2026-11-30  
**Prepared by:** Team A  
**Review issue:** _to be added: link to the "Team A review of Team E - Design Specification Document v1.0 - Issue List" issue in bhsei/26E_

## Review scope

This is a document-only review of the Design Specification Document v1.0, based on the Markdown source and the PDF edition (figures). It covers clarity, consistency, completeness, verifiability and traceability of the architecture, data-flow, runtime, data, interface and UX content. SRS v1.5, DG-ARCH v1.5, the HTML prototype, the source code and the implementation were not assessed; requirement, use-case and test IDs are taken as stated in the document.

## Review summary

**Strengths.** The document keeps the tunnel lifecycle state separate from the operation status and makes the adapter the single authority for connection state. The secret boundary (D1 / D2) and the separation of the control plane from the VPN data plane are stated consistently and backed by a threat table. Contracts are technology-neutral and share a common result envelope. Open SRS decisions are not closed silently and each one has a safe default. The 48 legacy screen concepts are explicitly allocated to Core, conditional and deferred scope.

**Main concerns.** The "authorized profile mapping" that gates connecting, selecting and ranking is never defined. The sources of the per-candidate measurements used for ranking and the comparison rule of DD-01 are not specified well enough to implement or test. Profile import limits and the remove/replace lifecycle are open. Two of the three Lite Mode controls act on a scheduler that the design does not contain. The Part II screen contracts do not meet the document's own handoff checklist, the Recommendation view is not reachable in the information architecture, and no screen layouts are given.

| Severity | Findings |
|---|---:|
| Severe | 1 |
| Moderate | 9 |
| Minor | 4 |
| **Total** | **14** |

**Overall recommendation:** revision recommended before the document is used as the handoff baseline for implementation and testing.

## Findings index

| # | Title | Location | Type | Severity |
|---|---|---|---|---|
| 1 | "Authorized profile mapping" is never defined | 4.2; 4.5; 5.3.2; 8.2/8.2.1; 9.2; 13.3; 14.2.3-14.2.4; 23.2 | Ambiguity | Severe |
| 2 | Source of the per-candidate measurements used for ranking | 4.2; 5.2; 5.3; 5.4; 6.2; 8.4; 9.2 | Completeness | Moderate |
| 3 | DD-01 comparison rule cannot be validated and ignores the declared preference | 5.3; 5.3.1; 5.3.2; 4.5; DD-01; 8.5.1; UX-05 | Verifiability | Moderate |
| 4 | Profile import rules and limits are not specified | 5.2; 5.5; 6.3; 4.5; 7.3; 10.4; UX-02 | Verifiability | Moderate |
| 5 | Profile removal, replacement and orphan cleanup are not designed | 6.3; 8.6; 7.3; UX-02; UX-08 | Completeness | Moderate |
| 6 | Lite Mode relies on a scheduler that the design does not contain | 4.2; 4.5; 6.5; UX-07; DD-04 | Completeness | Moderate |
| 7 | Unexpected tunnel loss while the app is not in the foreground | 6.6; 7.2; 10.3; 13.7; 16; UX-09; 17.4 | Completeness | Moderate |
| 8 | The Recommendation view is not reachable in the information architecture | 12.2; 13.4; UX-05; UX-03; 16 | Consistency | Moderate |
| 9 | Screen contracts do not meet the document's own handoff checklist | 14.1; 14.2; 19.3; 22 | Consistency | Moderate |
| 10 | No screen layouts are provided for the Core screens | Part II; 15.3; DD-06; 16.1; App. C | Completeness | Moderate |
| 11 | User journeys omit profile import and local history | 13.1-13.7; UX-02; UX-08 | Completeness | Minor |
| 12 | Local history is both committed and gated by an undefined policy | 23.2; 8.6; DD-03; UX-08; 21 (D-05) | Consistency | Minor |
| 13 | Several profile identifiers are used without defining how they relate | 4.2; 4.5; 5.5; 8.2.1; 9.1; 9.1.1; App. A | Ambiguity | Minor |
| 14 | Typeface choice does not fit the target platforms and locales | 15.2; 15.3; 18.2 | Completeness | Minor |

## Detailed findings

### Finding 1 of 14 — "Authorized profile mapping" is never defined (Severe)

**Location:** Section 4.2 (C-PROFILE, C-ENDPOINT); Section 4.5 (EndpointCatalogueResult); Section 5.3.2 step 1; Sections 8.2 and 8.2.1 (CONNECTION_PROFILE, ENDPOINT, CONNECTION_SESSION); Section 9.2; Section 13.3 step 6; Sections 14.2.3-14.2.4; Section 23.2 (Endpoint selection)  
**Type:** Ambiguity  
**Severity:** Severe  
**Finding:** The profile mapping is the gate for the core workflow: an endpoint without it "is not connectable" (4.5), is excluded from the recommendation (5.3.2), cannot be selected (13.3, 23.2) and is reported as "mapping_missing" (9.2). The document never says what it is. It does not say who creates the mapping (the catalogue source, the user at import time, or the content of the profile file), what it links (one endpoint to one profile, or many), where it is stored (CONNECTION_PROFILE has no endpoint reference and ENDPOINT only has a "mapping" attribute, so the relationship is absent from 8.2.1), how it is validated, or what happens to it when a profile is replaced or an endpoint disappears from the catalogue. C-PROFILE takes an "endpoint mapping" as input without naming its source. Section 8.2.1 also uses "catalogue mapping" in CONNECTION_SESSION (endpoint_id is nullable "if there is no reliable catalogue mapping"), which seems to be a different meaning. UC-01, UC-03 and UC-04 all depend on this rule, so developers can build incompatible models and testers cannot create a fixture for "valid mapping" or reproduce "mapping_missing".  
**Recommendation:** Define the term in Appendix A and add the relationship to the data model (a mapping record or a reference between endpoint_id and profile_id, with cardinality, owner component, storage in D1 and lifecycle when a profile or endpoint is removed). State the user-visible behaviour for each case (mapped, mapping_missing, unauthorized) and how the user can fix a missing mapping. Align Sections 8.2.1, 9.2 and 14.2.3 with that definition and use a single meaning of "mapping".

### Finding 2 of 14 — Source of the per-candidate measurements used for ranking (Moderate)

**Location:** Section 4.2 (C-CONTEXT, C-ENDPOINT, C-DIAG); Section 5.2 (P3, P5); Section 5.3 (Context and Decision); Section 5.4; Section 6.2; Section 8.4 (source); Section 9.2  
**Type:** Completeness  
**Severity:** Moderate  
**Finding:** The recommendation ranks candidate endpoints by "lower current, supported latency", packet loss and jitter (5.3). However, C-CONTEXT reads only OS indicators about the current network (4.2), diagnostics start only when the user requests them (5.4, 6.4), and a catalogue record "does not prove" health or reachability (5.2, 9.2). The document does not say who measures latency, loss and jitter for each candidate, and from where. Possible sources are probes from the device to every candidate (new network activity toward endpoints other than the connected one, with questions of consent, rate, battery and data), telemetry published by the catalogue ("authorized endpoint telemetry" in 8.4, which says nothing about this device's path), or measurements of the active endpoint only. Sequence 6.2 shows "collection" without saying which. This matters because the rule of 5.3.2 step 4 (do not compare values from different methods or observation windows) cannot be checked, and the privacy statements about extra traffic depend on the answer.  
**Recommendation:** In 5.2, 5.3 and 6.2, state which component obtains the measurements of each candidate, from which source, and what triggers it (opening the view or an explicit user action), with limits on probe count and rate and on any data leaving the device. If only catalogue telemetry is used, say so and label it as not specific to this device in the reason codes. List the conditions that lead to insufficient_data when a candidate has no comparable measurement.

### Finding 3 of 14 — DD-01 comparison rule cannot be validated and ignores the declared preference (Moderate)

**Location:** Section 5.3 (Decision); Section 5.3.1 (User preference); Section 5.3.2 steps 3-5; Section 4.5 (RecommendationResult); DD-01 in Section 21; Section 8.5.1; UX-05  
**Type:** Verifiability  
**Severity:** Moderate  
**Finding:** DD-01 ranks strictly in order: latency, then packet loss, then jitter, then load, then endpoint ID. With continuous measurements, two endpoints will almost never tie on the first metric, so the lower-priority metrics, the matching reason codes (for example LOWER_OBSERVED_PACKET_LOSS) and the ID tie-break are practically never used, and a 0.1 ms latency difference outweighs a large loss difference. No equivalence tolerance, number of samples or observation window is defined, so the order can change between two refreshes without any real change in the network, which UX-05 lets the user trigger. In addition, the input of RecommendationResult (4.5) and Section 5.3.1 include a "declared user priority or neutral default", but the comparator has no step where that preference changes the order. No worked example or expected output exists to derive test cases for TC-12..15.  
**Recommendation:** Define per-metric tolerance (differences below a stated value count as equal) and a minimum sample count or window; justify the metric order or state how a declared preference changes it; and add three or four worked examples (input snapshot, expected ranking, expected reason codes), including a tie and an insufficient_data case, to serve as test fixtures.

### Finding 4 of 14 — Profile import rules and limits are not specified (Moderate)

**Location:** Section 5.2 (P2); Section 5.5 steps 1-2; Section 6.3 step 2; Section 4.5 (ProfileValidationResult); Section 7.3; Section 10.4 (malformed profile); UX-02  
**Type:** Verifiability  
**Severity:** Moderate  
**Finding:** Import is described as checking "approved format rules", "required fields", structure and size, but the document names no supported profile format, no required fields, no maximum size or encoding rule, and no list of reasons for invalid versus unsupported. Section 10.4 defers "fuzzing/size limits" to "implementation gates" without an owner or a value. Without them a tester cannot prepare the valid, invalid and malicious files needed for TC-06..08. The error catalogue (7.3) also has no entry for a failed import: E-CONN-02 concerns Connect and E-STORE-01 concerns storage failure, so a malformed file has no defined user-facing message.  
**Recommendation:** Specify the supported format(s) or, if D-01 prevents it, a neutral format for the course build, with required and optional fields, size and parsing limits and the reason-code list. Add an E-code for failed import and link the fixtures to TC-06..08.

### Finding 5 of 14 — Profile removal, replacement and orphan cleanup are not designed (Moderate)

**Location:** Section 6.3 (step 6); Section 8.6; Section 7.3; UX-02 (States and Rules); UX-08  
**Type:** Completeness  
**Severity:** Moderate  
**Finding:** Four cases are left open. (a) UX-02 says that when a profile is active "the safe disconnect/replace sequence" is used, but no section defines it: Section 6.1 covers connecting and Section 6.3 covers a first import only, so the order of operations and the failure branches (disconnect fails, new profile invalid) are missing. (b) For removal and replacement, the document does not say when the secret is deleted from D2, what happens to the handle and to the D1 metadata, or what happens if the deletion in D2 fails. (c) If cleanup fails after an import (6.3 step 6), the result is only "logged as a safe internal status requiring recovery"; there is no recovery rule and no user-visible message, so an orphaned secret can stay in the platform vault unseen. (d) The fate of endpoint selections and mappings that refer to a removed profile is not stated.  
**Recommendation:** Add a sequence or table for removal and replacement (including an active profile) with the deletion order across D2 and D1 and the failure branches. Define a startup reconciliation rule for orphans (a D2 handle with no D1 record and the reverse), the user message for each outcome, and the matching E-codes.

### Finding 6 of 14 — Lite Mode relies on a scheduler that the design does not contain (Moderate)

**Location:** Section 4.2 (C-LITE); Section 4.5 (LiteModePolicy); Section 6.5 steps 3, 4 and 6; UX-07; DD-04  
**Type:** Completeness  
**Severity:** Moderate  
**Finding:** REQ-LITE-001 and REQ-LITE-002 are designed as "pause scheduled catalogue refresh" and "defer non-essential background synchronization", and deferred work resumes under "the approved scheduler policy" (6.5 step 6, UX-07). But the design has no scheduler, no job registry and no list of background jobs: they are not a component in 4.2, not a data flow in Chapter 5, not an entity in Chapter 8, and the resume policy has no value (6.5 step 6 asks for a "bounded scheduling policy" without bounding it). Section 6.5, UX-07 and DD-04 only say "if a job exists". Since the Core Release 1 safe default is a locally configured catalogue (D-04), it is possible that no such job exists, in which case two of the three controls would show "not applicable" and only animation reduction can be verified. The document does not state that outcome or say how TC-78..80 are then passed.  
**Recommendation:** Either define the scheduler and job registry (component, the Core jobs, which are essential or non-essential, and a numeric resume bound), or state explicitly that Core Release 1 has no such jobs, what each child control displays in that case and how the three REQ-LITE tests are satisfied.

### Finding 7 of 14 — Unexpected tunnel loss while the app is not in the foreground (Moderate)

**Location:** Section 6.6; Section 7.2 (resume and "no automatic reconnect" bullets); Section 10.3; Section 13.7; Section 16 (screens 37, 45, 46); UX-09; Section 17.4  
**Type:** Completeness  
**Severity:** Moderate  
**Finding:** The design excludes the kill switch, automatic reconnection and push notifications, and the state is refreshed when the app is open or resumed. Re-querying the adapter on resume (7.2) is a good rule, but the document does not cover the period in which the app is in the background or closed: whether adapter events are received then, whether anything tells the user that the tunnel dropped, or whether the design relies on an indicator provided by the operating system. It also does not say, in onboarding (UX-09) or in Security & Privacy (screen 37, UX-10), that without a kill switch device traffic may leave the tunnel after an unexpected loss and the user may not notice. For a VPN utility this is the main false-assurance scenario, and it is not listed in the risks of Chapter 22.  
**Recommendation:** Add the background and closed-app case to 6.6 and 7.2 (adapter behaviour, what the app shows between launch and the completed re-query), add a content rule requiring a plain statement of this residual risk in onboarding and in the Security & Privacy screen, and add the risk to Chapter 22. If a local alert is not feasible, record it explicitly as deferred.

### Finding 8 of 14 — The Recommendation view is not reachable in the information architecture (Moderate)

**Location:** Section 12.2 (navigation table and information_architecture.png); Section 13.4 step 1; UX-05; UX-03 (Entry); Section 16 (screen 10)  
**Type:** Consistency  
**Severity:** Moderate  
**Finding:** The recommendation (UC-04, UX-05, screen 10) is a Core capability, but it is missing from the primary navigation (Home, Servers, Diagnostics, Profiles, More) and from the information architecture figure, which shows only Servers/Endpoint list + details, Diagnostics/Results, Local Profiles and, under More, Lite Mode, Local History and Language/Accessibility/Privacy. UX-05 gives no entry point, and Section 13.4 starts with "User opens recommendation view" without saying from where. The only link is in UX-03 ("Entry: Servers navigation or a recommendation detail link"), which is circular. A user, a developer and a tester therefore cannot tell how the view is reached.  
**Recommendation:** Place the Recommendation view in the information architecture (for example an entry card on Home and/or a section of Servers), state its entry and exit in UX-05 and in 13.4, and update the figure and the table of 12.2 so that every Core screen contract has at least one reachable entry.

### Finding 9 of 14 — Screen contracts do not meet the document's own handoff checklist (Moderate)

**Location:** Section 14.1; Sections 14.2.1-14.2.11; Section 19.3; Section 22 (risk "Accessibility is added late")  
**Type:** Consistency  
**Severity:** Moderate  
**Finding:** Section 14.1 requires every screen to define its entry point and navigation destination, its accessibility names, focus order, text scaling and reduced-motion behaviour, and its testable expected outcomes; Section 19.3 says a screen is ready for handoff only when these are defined, and Section 22 says accessibility is included "in each screen contract". The contracts do not do this. An Entry is given for UX-01 to UX-03 only (none for UX-04 to UX-11). Accessibility behaviour appears only in UX-07 (motion) and UX-10; no contract gives control names, focus order or text-scaling behaviour. No contract states expected outcomes (each has only a Trace line with test IDs), and only UX-01 gives example messages for its states. The Trace of UX-06 also repeats "TC-17" inside "TC-16..18, TC-17". By the document's own definition, the screens are not ready for handoff.  
**Recommendation:** Add to each contract the fields required by 14.1 (entry and exit, accessibility names and focus order, text scaling, expected outcome per state), or reduce 14.1 and 19.3 to what the contracts actually provide. Remove the duplicated test reference.

### Finding 10 of 14 — No screen layouts are provided for the Core screens (Moderate)

**Location:** Part II (Sections 12-16); Section 15.3; DD-06; Section 16.1; Appendix C (references 3 and 4)  
**Type:** Completeness  
**Severity:** Moderate  
**Finding:** The document contains 12 figures, all of them system diagrams (context, architecture, two data-flow views, five sequences, the state model, the information architecture and the engagement loop). None shows the layout of a screen. The ten Core screen contracts are text only, and the visual references (the 48-concept PDF and the HTML prototype) are external, described as illustrative, with simulated data and placeholder values (16.1), and "not a final Flutter widget" (12.2). Where the source, time and freshness labels, the pending-operation indicator and the Unknown state appear on Home, or how a partial diagnostic result is laid out, is therefore not specified in a form a developer can inspect, and DD-06 postpones the breakpoints. A UI design handoff needs at least the key states of the main screens to be shown.  
**Recommendation:** Add annotated low-fidelity wireframes with component names for the Core screens in their key states (at least Home in each lifecycle state with a pending operation, Recommendation ranked and insufficient_data, Diagnostics with partial results) and reference them from the matching UX contracts.

### Finding 11 of 14 — User journeys omit profile import and local history (Minor)

**Location:** Sections 13.1-13.7; UX-02; UX-08  
**Type:** Completeness  
**Severity:** Minor  
**Finding:** The journeys cover first run, connect, endpoint choice, recommendation, diagnostics, Lite Mode and interruption. There is none for importing, replacing or removing a profile (UC-02) or for local history (UC-07), although both are Core and Connect (13.2) requires a valid profile. The first-run journey (13.1) ends without saying how a new user gets a connectable state: 13.2 step 3 only says to "route to the appropriate task", and the document does not say where profile files come from in the course demonstration.  
**Recommendation:** Add journeys for profile import, replacement and removal and for history (enable, view, clear), and extend 13.1 with the step in which a first-time user obtains a profile and a valid mapping.

### Finding 12 of 14 — Local history is both committed and gated by an undefined policy (Minor)

**Location:** Section 23.2 (Local connection history); Section 8.6 (third and fourth bullets); DD-03; UX-08; Section 21 (D-05)  
**Type:** Consistency  
**Severity:** Minor  
**Finding:** Section 23.2 makes optional local history part of the course implementation and demonstration baseline. But Section 8.6, DD-03 and UX-08 make it depend on an "approved interim retention policy" that the document never states, and say that history stays disabled if the policy is not approved. D-05 remains open with only "optional local history only" as safe default. As written, the document does not say whether UC-07 is demonstrated enabled, and UX-08 refers to a policy that does not exist.  
**Recommendation:** State the interim policy for the course build (for example local only, off by default, manual clear, a maximum number of entries) as a design decision, or reword 23.2 so that history is demonstrated only if such a policy is approved.

### Finding 13 of 14 — Several profile identifiers are used without defining how they relate (Minor)

**Location:** Section 4.2 (C-CONN, C-PROFILE); Section 4.5 (ConnectionCommand); Section 5.5 steps 5-6; Section 8.2.1; Sections 9.1 and 9.1.1; Appendix A  
**Type:** Ambiguity  
**Severity:** Minor  
**Finding:** The document uses profile_id (D1 key, 8.2.1), a "protected reference" scoped to D2 (8.2.1), profile_handle / profileHandle (4.5, 9.1.1), a "non-secret profile identifier" (5.5 step 5) and a "non-secret profile reference" (5.5 step 6, 9.1, C-CONN inputs). Appendix A defines only the opaque handle and the local profile. It is not stated whether these are one, two or three identifiers, who may read each, or whether the handle survives an app restart, which matters for the process restoration case of 7.2. Section 9.1.1 also says the handle's "scope/lifetime is controlled by the platform adapter", while ConnectionCommand passes it from C-CONN.  
**Recommendation:** Define each identifier in Appendix A with its owner, persistence and readers, say whether profile_id and the handle are the same value or a 1:1 mapping, and use the same term in 4.2, 4.5, 5.5, 8.2.1 and 9.1.1.

### Finding 14 of 14 — Typeface choice does not fit the target platforms and locales (Minor)

**Location:** Section 15.2 (Font family); Section 15.3; Section 18.2  
**Type:** Completeness  
**Severity:** Minor  
**Finding:** The token table sets "Segoe UI / Tahoma / Arial fallback". Segoe UI and Tahoma are Windows families, and none of the three is a standard Android system font, while the intended platform families include Android and iOS and the locale list includes English, Chinese, Spanish, French, Russian and Krio (18.2). There is no typeface policy for Chinese and Cyrillic glyph coverage, no fallback order per platform, and no allowance for text expansion in translated strings in constrained layouts. "Platform rendering must be verified" is the only note.  
**Recommendation:** State the typeface policy per platform (system font or bundled font, with coverage of each approved locale) and add a layout rule for string expansion and text scaling (for example, the connection state label is never truncated at 200% text size).

## Response tracking

To be completed when Team E has replied in the review issue. Team A verifies the revised document before marking a finding as resolved.

| # | Team E disposition | Revision / commit | Team A verification |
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
