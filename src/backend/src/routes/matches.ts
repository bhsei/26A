import type { FastifyInstance, FastifyPluginOptions } from "fastify";
import type { PrismaClient } from "../../node_modules/.generated/prisma/client.js";
import type { AppConfig } from "../config.js";
import { currentUser } from "./auth.js";

interface MatchRouteOptions extends FastifyPluginOptions {
  config: AppConfig;
  prisma: PrismaClient;
}

export async function matchRoutes(app: FastifyInstance, options: MatchRouteOptions): Promise<void> {
  const { config, prisma } = options;

  app.get("/matches", async (request) => {
    const user = await currentUser(request, config.jwtSecret, prisma);
    const checkedAt = new Date();
    const matches = await prisma.match.findMany({
      where: user.role === "CANDIDATE"
        ? { candidateId: user.id, OR: [{ endedAt: null }, { recruiterId: null }] }
        : { recruiterId: user.id, OR: [{ endedAt: null }, { candidateId: null }] },
      orderBy: { createdAt: "desc" },
      include: {
        card: { include: { company: true } },
        candidate: true,
        recruiter: true,
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    await prisma.user.update({
      where: { id: user.id },
      data: { matchesSeenAt: checkedAt },
    });
    return {
      matches: matches.map((match) => ({
        id: match.id,
        cardId: match.cardId,
        cardTitle: match.card.status === "PUBLISHED" ? match.card.title : "Position closed",
        companyName: match.card.company.name,
        positionClosed: match.card.status !== "PUBLISHED",
        ...(user.role === "CANDIDATE"
          ? { recruiterDisplayName: match.recruiter ? match.recruiter.displayName ?? "Recruiter" : "Account deleted" }
          : { candidateDisplayName: match.candidate ? match.candidate.displayName ?? "Candidate" : "Account deleted" }),
        lastMessage: match.messages[0]?.body ?? null,
        isNew: match.endedAt === null && (!user.matchesSeenAt || match.createdAt > user.matchesSeenAt),
        createdAt: match.createdAt.toISOString(),
        status: !match.candidateId || !match.recruiterId
          ? "ACCOUNT_DELETED"
          : match.card.status !== "PUBLISHED"
            ? "POSITION_CLOSED"
            : "MATCHED",
      })),
    };
  });
}
