import type { PrismaClient } from "./generated/prisma/client.js";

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

    // 1. Delete recruiter decisions made by this user
    await tx.swipeDecision.deleteMany({
      where: { recruiterId: user.id },
    });

    // 2. Delete candidate swipes made by this user
    await tx.swipe.deleteMany({
      where: { candidateId: user.id },
    });

    // 3. Find matches involving this user
    const matches = await tx.match.findMany({
      where: { OR: [{ candidateId: user.id }, { recruiterId: user.id }] },
      select: { id: true, candidateId: true, recruiterId: true },
    });
    const matchIds = matches.map(({ id }) => id);

    // 4. Find messages and applications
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

    // 5. Delete reports made by or targeting this user
    await tx.report.deleteMany({
      where: {
        OR: [
          { reporterId: user.id },
          { targetType: "USER", targetId: user.id },
        ],
      },
    });

    // 6. Handle matches where other party is null vs present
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
      where: { candidateId: user.id, recruiterId: { not: null } },
      data: { candidateId: null, endedAt: now },
    });
    await tx.match.updateMany({
      where: { recruiterId: user.id, candidateId: { not: null } },
      data: { recruiterId: null, endedAt: now },
    });

    // 7. Handle company/cards created by this recruiter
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

    await tx.card.updateMany({
      where: { createdById: user.id },
      data: { status: "DELETED" },
    });

    // 8. Find and delete candidate profile if it exists, including master CV file
    const candidateProfile = await tx.candidateProfile.findUnique({
      where: { userId: user.id },
      select: { cvStorageKey: true },
    });
    if (candidateProfile?.cvStorageKey) {
      if (!applications.some((app) => app.cvStorageKey === candidateProfile.cvStorageKey)) {
        applications.push({ cvStorageKey: candidateProfile.cvStorageKey });
      }
    }
    await tx.candidateProfile.delete({ where: { userId: user.id } }).catch(() => {});

    // 9. Nullify invitation code references
    await tx.invitationCode.updateMany({
      where: { createdById: user.id },
      data: { createdById: null },
    });
    await tx.invitationCode.updateMany({
      where: { usedById: user.id },
      data: { usedById: null },
    });

    // 10. Finally, delete the user record
    await tx.user.delete({ where: { id: user.id } });

    return applications.flatMap(({ cvStorageKey }) => cvStorageKey ? [cvStorageKey] : []);
  });
}
