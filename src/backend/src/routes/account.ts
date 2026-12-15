import type { FastifyInstance, FastifyPluginOptions } from "fastify";
import type { PrismaClient } from "../../node_modules/.generated/prisma/client.js";
import type { AppConfig } from "../config.js";
import { currentUser } from "./auth.js";
import { ApiError } from "../errors.js";
import { removeCv } from "../cv-storage.js";

interface AccountRouteOptions extends FastifyPluginOptions {
  config: AppConfig;
  prisma: PrismaClient;
}

export async function accountRoutes(app: FastifyInstance, options: AccountRouteOptions): Promise<void> {
  const { config, prisma } = options;

  app.get("/account/export", async (request, reply) => {
    const user = await currentUser(request, config.jwtSecret, prisma);
    const [profile, swipes, matches, messages, applications] = await Promise.all([
      prisma.candidateProfile.findUnique({
        where: { userId: user.id },
        include: { tags: { include: { tag: true } } },
      }),
      prisma.swipe.findMany({
        where: { candidateId: user.id },
        select: { id: true, cardId: true, action: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.match.findMany({
        where: { OR: [{ candidateId: user.id }, { recruiterId: user.id }] },
        select: { id: true, cardId: true, createdAt: true, endedAt: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.message.findMany({
        where: { senderId: user.id },
        select: { id: true, matchId: true, body: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.application.findMany({
        where: { match: { candidateId: user.id } },
        select: { id: true, matchId: true, message: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    return reply
      .header("Content-Disposition", 'attachment; filename="adoptajob-data.json"')
      .send({
        account: {
          id: user.id,
          email: user.email,
          role: user.role,
          displayName: user.displayName,
          createdAt: user.createdAt,
        },
        profile: profile
          ? {
              educationLevel: profile.educationLevel,
              yearsExperience: profile.yearsExperience,
              tags: profile.tags.map(({ tag }) => ({ type: tag.type, slug: tag.slug, label: tag.label })),
            }
          : null,
        swipes,
        matches,
        messages,
        applications,
      });
  });

  app.delete("/account", async (request, reply) => {
    const user = await currentUser(request, config.jwtSecret, prisma);
    const now = new Date();
    const cvKeys = await prisma.$transaction(async (tx) => {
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

    try {
      await Promise.all(cvKeys.map((key) => removeCv(config.cvStoragePath, key)));
    } catch (error) {
      request.log.error({ err: error }, "Account was deleted but local CV cleanup failed");
      throw new ApiError(500, "CLEANUP_PENDING", "The account was deleted, but local CV cleanup requires attention");
    }
    return reply.status(204).send();
  });
}
