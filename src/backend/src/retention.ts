import type { FastifyBaseLogger } from "fastify";
import type { PrismaClient } from "../node_modules/.generated/prisma/client.js";
import { deleteAccount } from "./account-deletion.js";
import { removeCv } from "./cv-storage.js";

// Retention periods of REQ-COMP-001: accounts with no successful sign-in for
// 12 months are deleted as in REQ-FUNC-004; CVs are kept only until their
// match ends; reports are kept for 12 months after creation.
export const RETENTION_MONTHS = 12;

export interface RetentionResult {
  accountsDeleted: number;
  cvsRemoved: number;
  reportsDeleted: number;
}

export function retentionCutoff(now: Date): Date {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  return cutoff;
}

export async function runRetentionCleanup(
  prisma: PrismaClient,
  cvStoragePath: string,
  now: Date = new Date(),
): Promise<RetentionResult> {
  const cutoff = retentionCutoff(now);
  const cvKeys: string[] = [];

  // 1. Inactive accounts, one transaction each so one failure does not block
  // the others.
  const inactive = await prisma.user.findMany({
    where: { lastSignInAt: { lt: cutoff } },
    select: { id: true, companyId: true },
  });
  for (const user of inactive) {
    cvKeys.push(...await deleteAccount(prisma, user, now));
  }

  // 2. CVs of ended matches. Unmatching already removes them; this also covers
  // matches ended in another way.
  const endedWithCv = await prisma.application.findMany({
    where: { cvStorageKey: { not: null }, match: { endedAt: { not: null } } },
    select: { id: true, cvStorageKey: true },
  });
  if (endedWithCv.length) {
    await prisma.application.updateMany({
      where: { id: { in: endedWithCv.map(({ id }) => id) } },
      data: { cvStorageKey: null, cvSizeBytes: null },
    });
    cvKeys.push(...endedWithCv.flatMap(({ cvStorageKey }) => cvStorageKey ? [cvStorageKey] : []));
  }

  // 3. Reports older than the retention period.
  const reports = await prisma.report.deleteMany({ where: { createdAt: { lt: cutoff } } });

  // Files last, after the rows no longer point to them.
  await Promise.all(cvKeys.map((key) => removeCv(cvStoragePath, key)));

  return {
    accountsDeleted: inactive.length,
    cvsRemoved: cvKeys.length,
    reportsDeleted: reports.count,
  };
}

// Runs the cleanup at start-up and then every intervalMs. The timer does not
// keep the process alive; call the returned function to stop it.
export function scheduleRetentionCleanup(
  prisma: PrismaClient,
  cvStoragePath: string,
  intervalMs: number,
  log: FastifyBaseLogger,
): () => void {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const result = await runRetentionCleanup(prisma, cvStoragePath);
      log.info({ retention: result }, "Retention cleanup finished");
    } catch (error) {
      log.error({ err: error }, "Retention cleanup failed; it runs again at the next interval");
    } finally {
      running = false;
    }
  };
  void run();
  const timer = setInterval(() => void run(), intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
