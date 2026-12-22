import type { PrismaClient } from "../node_modules/.generated/prisma/client.js";

// Deletes one account as REQ-FUNC-004 describes. Used by DELETE /account and by
// the retention cleanup for inactive accounts (REQ-COMP-001), so both delete
// the same data. Returns the CV storage keys to remove once the transaction has
// committed; the caller removes the files.
export async function deleteAccount(
  prisma: PrismaClient,
  user: { id: string; companyId: string | null },
  now: Date = new Date(),
): Promise<string[]> {
  return prisma.$transaction(async (tx) => {
    const companyId = user.companyId;
    const matches = await tx.match.findMany({
      where: { OR: [{ candidateId: user.id }, { recruiterId: user.id }] },
      select: { id: true, candidateId: true, recruiterId: true },
    });
    const matchIds = matches.map(({ id }) => id);
    const messages = matchIds.length
      ? await tx.message.findMany({ where: { matchId: { in: matchIds } }, select: { id: true } })
      : [];
    const messageIds = messages.map(({ id }) => id);
    const applications = matchIds.length
      ? await tx.application.findMany({
          where: { matchId: { in: matchIds } },
          select: { cvStorageKey: true },
        })
      : [];

    if (messageIds.length) {
      await tx.report.deleteMany({
        where: { targetType: "MESSAGE", targetId: { in: messageIds } },
      });
    }
    if (matchIds.length) {
      await tx.message.deleteMany({ where: { matchId: { in: matchIds } } });
      await tx.application.deleteMany({ where: { matchId: { in: matchIds } } });
    }
    await tx.report.deleteMany({
      where: {
        OR: [
          { reporterId: user.id },
          { targetType: "USER", targetId: user.id },
        ],
      },
    });

    const matchesToRemove = matches
      .filter((match) =>
        (match.candidateId === user.id && match.recruiterId === null) ||
        (match.recruiterId === user.id && match.candidateId === null),
      )
      .map(({ id }) => id);
    if (matchesToRemove.length) {
      await tx.match.deleteMany({ where: { id: { in: matchesToRemove } } });
    }
    await tx.match.updateMany({
      where: { OR: [{ candidateId: user.id }, { recruiterId: user.id }] },
      data: { endedAt: now },
    });

    if (companyId) {
      const remainingRecruiters = await tx.user.count({
        where: { companyId, id: { not: user.id }, role: "RECRUITER" },
      });
      if (remainingRecruiters === 0) {
        await tx.card.updateMany({
          where: { companyId, status: "PUBLISHED" },
          data: { status: "UNPUBLISHED" },
        });
      }
    }

    await tx.user.delete({ where: { id: user.id } });
    return applications.flatMap(({ cvStorageKey }) => cvStorageKey ? [cvStorageKey] : []);
  });
}
