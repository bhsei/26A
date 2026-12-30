import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../node_modules/.generated/prisma/client.js";
import { retentionCutoff, runRetentionCleanup } from "../src/retention.js";

const now = new Date("2026-12-22T10:00:00.000Z");

function fakeDb() {
  const db: Record<string, any> = {
    user: {
      findMany: vi.fn().mockResolvedValue([
        { id: "a0000000-0000-4000-8000-000000000001", companyId: null },
      ]),
      count: vi.fn().mockResolvedValue(1),
      delete: vi.fn().mockResolvedValue({}),
    },
    swipeDecision: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    swipe: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    candidateProfile: { findUnique: vi.fn().mockResolvedValue(null), delete: vi.fn().mockResolvedValue({}) },
    invitationCode: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
    match: {
      findMany: vi.fn().mockResolvedValue([]),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    message: { findMany: vi.fn().mockResolvedValue([]), deleteMany: vi.fn() },
    application: {
      findMany: vi.fn().mockResolvedValue([
        { id: "e0000000-0000-4000-8000-000000000001", cvStorageKey: "9b2f3c1e-1d2a-4b3c-8d4e-5f6a7b8c9d0e.pdf" },
      ]),
      deleteMany: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    report: { deleteMany: vi.fn().mockResolvedValue({ count: 2 }) },
    card: { updateMany: vi.fn() },
    $transaction: vi.fn(async (callback: (tx: Record<string, any>) => Promise<unknown>) => callback(db)),
  };
  return db;
}

describe("retention cleanup (REQ-COMP-001)", () => {
  it("uses a cutoff 12 months before now", () => {
    expect(retentionCutoff(now).toISOString()).toBe("2025-12-22T10:00:00.000Z");
  });

  it("deletes inactive accounts, clears CVs of ended matches and deletes old reports", async () => {
    const db = fakeDb();
    const result = await runRetentionCleanup(db as unknown as PrismaClient, "/nonexistent-cv-dir", now);

    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { lastSignInAt: { lt: new Date("2025-12-22T10:00:00.000Z") } },
      select: { id: true, companyId: true },
    });
    expect(db.user.delete).toHaveBeenCalledWith({ where: { id: "a0000000-0000-4000-8000-000000000001" } });
    expect(db.application.findMany).toHaveBeenCalledWith({
      where: { cvStorageKey: { not: null }, match: { endedAt: { not: null } } },
      select: { id: true, cvStorageKey: true },
    });
    expect(db.application.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["e0000000-0000-4000-8000-000000000001"] } },
      data: { cvStorageKey: null, cvSizeBytes: null },
    });
    expect(db.report.deleteMany).toHaveBeenCalledWith({
      where: { createdAt: { lt: new Date("2025-12-22T10:00:00.000Z") } },
    });
    expect(result).toEqual({ accountsDeleted: 1, cvsRemoved: 1, reportsDeleted: 2 });
  });

  it("does nothing when no data is past its retention period", async () => {
    const db = fakeDb();
    db.user.findMany.mockResolvedValue([]);
    db.application.findMany.mockResolvedValue([]);
    db.report.deleteMany.mockResolvedValue({ count: 0 });
    const result = await runRetentionCleanup(db as unknown as PrismaClient, "/nonexistent-cv-dir", now);

    expect(db.user.delete).not.toHaveBeenCalled();
    expect(db.application.updateMany).not.toHaveBeenCalled();
    expect(result).toEqual({ accountsDeleted: 0, cvsRemoved: 0, reportsDeleted: 0 });
  });
});
