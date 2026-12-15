import type { FastifyInstance, FastifyPluginOptions } from "fastify";
import type { PrismaClient } from "../../node_modules/.generated/prisma/client.js";
import type { AppConfig } from "../config.js";
import { currentUser } from "./auth.js";
import { ApiError } from "../errors.js";
import { requestBody } from "./request-body.js";

interface ReportRouteOptions extends FastifyPluginOptions {
  config: AppConfig;
  prisma: PrismaClient;
}

export async function reportRoutes(app: FastifyInstance, options: ReportRouteOptions): Promise<void> {
  const { config, prisma } = options;

  app.post("/reports", async (request, reply) => {
    const user = await currentUser(request, config.jwtSecret, prisma);
    const body = requestBody<{ targetType?: string; targetId?: string; reason?: string }>(request);
    if (!["CARD", "USER", "MESSAGE"].includes(body.targetType ?? "") ||
        !body.targetId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.targetId)) {
      throw new ApiError(422, "VALIDATION_ERROR", "A valid targetType and targetId are required");
    }
    const reason = body.reason?.trim();
    if (!reason || reason.length > 500) {
      throw new ApiError(422, "VALIDATION_ERROR", "reason must contain 1 to 500 characters");
    }
    const targetType = body.targetType as "CARD" | "USER" | "MESSAGE";
    if (targetType === "CARD") {
      const card = await prisma.card.findUnique({ where: { id: body.targetId }, select: { id: true, status: true } });
      if (!card || card.status === "DELETED") throw new ApiError(404, "NOT_FOUND", "The reported card was not found");
    } else if (targetType === "USER") {
      if (body.targetId === user.id) throw new ApiError(422, "VALIDATION_ERROR", "Users cannot report their own account");
      const reportedUser = await prisma.user.findUnique({ where: { id: body.targetId }, select: { id: true } });
      if (!reportedUser) throw new ApiError(404, "NOT_FOUND", "The reported user was not found");
    } else {
      const message = await prisma.message.findUnique({
        where: { id: body.targetId },
        include: { match: true },
      });
      if (!message || message.senderId === user.id ||
          (message.match.candidateId !== user.id && message.match.recruiterId !== user.id)) {
        throw new ApiError(404, "NOT_FOUND", "The reported message was not found");
      }
    }
    const report = await prisma.report.create({
      data: { reporterId: user.id, targetType, targetId: body.targetId, reason },
      select: { id: true, targetType: true, createdAt: true },
    });
    return reply.status(201).send({
      report: { id: report.id, targetType: report.targetType, createdAt: report.createdAt.toISOString() },
    });
  });
}
