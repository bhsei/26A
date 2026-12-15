// Tests for the synthetic seed generator (REQ-INST-002, TC-INST-002).
//
// They run on the generated rows in memory, so they never touch a database.
// They also mirror the database constraints, so a broken generator fails here
// instead of half-way through `npm run db:seed`.

import { describe, expect, it } from "vitest";
import { DEMO_CANDIDATE_EMAIL } from "../prisma/seed/data.js";
import { DEFAULT_OPTIONS, generateSeed, type SeedData } from "../prisma/seed/generate.js";

const now = new Date("2026-11-10T12:00:00Z");
const defaults = generateSeed({ ...DEFAULT_OPTIONS, now });
// Load-test size (REQ-PERF-001): 1,000 cards and 50 candidates.
const large = generateSeed({ ...DEFAULT_OPTIONS, cards: 1000, candidates: 50, now });

const published = (data: SeedData) => data.cards.filter((card) => card.status === "PUBLISHED");
const publishedJobs = (data: SeedData) => published(data).filter((card) => card.kind === "JOB");
const candidates = (data: SeedData) => data.users.filter((user) => user.role === "CANDIDATE");

// Same rule as the candidate feed (REQ-FUNC-011): published and not swiped.
const feed = (data: SeedData, candidateId: string) => {
  const swiped = new Set(data.swipes.filter((s) => s.candidateId === candidateId).map((s) => s.cardId));
  return published(data).filter((card) => !swiped.has(card.id!));
};

describe("seed sizes (REQ-INST-002)", () => {
  it("creates at least 10 companies in at least 3 sectors, 50 Job Cards and 10 candidates by default", () => {
    expect(defaults.companies.length).toBeGreaterThanOrEqual(10);
    expect(new Set(defaults.companies.map((c) => c.sector)).size).toBeGreaterThanOrEqual(3);
    expect(publishedJobs(defaults)).toHaveLength(50);
    // Plus one published Company Card per company.
    expect(published(defaults)).toHaveLength(50 + defaults.companies.length);
    expect(candidates(defaults)).toHaveLength(10);
  });

  it("creates 1,000 published Job Cards with --cards 1000 (REQ-PERF-001)", () => {
    expect(publishedJobs(large)).toHaveLength(1000);
    expect(published(large).length).toBeGreaterThanOrEqual(1000);
  });

  it("also creates draft, unpublished and deleted cards", () => {
    const statuses = new Set(defaults.cards.map((card) => card.status));
    expect(statuses).toEqual(new Set(["PUBLISHED", "DRAFT", "UNPUBLISHED", "DELETED"]));
  });
});

describe("demo data", () => {
  it("gives the demo candidate a non-empty feed (TC-INST-002)", () => {
    const demo = defaults.users.find((user) => user.email === DEMO_CANDIDATE_EMAIL)!;
    expect(demo.id).toBe(defaults.demo.candidateId);
    expect(feed(defaults, demo.id!).length).toBeGreaterThan(0);
    expect(defaults.swipes.some((s) => s.candidateId === demo.id)).toBe(true);
  });

  it("includes a cold-start candidate with no background, tags or swipes (REQ-ML-002)", () => {
    const id = defaults.demo.coldStartCandidateId;
    const profile = defaults.candidateProfiles.find((p) => p.userId === id)!;
    expect(profile.educationLevel ?? null).toBeNull();
    expect(profile.yearsExperience ?? null).toBeNull();
    expect(defaults.candidateTags.filter((t) => t.candidateId === id)).toHaveLength(0);
    expect(defaults.swipes.filter((s) => s.candidateId === id)).toHaveLength(0);
    expect(feed(defaults, id)).toHaveLength(published(defaults).length);
  });

  it("uses every swipe action", () => {
    expect(new Set(defaults.swipes.map((s) => s.action))).toEqual(
      new Set(["LIKE", "PASS", "GREEN_FLAG", "RED_FLAG"]),
    );
  });

  it("includes a company with a recruiter who joined by invitation code (REQ-FUNC-025)", () => {
    expect(defaults.invitationCodes.some((code) => code.usedById && code.usedAt)).toBe(true);
    expect(defaults.invitationCodes.some((code) => !code.usedAt)).toBe(true);
  });
});

describe("repeatability", () => {
  it("produces identical data for the same seed", () => {
    expect(generateSeed({ ...DEFAULT_OPTIONS, now })).toEqual(defaults);
  });

  it("produces different data for another seed", () => {
    const other = generateSeed({ ...DEFAULT_OPTIONS, seed: 7, now });
    expect(other.demo.candidateId).not.toBe(defaults.demo.candidateId);
  });
});

// The same rules the database enforces, checked before anything is written.
describe.each([
  ["default", defaults],
  ["1,000 cards", large],
])("database rules (%s)", (_, data) => {
  it("uses unique emails, stored in lower case", () => {
    const emails = data.users.map((user) => user.email);
    expect(new Set(emails).size).toBe(emails.length);
    emails.forEach((email) => expect(email).toBe(email.toLowerCase()));
    emails.forEach((email) => expect(email).toMatch(/@example\.test$/));
  });

  it("gives a company only to recruiters, and every recruiter a company (REQ-FUNC-003)", () => {
    for (const user of data.users) {
      if (user.role === "CANDIDATE") {
        expect(user.companyId ?? null).toBeNull();
      } else {
        expect(user.companyId).toBeTruthy();
      }
    }
  });

  it("gives Job Cards a location and contract type, and every card a tag (REQ-FUNC-008)", () => {
    const tagged = new Set(data.cardTags.map((t) => t.cardId));
    for (const card of data.cards) {
      expect(tagged.has(card.id!)).toBe(true);
      if (card.kind === "JOB") {
        expect(card.location?.trim()).toBeTruthy();
        expect(card.contractType).toBeTruthy();
      }
      if (card.status === "PUBLISHED") {
        expect(card.publishedAt).toBeTruthy();
      }
      if (card.salaryMin != null && card.salaryMax != null) {
        expect(card.salaryMin).toBeLessThanOrEqual(card.salaryMax);
      }
    }
  });

  it("stores one swipe per candidate and card, from candidates only (REQ-FUNC-011)", () => {
    const keys = data.swipes.map((s) => `${s.candidateId}:${s.cardId}`);
    expect(new Set(keys).size).toBe(keys.length);
    const candidateIds = new Set(candidates(data).map((user) => user.id));
    data.swipes.forEach((s) => expect(candidateIds.has(s.candidateId)).toBe(true));
  });

  it("gives a recruiter decision only to likes on Job Cards (REQ-FUNC-012)", () => {
    const kind = new Map(data.cards.map((card) => [card.id, card.kind]));
    const status = new Map(data.cards.map((card) => [card.id, card.status]));
    for (const swipe of data.swipes) {
      const isJobLike = swipe.action === "LIKE" && kind.get(swipe.cardId) === "JOB";
      if (!isJobLike) {
        expect(data.recruiterDecisions.some((decision) => decision.swipeId === swipe.id)).toBe(false);
      }
      expect(status.get(swipe.cardId)).not.toBe("DRAFT");
    }
  });

  it("issues unique invitation codes; a used code records when (REQ-FUNC-025)", () => {
    const codes = data.invitationCodes.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    data.invitationCodes.forEach((c) => {
      if (c.usedById) {
        expect(c.usedAt).toBeTruthy();
      }
    });
  });
});

describe.each([
  ["default", defaults],
  ["1,000 cards", large],
])("decisions, matches and chat (%s)", (_, data) => {
  const swipeById = new Map(data.swipes.map((s) => [s.id, s]));
  const userById = new Map(data.users.map((u) => [u.id, u]));
  const cardById = new Map(data.cards.map((c) => [c.id, c]));

  it("stores each non-pending decision only in recruiter_decisions (REQ-FUNC-017)", () => {
    const decided = new Set(data.recruiterDecisions.map((decision) => decision.swipeId));
    expect(decided.size).toBe(data.recruiterDecisions.length);
    for (const d of data.recruiterDecisions) {
      const swipe = swipeById.get(d.swipeId)!;
      expect(d.decision).not.toBe("PENDING");
      expect(swipe.action).toBe("LIKE");
      expect(cardById.get(swipe.cardId)!.kind).toBe("JOB");
      // The deciding recruiter works for the card's company.
      expect(userById.get(d.recruiterId)!.companyId).toBe(cardById.get(swipe.cardId)!.companyId);
    }
  });

  it("creates one match per accepted like, plus one whose candidate deleted their account (REQ-FUNC-004)", () => {
    const accepted = data.recruiterDecisions.filter((d) => d.decision === "ACCEPTED");
    const live = data.matches.filter((m) => m.candidateId);
    expect(live).toHaveLength(accepted.length);
    for (const d of accepted) {
      const swipe = swipeById.get(d.swipeId)!;
      expect(live.some((m) => m.candidateId === swipe.candidateId && m.recruiterId === d.recruiterId && m.cardId === swipe.cardId)).toBe(true);
    }
    const deleted = data.matches.filter((m) => !m.candidateId);
    expect(deleted).toHaveLength(1);
    expect(deleted[0]!.recruiterId).toBe(data.demo.recruiterId);
    const keys = data.matches.map((m) => `${m.candidateId}:${m.recruiterId}:${m.cardId}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(data.matches.filter((m) => m.endedAt)).toHaveLength(1);
  });

  it("gives the demo candidate a match and the demo recruiter a match and pending likes", () => {
    expect(data.matches.some((m) => m.candidateId === data.demo.candidateId)).toBe(true);
    expect(data.matches.some((m) => m.candidateId && m.recruiterId === data.demo.recruiterId)).toBe(true);
    const demoCompany = userById.get(data.demo.recruiterId)!.companyId;
    const demoRecruiterDecisions = new Set(data.recruiterDecisions
      .filter((decision) => decision.recruiterId === data.demo.recruiterId)
      .map((decision) => decision.swipeId));
    expect(data.swipes.some((swipe) =>
      swipe.action === "LIKE" &&
      cardById.get(swipe.cardId)!.kind === "JOB" &&
      cardById.get(swipe.cardId)!.companyId === demoCompany &&
      !demoRecruiterDecisions.has(swipe.id!),
    )).toBe(true);
  });

  it("sends chat messages only from a match's parties, after the match (REQ-FUNC-020)", () => {
    const matchById = new Map(data.matches.map((m) => [m.id, m]));
    expect(data.messages.length).toBeGreaterThan(0);
    for (const msg of data.messages) {
      const match = matchById.get(msg.matchId)!;
      expect([match.candidateId, match.recruiterId]).toContain(msg.senderId);
      expect(msg.body.trim().length).toBeGreaterThan(0);
      expect((msg.createdAt as Date).getTime()).toBeGreaterThanOrEqual((match.createdAt as Date).getTime());
    }
  });

  it("adds applications on open matches only, at most one per match (REQ-FUNC-021)", () => {
    const matchById = new Map(data.matches.map((m) => [m.id, m]));
    const ids = data.applications.map((a) => a.matchId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(0);
    for (const a of data.applications) {
      const match = matchById.get(a.matchId)!;
      expect(match.candidateId).toBeTruthy();
      expect(match.endedAt ?? null).toBeNull();
    }
    expect(data.applications.some((a) => matchById.get(a.matchId)!.candidateId === data.demo.candidateId)).toBe(true);
  });

  it("includes reports on a card and on a user (REQ-FUNC-023)", () => {
    expect(new Set(data.reports.map((r) => r.targetType))).toEqual(new Set(["CARD", "USER"]));
  });
});

describe.each([
  ["default", defaults],
  ["1,000 cards", large],
])("sign-in dates (%s)", (_, data) => {
  it("sets every last sign-in between registration and now, after the user's last swipe", () => {
    const lastSwipe = new Map<string, number>();
    data.swipes.forEach((s) =>
      lastSwipe.set(s.candidateId, Math.max(lastSwipe.get(s.candidateId) ?? 0, (s.createdAt as Date).getTime())));
    for (const user of data.users) {
      const at = (user.lastSignInAt as Date).getTime();
      expect(at).toBeGreaterThanOrEqual((user.createdAt as Date).getTime());
      expect(at).toBeLessThanOrEqual(now.getTime());
      expect(at).toBeGreaterThanOrEqual(lastSwipe.get(user.id!) ?? 0);
    }
  });

  it("includes candidates with no sign-in for over 12 months (REQ-COMP-001)", () => {
    expect(data.demo.inactiveCandidateIds.length).toBeGreaterThan(0);
    for (const id of data.demo.inactiveCandidateIds) {
      const user = data.users.find((u) => u.id === id)!;
      expect(now.getTime() - (user.lastSignInAt as Date).getTime()).toBeGreaterThan(365 * 24 * 60 * 60 * 1000);
    }
  });
});

describe("graph patterns (REQ-ML-007)", () => {
  // Pairs of candidates who both liked or green-flagged at least one card.
  const sharedPairs = (data: SeedData) => {
    const fans = new Map<string, string[]>();
    data.swipes
      .filter((s) => s.action === "LIKE" || s.action === "GREEN_FLAG")
      .forEach((s) => fans.set(s.cardId, [...(fans.get(s.cardId) ?? []), s.candidateId]));
    const pairs = new Set<string>();
    fans.forEach((ids) => ids.forEach((a) => ids.forEach((b) => a < b && pairs.add(`${a}:${b}`))));
    return pairs.size;
  };

  it.each([
    ["default", defaults],
    ["1,000 cards", large],
  ])("gives most active candidates a shared like with another candidate (%s)", (_, data) => {
    const active = candidates(data).length - 1 - data.demo.inactiveCandidateIds.length; // minus cold start
    expect(sharedPairs(data)).toBeGreaterThanOrEqual(active);
  });
});

describe("company names", () => {
  it.each([
    ["default", defaults],
    ["1,000 cards", large],
  ])("are unique (%s)", (_, data) => {
    const names = data.companies.map((company) => company.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
