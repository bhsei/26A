import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";
import { signUserToken } from "../src/auth.js";
import type { AppConfig } from "../src/config.js";
import type { PrismaClient } from "../node_modules/.generated/prisma/client.js";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const config: AppConfig = {
  host: "127.0.0.1",
  port: 3000,
  nodeEnv: "test",
  databaseUrl: "postgresql://local:local@localhost:5432/local",
  jwtSecret: "test-secret-at-least-32-characters",
  matchingUrl: "http://localhost:4000",
  matchingTimeoutMs: 1000,
  matchingApiKey: "test-matching-api-key",
  cvStoragePath: "./.data/cvs",
  cvUploadsEnabled: false,
};

const recruiterOne = {
  id: "c2ebce76-107e-4660-9e02-6e6c6d5f85c1",
  email: "one@example.test",
  role: "RECRUITER" as const,
  displayName: "Recruiter One",
  companyId: "2ebd1b44-7569-4ad0-87ad-337762fc3a91",
  company: { name: "Example Co", sector: "Technology" },
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  matchesSeenAt: null,
  interestsSeenAt: null,
};
const recruiterTwo = {
  ...recruiterOne,
  id: "d3d8e731-99d8-4ca0-970f-715b914245cb",
  email: "two@example.test",
};
const candidate = {
  id: "c7d1e511-c6a0-4b2c-a11b-4ee8fbb72e14",
  email: "candidate@example.test",
  role: "CANDIDATE" as const,
  displayName: "Candidate",
  companyId: null,
  company: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  matchesSeenAt: null,
  interestsSeenAt: null,
};

function harness(
  overrides: Record<string, unknown> = {},
  users: Array<Record<string, any>> = [recruiterOne, recruiterTwo],
  appConfig: AppConfig = config,
) {
  const userById = new Map(users.map((user) => [user.id, user]));
  const db: Record<string, any> = {
    revokedToken: { findUnique: vi.fn().mockResolvedValue(null) },
    user: {
      findUnique: vi.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(userById.get(where.id) ?? null)),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      count: vi.fn().mockResolvedValue(1),
      delete: vi.fn().mockResolvedValue({}),
    },
    swipe: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]), deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    swipeDecision: { upsert: vi.fn(), deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    candidateProfile: { findUnique: vi.fn().mockResolvedValue(null), delete: vi.fn().mockResolvedValue({}) },
    match: {
      findUnique: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      upsert: vi.fn(),
    },
    application: {
      findUnique: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    message: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    card: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    cardTag: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(1) },
    tag: { upsert: vi.fn() },
    report: { create: vi.fn(), deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    invitationCode: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    company: { create: vi.fn(), findUniqueOrThrow: vi.fn() },
    candidateProfile: { findUnique: vi.fn().mockResolvedValue(null), delete: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn(async (callback: (tx: Record<string, any>) => Promise<unknown>) => callback(db)),
    ...overrides,
  };
  const app = buildApp({ config: appConfig, prisma: db as unknown as PrismaClient });
  return { app, db };
}

async function authHeader(user: {
  id: string;
  email: string;
  role: "CANDIDATE" | "RECRUITER";
  displayName?: string | null;
}) {
  const token = await signUserToken(config.jwtSecret, {
    id: user.id,
    email: user.email,
    role: user.role,
    displayName: user.displayName,
  });
  return { Authorization: `Bearer ${token}` };
}

describe("V2 recruiter and match routes", () => {
  const apps: ReturnType<typeof buildApp>[] = [];

  afterEach(async () => {
    await Promise.all(apps.map((app) => app.close()));
    apps.length = 0;
  });

  it("allows only the owning recruiter to decide on an interested candidate", async () => {
    const swipe = {
      id: "bfe45bc8-cc54-42d2-a546-c6a1a0fb1816",
      candidateId: "c7d1e511-c6a0-4b2c-a11b-4ee8fbb72e14",
      cardId: "15099b6d-04f3-4f69-8e24-39414e4cf631",
      action: "LIKE",
      card: {
        companyId: recruiterOne.companyId,
        createdById: recruiterOne.id,
        kind: "JOB",
        status: "PUBLISHED",
      },
    };
    const { app, db } = harness();
    apps.push(app);
    db.swipe.findUnique.mockResolvedValue(swipe);
    db.swipeDecision.upsert.mockImplementation(async ({ create }: { create: object }) => ({
      ...create,
      decidedAt: new Date(),
    }));
    db.match.upsert.mockImplementation(async ({ create }: { create: object }) => ({
      ...create,
      id: "5257abc9-9b85-4417-a784-d21cc12cde5b",
      createdAt: new Date("2026-12-15T12:00:00.000Z"),
    }));

    const ownerResponse = await app.inject({
      method: "POST",
      url: `/recruiter/interested/${swipe.id}/decision`,
      headers: await authHeader(recruiterOne),
      payload: { decision: "ACCEPT" },
    });
    expect(ownerResponse.statusCode).toBe(200);
    expect(ownerResponse.json().match.recruiterId).toBe(recruiterOne.id);

    const otherResponse = await app.inject({
      method: "POST",
      url: `/recruiter/interested/${swipe.id}/decision`,
      headers: await authHeader(recruiterTwo),
      payload: { decision: "ACCEPT" },
    });
    expect(otherResponse.statusCode).toBe(404);
    expect(db.swipeDecision.upsert).toHaveBeenCalledTimes(1);
    expect(db.match.upsert).toHaveBeenCalledTimes(1);
  });

  it("answers a decision that lost a concurrent insert race with 200 or 409, not 500", async () => {
    const swipe = {
      id: "bfe45bc8-cc54-42d2-a546-c6a1a0fb1816",
      candidateId: candidate.id,
      cardId: "15099b6d-04f3-4f69-8e24-39414e4cf631",
      action: "LIKE",
      card: {
        companyId: recruiterOne.companyId,
        createdById: recruiterOne.id,
        kind: "JOB",
        status: "PUBLISHED",
      },
    };
    const uniqueViolation = Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
    const { app, db } = harness();
    apps.push(app);
    db.swipe.findUnique.mockResolvedValue(swipe);
    db.match.upsert.mockImplementation(async ({ create }: { create: object }) => ({
      ...create,
      id: "5257abc9-9b85-4417-a784-d21cc12cde5b",
      createdAt: new Date("2026-12-15T12:00:00.000Z"),
    }));
    const decide = async (decision: string) => app.inject({
      method: "POST",
      url: `/recruiter/interested/${swipe.id}/decision`,
      headers: await authHeader(recruiterOne),
      payload: { decision },
    });

    // The concurrent request already stored ACCEPTED: the same decision succeeds.
    db.swipeDecision.upsert
      .mockRejectedValueOnce(uniqueViolation)
      .mockResolvedValueOnce({ swipeId: swipe.id, recruiterId: recruiterOne.id, decision: "ACCEPTED" });
    const same = await decide("ACCEPT");
    expect(same.statusCode).toBe(200);
    expect(same.json().match.recruiterId).toBe(recruiterOne.id);

    // A different decision after losing the race is a conflict.
    db.swipeDecision.upsert
      .mockRejectedValueOnce(uniqueViolation)
      .mockResolvedValueOnce({ swipeId: swipe.id, recruiterId: recruiterOne.id, decision: "ACCEPTED" });
    const different = await decide("DECLINE");
    expect(different.statusCode).toBe(409);
  });

  it("answers 404 for a malformed swipe id instead of querying the database", async () => {
    const { app, db } = harness();
    apps.push(app);
    const response = await app.inject({
      method: "POST",
      url: "/recruiter/interested/not-a-uuid/decision",
      headers: await authHeader(recruiterOne),
      payload: { decision: "ACCEPT" },
    });
    expect(response.statusCode).toBe(404);
    expect(db.swipe.findUnique).not.toHaveBeenCalled();
  });

  it("updates matches_seen_at and returns last-message and unread-match indicators", async () => {
    const { app, db } = harness();
    apps.push(app);
    db.match.findMany.mockResolvedValue([{
      id: "5257abc9-9b85-4417-a784-d21cc12cde5b",
      candidateId: "c7d1e511-c6a0-4b2c-a11b-4ee8fbb72e14",
      recruiterId: recruiterOne.id,
      cardId: "15099b6d-04f3-4f69-8e24-39414e4cf631",
      createdAt: new Date("2026-12-15T12:00:00.000Z"),
      endedAt: null,
      card: { title: "Backend Engineer", status: "PUBLISHED", company: { name: "Example Co" } },
      candidate: { displayName: "Candidate" },
      recruiter: recruiterOne,
      messages: [{ body: "Hello" }],
    }]);

    const response = await app.inject({
      method: "GET",
      url: "/matches",
      headers: await authHeader(recruiterOne),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().matches[0]).toMatchObject({
      lastMessage: "Hello",
      isNew: true,
      status: "MATCHED",
    });
    expect(db.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: recruiterOne.id },
      data: { matchesSeenAt: expect.any(Date) },
    }));
  });

  it("returns unseen Job Card likes and advances the recruiter notification checkpoint", async () => {
    const { app, db } = harness();
    apps.push(app);
    db.swipe.findMany.mockResolvedValue([
      { cardId: "15099b6d-04f3-4f69-8e24-39414e4cf631", card: { title: "Backend Engineer" } },
      { cardId: "15099b6d-04f3-4f69-8e24-39414e4cf631", card: { title: "Backend Engineer" } },
    ]);

    const response = await app.inject({
      method: "GET",
      url: "/recruiter/notifications",
      headers: await authHeader(recruiterOne),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      unreadCount: 2,
      notifications: [{ cardId: "15099b6d-04f3-4f69-8e24-39414e4cf631", newLikes: 2 }],
    });
    expect(db.swipe.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        card: expect.objectContaining({ createdById: recruiterOne.id }),
        decisions: { none: { recruiterId: recruiterOne.id } },
      }),
    }));
    expect(db.user.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { interestsSeenAt: expect.any(Date) },
    }));
  });

  it("does not expose candidate email addresses in interested-candidate results", async () => {
    const { app, db } = harness();
    apps.push(app);
    db.card.findMany.mockResolvedValue([{ id: "15099b6d-04f3-4f69-8e24-39414e4cf631" }]);
    db.swipe.findMany.mockResolvedValue([{
      id: "bfe45bc8-cc54-42d2-a546-c6a1a0fb1816",
      cardId: "15099b6d-04f3-4f69-8e24-39414e4cf631",
      candidateId: candidate.id,
      action: "LIKE",
      createdAt: new Date("2026-12-15T12:00:00.000Z"),
      card: { title: "Backend Engineer" },
      candidate: {
        email: candidate.email,
        displayName: null,
        candidateProfile: null,
      },
    }]);

    const response = await app.inject({
      method: "GET",
      url: "/recruiter/interested",
      headers: await authHeader(recruiterOne),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().swipes[0].candidateDisplayName).toBe("Candidate");
    expect(response.body).not.toContain(candidate.email);
    expect(db.card.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { createdById: recruiterOne.id, kind: "JOB", status: { not: "DELETED" } },
    }));
  });

  it("scopes GET /recruiter/cards strictly to the authenticated recruiter", async () => {
    const { app, db } = harness();
    apps.push(app);
    db.card.findMany.mockResolvedValue([]);

    const response = await app.inject({
      method: "GET",
      url: "/recruiter/cards",
      headers: await authHeader(recruiterOne),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ cards: [] });
    expect(db.card.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { createdById: recruiterOne.id, status: { not: "DELETED" } },
    }));
  });

  it("returns empty interested list without querying swipes when recruiter has no cards", async () => {
    const { app, db } = harness();
    apps.push(app);
    db.card.findMany.mockResolvedValue([]);

    const response = await app.inject({
      method: "GET",
      url: "/recruiter/interested",
      headers: await authHeader(recruiterOne),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ swipes: [] });
    expect(db.swipe.findMany).not.toHaveBeenCalled();
  });

  it("creates and joins a company with a single-use invitation", async () => {
    const unassignedRecruiter = {
      ...recruiterTwo,
      companyId: null,
      company: null,
    };
    const { app, db } = harness({}, [recruiterOne, unassignedRecruiter]);
    apps.push(app);
    const company = {
      id: "6f3a5b84-7de4-42bd-a2ea-f7dfc2137ab1",
      name: "Synthetic Co",
      sector: "Technology",
    };
    db.company.create.mockResolvedValue(company);
    db.invitationCode.create.mockResolvedValue({
      id: "7f3a5b84-7de4-42bd-a2ea-f7dfc2137ab2",
      companyId: company.id,
      createdAt: new Date("2026-12-15T12:00:00.000Z"),
    });
    db.invitationCode.findUnique.mockResolvedValue({
      id: "7f3a5b84-7de4-42bd-a2ea-f7dfc2137ab2",
      companyId: company.id,
      usedAt: null,
    });
    db.invitationCode.updateMany.mockResolvedValue({ count: 1 });
    db.company.findUniqueOrThrow.mockResolvedValue(company);

    const created = await app.inject({
      method: "POST",
      url: "/recruiter/company",
      headers: await authHeader(unassignedRecruiter),
      payload: { name: company.name, sector: company.sector },
    });
    const invitation = await app.inject({
      method: "POST",
      url: "/recruiter/company/invitations",
      headers: await authHeader(recruiterOne),
    });
    const joined = await app.inject({
      method: "POST",
      url: "/recruiter/company/join",
      headers: await authHeader(unassignedRecruiter),
      payload: { invitationCode: invitation.json().invitation.code },
    });

    expect(created.statusCode).toBe(201);
    expect(invitation.statusCode).toBe(201);
    expect(joined.statusCode).toBe(200);
    expect(joined.json().company.id).toBe(company.id);
    expect(db.invitationCode.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ usedAt: null }),
    }));
    expect(db.user.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { companyId: company.id },
    }));
  });

  it("publishes only a valid company-owned Job Card", async () => {
    const cardId = "15099b6d-04f3-4f69-8e24-39414e4cf631";
    const { app, db } = harness();
    apps.push(app);
    db.card.findFirst.mockResolvedValue({
      id: cardId,
      companyId: recruiterOne.companyId,
      kind: "JOB",
      status: "DRAFT",
      title: "Synthetic Engineer",
      description: "Test role",
      location: "Remote",
      contractType: "FULL_TIME",
    });
    db.cardTag.count.mockResolvedValue(1);

    const response = await app.inject({
      method: "POST",
      url: `/recruiter/cards/${cardId}/publish`,
      headers: await authHeader(recruiterOne),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ cardId, status: "PUBLISHED" });
    expect(db.card.findFirst).toHaveBeenCalledWith({
      where: { id: cardId, createdById: recruiterOne.id },
    });
    expect(db.card.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: cardId },
      data: expect.objectContaining({ status: "PUBLISHED" }),
    }));
  });

  it("allows match participants to chat, apply and report a card", async () => {
    const matchId = "5257abc9-9b85-4417-a784-d21cc12cde5b";
    const { app, db } = harness({}, [candidate, recruiterOne]);
    apps.push(app);
    db.match.findUnique.mockResolvedValue({
      id: matchId,
      candidateId: candidate.id,
      recruiterId: recruiterOne.id,
      endedAt: null,
      card: { kind: "JOB" },
    });
    db.message.create.mockResolvedValue({
      id: "8257abc9-9b85-4417-a784-d21cc12cde5b",
      matchId,
      senderId: candidate.id,
      body: "Synthetic message",
      createdAt: new Date("2026-12-15T12:00:00.000Z"),
    });
    db.application.findUnique.mockResolvedValue(null);
    db.application.create.mockResolvedValue({
      id: "9257abc9-9b85-4417-a784-d21cc12cde5b",
      matchId,
      message: "Synthetic application",
      cvSizeBytes: null,
      createdAt: new Date("2026-12-15T12:00:00.000Z"),
    });
    db.card.findUnique.mockResolvedValue({ id: "15099b6d-04f3-4f69-8e24-39414e4cf631", status: "PUBLISHED" });
    db.report.create.mockResolvedValue({
      id: "a257abc9-9b85-4417-a784-d21cc12cde5b",
      targetType: "CARD",
      createdAt: new Date("2026-12-15T12:00:00.000Z"),
    });

    const message = await app.inject({
      method: "POST",
      url: `/matches/${matchId}/messages`,
      headers: await authHeader(candidate),
      payload: { message: "Synthetic message" },
    });
    const application = await app.inject({
      method: "POST",
      url: `/matches/${matchId}/application`,
      headers: await authHeader(candidate),
      payload: { message: "Synthetic application" },
    });
    const report = await app.inject({
      method: "POST",
      url: "/reports",
      headers: await authHeader(candidate),
      payload: {
        targetType: "CARD",
        targetId: "15099b6d-04f3-4f69-8e24-39414e4cf631",
        reason: "Synthetic test report",
      },
    });

    expect(message.statusCode).toBe(201);
    expect(application.statusCode).toBe(201);
    expect(application.json().application.cvAvailable).toBe(false);
    expect(report.statusCode).toBe(201);
    expect(db.application.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ matchId, cvStorageKey: null }),
    }));
  });

  it("exports the signed-in user's data and deletes the account", async () => {
    const { app, db } = harness({}, [candidate, recruiterOne]);
    apps.push(app);
    db.candidateProfile.findUnique.mockResolvedValue(null);
    db.swipe.findMany.mockResolvedValue([]);
    db.match.findMany.mockResolvedValue([]);
    db.message.findMany.mockResolvedValue([]);
    db.application.findMany.mockResolvedValue([]);

    const exported = await app.inject({
      method: "GET",
      url: "/account/export",
      headers: await authHeader(candidate),
    });
    const deleted = await app.inject({
      method: "DELETE",
      url: "/account",
      headers: await authHeader(candidate),
    });

    expect(exported.statusCode).toBe(200);
    expect(exported.json()).toMatchObject({
      account: { id: candidate.id, email: candidate.email },
      profile: null,
      swipes: [],
      matches: [],
      messages: [],
      applications: [],
    });
    expect(deleted.statusCode).toBe(204);
    expect(db.user.delete).toHaveBeenCalledWith({ where: { id: candidate.id } });
  });

  it("rejects a disguised non-PDF upload before creating an application", async () => {
    const storagePath = await mkdtemp(join(tmpdir(), "adoptajob-upload-test-"));
    const matchId = "5257abc9-9b85-4417-a784-d21cc12cde5b";
    const { app, db } = harness({}, [candidate, recruiterOne], {
      ...config,
      cvStoragePath: storagePath,
      cvUploadsEnabled: true,
    });
    apps.push(app);
    db.match.findUnique.mockResolvedValue({
      id: matchId,
      candidateId: candidate.id,
      recruiterId: recruiterOne.id,
      endedAt: null,
      card: { kind: "JOB" },
    });
    db.application.findUnique.mockResolvedValue(null);
    const boundary = "v2-test-boundary";
    const payload = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="message"',
      "",
      "Synthetic application",
      `--${boundary}`,
      'Content-Disposition: form-data; name="cv"; filename="fake.pdf"',
      "Content-Type: application/pdf",
      "",
      "this is not a PDF",
      `--${boundary}--`,
      "",
    ].join("\r\n");
    const token = await signUserToken(config.jwtSecret, {
      id: candidate.id,
      email: candidate.email,
      role: candidate.role,
    });

    const response = await app.inject({
      method: "POST",
      url: `/matches/${matchId}/application`,
      headers: {
        Authorization: `Bearer ${token}`,
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });

    expect(response.statusCode).toBe(422);
    expect(db.application.create).not.toHaveBeenCalled();
    expect(await readdir(storagePath)).toEqual([]);
    await app.close();
    apps.splice(apps.indexOf(app), 1);
    await rm(storagePath, { recursive: true, force: true });
  });

  it("returns full activity counts from GET /candidate/feed", async () => {
    const { app, db } = harness({
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({
          userId: candidate.id,
          educationLevel: "MASTER",
          cvStorageKey: "cv-123.pdf",
          tags: [],
        }),
      },
      card: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "15099b6d-04f3-4f69-8e24-39414e4cf631",
            kind: "JOB",
            status: "PUBLISHED",
            title: "Android Engineer",
            description: "Build apps",
            location: "Berlin",
            contractType: "FULL_TIME",
            salaryMin: 70000,
            salaryMax: 90000,
            perks: ["Remote"],
            createdAt: new Date("2026-12-28T10:00:00.000Z"),
            publishedAt: new Date("2026-12-28T10:00:00.000Z"),
            company: { name: "Example Co", sector: "Technology" },
            tags: [{ tag: { slug: "kotlin" } }],
          },
        ]),
        count: vi.fn().mockResolvedValue(35),
      },
      swipe: {
        findUnique: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn()
          .mockResolvedValueOnce(6)
          .mockResolvedValueOnce(2),
      },
    }, [candidate]);
    apps.push(app);

    const response = await app.inject({
      method: "GET",
      url: "/candidate/feed",
      headers: await authHeader(candidate),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().activity).toEqual({
      availableCount: 35,
      likedCount: 6,
      passedCount: 2,
    });
    expect(db.card.count).toHaveBeenCalledWith({
      where: {
        status: "PUBLISHED",
        publishedAt: { not: null },
        swipes: { none: { candidateId: candidate.id } },
      },
    });
  });

  it("returns normalized contractType and createdAt from PATCH /recruiter/cards/:cardId", async () => {
    const cardId = "15099b6d-04f3-4f69-8e24-39414e4cf631";
    const createdAt = new Date("2026-12-28T10:00:00.000Z");
    const { app, db } = harness();
    apps.push(app);
    db.card.findFirst.mockResolvedValue({
      id: cardId,
      companyId: recruiterOne.companyId,
      kind: "JOB",
      status: "PUBLISHED",
      title: "Old Title",
      description: "Old desc",
      location: "Berlin",
      contractType: "FULL_TIME",
      salaryMin: null,
      salaryMax: null,
      perks: [],
      createdAt,
      company: { name: "Example Co", sector: "Technology" },
    });
    db.cardTag.findMany
      .mockResolvedValueOnce([{ tag: { slug: "kotlin" } }])
      .mockResolvedValueOnce([{ tag: { slug: "kotlin" } }]);
    db.card.findUniqueOrThrow = vi.fn().mockResolvedValue({
      id: cardId,
      companyId: recruiterOne.companyId,
      kind: "JOB",
      status: "PUBLISHED",
      title: "New Title",
      description: "New desc",
      location: "Remote",
      contractType: "PART_TIME",
      salaryMin: null,
      salaryMax: null,
      perks: [],
      createdAt,
      company: { name: "Example Co", sector: "Technology" },
    });

    const response = await app.inject({
      method: "PATCH",
      url: `/recruiter/cards/${cardId}`,
      headers: await authHeader(recruiterOne),
      payload: {
        title: "New Title",
        description: "New desc",
        location: "Remote",
        contractType: "Part-time",
      },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().card).toMatchObject({
      id: cardId,
      title: "New Title",
      contractType: "Part-time",
      createdAt: createdAt.toISOString(),
    });
  });
});
