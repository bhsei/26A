# AdoptAJob Project Plan (as executed)

This plan records the schedule the team followed from W3 to W15. It is
reconstructed from the commit history on `dev`: each bar covers the calendar
weeks (Monday to Sunday) in which that work was committed. Ownership follows
[`BACKLOG.md`](BACKLOG.md); decisions and verification evidence are in
[`CHANGELOG.md`](CHANGELOG.md).

Course weeks map to calendar weeks as follows. W5 was spent on planning and prototyping (project plan and Gantt, architecture and database diagrams, first UI prototype, matching research), which was presented in class but not committed.

| Course week | Calendar week |
|---|---|
| W3 | 2026-10-05 |
| W4 | 2026-10-12 |
| W5 | 2026-10-19 (planning and prototyping) |
| W6 | 2026-10-26 |
| W7 | 2026-11-02 |
| W8 | 2026-11-09 |
| W9 | 2026-11-16 |
| W10-W11 | 2026-11-23 |
| W12 | 2026-11-30 |
| W13 | 2026-12-07 |
| W14 | 2026-12-14 |
| W15 | 2026-12-21 |

## Gantt versions

| Version | Date | What it shows |
|---|---|---|
| [v1](gantt/gantt-v1-2026-10-14.png) | 2026-10-14 | First plan, made for Assignment 1 |
| [v2](gantt/gantt-v2-2026-10-21.png) | 2026-10-21 | Same plan with dependencies and progress; tasks 1-4 done, 5-6 in progress |
| [v3 (final)](gantt/gantt-v3-final.png) | 2026-12-30 | Final pitch: all tasks and milestones done, with the original dates as dashed outlines |

![Final Gantt chart](gantt/gantt-v3-final.png)

## Detailed schedule from the commit history

![AdoptAJob schedule as executed](gantt.png)

The same chart in Mermaid source, rendered by GitHub:

```mermaid
gantt
    title AdoptAJob schedule as executed (W3-W15)
    dateFormat YYYY-MM-DD
    axisFormat %d %b
    tickInterval 1week
    weekday monday

    section Planning and process
    Repository, contribution rules, initialization plan :done, p1, 2026-10-12, 7d
    Backlog and changelog tracking                      :done, p2, 2026-10-12, 2026-12-21
    Peer review round 1 (Team B and Team C SRS)         :done, p3, 2026-10-26, 14d
    Peer review round 2 (Team E DSD and Team F SAD)     :done, p4, 2026-11-30, 7d

    section Requirements (SRS)
    SRS v0.1-v0.4                                       :done, r1, 2026-10-05, 14d
    SRS v0.5-v0.8 after review                          :done, r2, 2026-10-26, 14d
    SRS v1.0 graph rebuild                              :done, r3, 2026-11-16, 7d
    SRS v1.1-v1.2 after SAD review                      :done, r4, 2026-11-30, 14d

    section Architecture and API
    Architecture baseline and OpenAPI skeleton          :done, a1, 2026-10-12, 7d
    OpenAPI validation and security metadata            :done, a2, 2026-11-02, 7d
    SAD v1.0-v1.6 and API contract v1.x                 :done, a3, 2026-11-16, 14d
    SAD v2.0 and V2 API documentation                   :done, a4, 2026-12-14, 7d

    section Database (PostgreSQL and Neo4j)
    Schema, migration, Compose, mock data               :done, d1, 2026-10-12, 7d
    MVP schema and seed generator                       :done, d2, 2026-11-09, 7d
    Match-per-recruiter alignment                       :done, d3, 2026-11-23, 7d
    Review fixes, Neo4j sync, scheduled graph sync      :done, d4, 2026-11-30, 14d
    Design v1.0, retention, concurrency, verification   :done, d5, 2026-12-21, 7d

    section Backend
    Fastify scaffold                                    :done, b1, 2026-10-12, 7d
    Dependency and security updates                     :done, b2, 2026-10-26, 14d
    V0 routes (auth, feed, swipe, matches)              :done, b3, 2026-11-16, 7d
    V2 workflows and backend CI                         :done, b4, 2026-12-14, 7d

    section Matching service
    Hard and soft rules, algorithm update               :done, m1, 2026-11-09, 14d
    NLP ranking with FastAPI                            :done, m2, 2026-11-23, 7d
    Audit fixes and internal API docs                   :done, m3, 2026-11-30, 14d
    Neo4j collaborative filtering and cache             :done, m4, 2026-12-14, 7d

    section Mobile (Android)
    Native Kotlin app v0                                :done, mo1, 2026-11-16, 7d
    V2 integration                                      :active, mo2, 2026-12-14, 14d

    section Milestones
    SRS v1.0                                            :milestone, 2026-11-18, 0d
    V0 backend and Android app                          :milestone, 2026-11-22, 0d
    V2 backend and SAD v2.0                             :milestone, 2026-12-16, 0d
    Database design v1.0 and verification               :milestone, 2026-12-22, 0d
```

## Remaining work

- Android V2 integration and an end-to-end run of
  `tests/manual/MANUAL_V2_TEST.md`.
- CI jobs for the matching service and the Android app.
- Backend coverage from 42.93% to the 60% target in the SRS.
