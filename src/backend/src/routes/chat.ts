import type { FastifyInstance, FastifyPluginOptions, FastifyRequest } from "fastify";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { AppConfig } from "../config.js";
import { currentUser } from "./auth.js";
import { ApiError } from "../errors.js";
import { removeCv } from "../cv-storage.js";
import { requestBody } from "./request-body.js";

interface ChatRouteOptions extends FastifyPluginOptions {
  config: AppConfig;
  prisma: PrismaClient;
}

function getMatchId(request: FastifyRequest): string {
  const id = (request.params as { matchId?: string }).matchId;
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new ApiError(400, "BAD_REQUEST", "matchId must be a UUID");
  }
  return id;
}

async function participant(request: FastifyRequest, config: AppConfig, prisma: PrismaClient, matchId: string) {
  const user = await currentUser(request, config.jwtSecret, prisma);
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match || (match.candidateId !== user.id && match.recruiterId !== user.id)) {
    throw new ApiError(404, "NOT_FOUND", "The match was not found");
  }
  return { user, match };
}

export async function chatRoutes(app: FastifyInstance, options: ChatRouteOptions): Promise<void> {
  const { config, prisma } = options;

  app.get("/matches/:matchId/messages", async (request) => {
    const matchId = getMatchId(request);
    await participant(request, config, prisma, matchId);
    const query = request.query as { limit?: string; before?: string };
    const limitValue = query.limit === undefined ? 50 : Number(query.limit);
    if (!Number.isInteger(limitValue) || limitValue < 1 || limitValue > 100) {
      throw new ApiError(422, "VALIDATION_ERROR", "limit must be a whole number from 1 to 100");
    }
    let before: Date | undefined;
    let beforeId: string | undefined;
    if (query.before !== undefined) {
      const [timestamp, id, ...extra] = query.before.split("|");
      if (extra.length || (id !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) {
        throw new ApiError(422, "VALIDATION_ERROR", "Invalid message cursor");
      }
      beforeId = id;
      before = new Date(timestamp);
      if (Number.isNaN(before.getTime())) throw new ApiError(422, "VALIDATION_ERROR", "before must be a valid timestamp");
    }
    const messages = await prisma.message.findMany({
      where: { matchId, ...(before ? (beforeId
        ? { OR: [{ createdAt: { lt: before } }, { createdAt: before, id: { lt: beforeId } }] }
        : { createdAt: { lt: before } }) : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limitValue + 1,
    });
    const hasMore = messages.length > limitValue;
    if (hasMore) messages.pop();
    return {
      messages: messages.reverse().map((message) => ({
        id: message.id,
        senderId: message.senderId,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
      })),
      nextCursor: hasMore && messages[0] ? `${messages[0].createdAt.toISOString()}|${messages[0].id}` : null,
    };
  });

  app.post("/matches/:matchId/messages", async (request, reply) => {
    const matchId = getMatchId(request);
    const { user, match } = await participant(request, config, prisma, matchId);
    if (match.endedAt) throw new ApiError(409, "CONFLICT", "The match is closed");
    const body = requestBody<{ message?: string }>(request);
    const message = body.message?.trim();
    if (!message || message.length > 1000) {
      throw new ApiError(422, "VALIDATION_ERROR", "message must contain 1 to 1000 characters");
    }
    const created = await prisma.message.create({
      data: { matchId, senderId: user.id, body: message },
    });
    return reply.status(201).send({
      message: {
        id: created.id,
        senderId: created.senderId,
        body: created.body,
        createdAt: created.createdAt.toISOString(),
      },
    });
  });

  app.post("/matches/:matchId/unmatch", async (request, reply) => {
    const matchId = getMatchId(request);
    const { match } = await participant(request, config, prisma, matchId);
    if (match.endedAt) return reply.status(204).send();
    const storageKey = await prisma.$transaction(async (tx) => {
      const application = await tx.application.findUnique({
        where: { matchId },
        select: { cvStorageKey: true },
      });
      await tx.match.update({ where: { id: matchId }, data: { endedAt: new Date() } });
      if (application?.cvStorageKey) {
        await tx.application.update({
          where: { matchId },
          data: { cvStorageKey: null, cvSizeBytes: null },
        });
      }
      return application?.cvStorageKey ?? null;
    });
    if (storageKey) {
      try {
        await removeCv(config.cvStoragePath, storageKey);
      } catch (error) {
        request.log.error({ err: error }, "Match ended but local CV cleanup failed");
        throw new ApiError(500, "CLEANUP_PENDING", "The match ended, but local CV cleanup requires attention");
      }
    }
    return reply.status(204).send();
  });
}
