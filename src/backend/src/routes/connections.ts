import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyPluginOptions, FastifyRequest } from "fastify";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { AppConfig } from "../config.js";
import { currentUser } from "./auth.js";
import { ApiError } from "../errors.js";
import { requestBody } from "./request-body.js";

interface ConnectionRouteOptions extends FastifyPluginOptions {
  config: AppConfig;
  prisma: PrismaClient;
}

async function recruiterAccount(request: FastifyRequest, config: AppConfig, prisma: PrismaClient) {
  const user = await currentUser(request, config.jwtSecret, prisma);
  if (user.role !== "RECRUITER") throw new ApiError(403, "FORBIDDEN", "Recruiter access is required");
  return user;
}

async function recruiterWithCompany(request: FastifyRequest, config: AppConfig, prisma: PrismaClient) {
  const user = await recruiterAccount(request, config, prisma);
  const companyId = user.companyId;
  if (!companyId) throw new ApiError(409, "CONFLICT", "Create or join a company before using recruiter features");
  return { ...user, companyId };
}

export async function connectionRoutes(app: FastifyInstance, options: ConnectionRouteOptions): Promise<void> {
  const { config, prisma } = options;

  app.get("/recruiter/company", async (request) => {
    const user = await recruiterAccount(request, config, prisma);
    if (!user.companyId) {
      return { company: null };
    }
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
      select: { id: true, name: true, sector: true },
    });
    return { company };
  });

  app.post("/recruiter/company", async (request, reply) => {
    const user = await recruiterAccount(request, config, prisma);
    if (user.companyId) throw new ApiError(409, "CONFLICT", "The recruiter already belongs to a company");
    const body = requestBody<{ name?: string; sector?: string }>(request);
    const name = body.name?.trim();
    const sector = body.sector?.trim();
    if (!name || !sector) {
      throw new ApiError(422, "VALIDATION_ERROR", "Company name and sector are required");
    }

    const company = await prisma.$transaction(async (tx) => {
      const created = await tx.company.create({ data: { name, sector } });
      await tx.user.update({ where: { id: user.id }, data: { companyId: created.id } });
      return created;
    });
    return reply.status(201).send({ company: { id: company.id, name: company.name, sector: company.sector } });
  });

  app.post("/recruiter/company/invitations", async (request, reply) => {
    const user = await recruiterWithCompany(request, config, prisma);
    const code = randomBytes(16).toString("hex");
    const invitation = await prisma.invitationCode.create({
      data: { companyId: user.companyId!, createdById: user.id, code },
      select: { id: true, companyId: true, createdAt: true },
    });
    return reply.status(201).send({
      invitation: { id: invitation.id, companyId: invitation.companyId, code, createdAt: invitation.createdAt },
    });
  });

  app.post("/recruiter/company/join", async (request) => {
    const user = await recruiterAccount(request, config, prisma);
    if (user.companyId) throw new ApiError(409, "CONFLICT", "The recruiter already belongs to a company");
    const code = requestBody<{ invitationCode?: string }>(request).invitationCode?.trim();
    if (!code || !/^[0-9a-f]{32}$/i.test(code)) {
      throw new ApiError(422, "VALIDATION_ERROR", "A valid invitationCode is required");
    }

    const joined = await prisma.$transaction(async (tx) => {
      const invitation = await tx.invitationCode.findUnique({ where: { code } });
      if (!invitation || invitation.usedAt) {
        throw new ApiError(404, "NOT_FOUND", "The invitation code is invalid or has already been used");
      }
      const claim = await tx.invitationCode.updateMany({
        where: { id: invitation.id, usedAt: null },
        data: { usedAt: new Date(), usedById: user.id },
      });
      if (claim.count !== 1) {
        throw new ApiError(404, "NOT_FOUND", "The invitation code is invalid or has already been used");
      }
      const membership = await tx.user.updateMany({
        where: { id: user.id, companyId: null, role: "RECRUITER" },
        data: { companyId: invitation.companyId },
      });
      if (membership.count !== 1) {
        throw new ApiError(409, "CONFLICT", "The recruiter already belongs to a company");
      }
      return tx.company.findUniqueOrThrow({ where: { id: invitation.companyId } });
    });
    return {
      company: { id: joined.id, name: joined.name, sector: joined.sector },
    };
  });

  app.get("/recruiter/notifications", async (request) => {
    const user = await recruiterWithCompany(request, config, prisma);
    const readAt = new Date();
    const swipes = await prisma.swipe.findMany({
      where: {
        action: "LIKE",
        createdAt: user.interestsSeenAt ? { gt: user.interestsSeenAt, lte: readAt } : { lte: readAt },
        card: { createdById: user.id, kind: "JOB", status: { not: "DELETED" } },
        decisions: { none: { recruiterId: user.id } },
      },
      include: { card: { select: { title: true } } },
    });
    await prisma.user.update({ where: { id: user.id }, data: { interestsSeenAt: readAt } });

    const byCard = new Map<string, { cardId: string; cardTitle: string; newLikes: number }>();
    for (const swipe of swipes) {
      const item = byCard.get(swipe.cardId) ?? {
        cardId: swipe.cardId,
        cardTitle: swipe.card.title,
        newLikes: 0,
      };
      item.newLikes++;
      byCard.set(swipe.cardId, item);
    }
    return {
      notifications: [...byCard.values()],
      unreadCount: swipes.length,
      checkedAt: readAt.toISOString(),
    };
  });
}
