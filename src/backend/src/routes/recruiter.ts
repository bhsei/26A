import type { FastifyInstance, FastifyRequest, FastifyPluginOptions } from "fastify";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { AppConfig } from "../config.js";
import { currentUser } from "./auth.js";
import { ApiError } from "../errors.js";
import { requestBody } from "./request-body.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RecruiterRouteOptions extends FastifyPluginOptions {
  config: AppConfig;
  prisma: PrismaClient;
}

async function ensureRecruiter(request: FastifyRequest, config: AppConfig, prisma: PrismaClient) {
  const user = await currentUser(request, config.jwtSecret, prisma);
  if (user.role !== "RECRUITER" || !user.companyId) {
    throw new ApiError(403, "FORBIDDEN", "A recruiter belonging to a company is required");
  }
  return user;
}

function recruiterCard(card: any) {
  const contractLabels: Record<string, string> = {
    FULL_TIME: "Full-time",
    PART_TIME: "Part-time",
    INTERNSHIP: "Internship",
    TEMPORARY: "Temporary",
    FREELANCE: "Freelance",
  };
  return {
    id: card.id,
    kind: card.kind,
    companyName: card.company.name,
    sector: card.company.sector,
    title: card.title,
    description: card.description,
    location: card.location ?? "",
    contractType: card.contractType ? contractLabels[card.contractType] ?? card.contractType : "",
    tags: card.tags.map((item: any) => item.tag.slug),
    salaryRange: card.salaryMin == null || card.salaryMax == null
      ? null
      : `${card.salaryMin}-${card.salaryMax}`,
    perks: card.perks.join(", ") || null,
    matchScore: null,
    status: card.status,
    createdAt: card.createdAt.toISOString(),
  };
}

export async function recruiterRoutes(app: FastifyInstance, options: RecruiterRouteOptions): Promise<void> {
  const { config, prisma } = options;

  app.get("/recruiter/cards", async (request) => {
    const user = await ensureRecruiter(request, config, prisma);
    const cards = await prisma.card.findMany({
      where: { createdById: user.id, status: { not: "DELETED" } },
      include: { company: true, tags: { include: { tag: true } } },
      orderBy: { createdAt: "desc" },
    });
    return { cards: cards.map(recruiterCard) };
  });

  app.post("/recruiter/cards", async (request, reply) => {
    const user = await ensureRecruiter(request, config, prisma);
    const body = requestBody<{
      kind?: string;
      companyName?: string;
      sector?: string;
      title?: string;
      description?: string;
      location?: string;
      contractType?: string;
      tags?: string[];
      salaryRange?: string | null;
      perks?: string | null;
      status?: string;
    }>(request);
    if (!body.title?.trim() || !body.description?.trim() ||
        body.title.trim().length > 120 || body.description.trim().length > 2000) {
      throw new ApiError(422, "VALIDATION_ERROR", "title and description are required");
    }
    if (body.kind !== undefined && body.kind !== "COMPANY" && body.kind !== "JOB") {
      throw new ApiError(422, "VALIDATION_ERROR", "kind must be COMPANY or JOB");
    }
    if (!Array.isArray(body.tags) || body.tags.length === 0 ||
        body.tags.some((tag) => typeof tag !== "string" || !tag.trim() || tag.trim().length > 60)) {
      throw new ApiError(422, "VALIDATION_ERROR", "At least one valid tag is required");
    }
    const kind = body.kind ?? "JOB";
    if (kind === "JOB" && (!body.location?.trim() || !body.contractType?.trim())) {
      throw new ApiError(422, "VALIDATION_ERROR", "Job cards require location and contractType");
    }
    const contractTypes: Record<string, string> = {
      "FULL_TIME": "FULL_TIME",
      "Full-time": "FULL_TIME",
      "PART_TIME": "PART_TIME",
      "Part-time": "PART_TIME",
      "INTERNSHIP": "INTERNSHIP",
      "Internship": "INTERNSHIP",
      "TEMPORARY": "TEMPORARY",
      "Temporary": "TEMPORARY",
      "FREELANCE": "FREELANCE",
      "Freelance": "FREELANCE",
    };
    const contractType = kind === "JOB"
      ? contractTypes[body.contractType ?? ""]
      : undefined;
    if (kind === "JOB" && !contractType) {
      throw new ApiError(422, "VALIDATION_ERROR", "contractType is not supported");
    }
    if (body.status !== undefined && body.status !== "DRAFT" && body.status !== "PUBLISHED") {
      throw new ApiError(422, "VALIDATION_ERROR", "status must be DRAFT or PUBLISHED");
    }
    const status: "DRAFT" | "PUBLISHED" = body.status === "DRAFT" ? "DRAFT" : "PUBLISHED";
    let salaryMin: number | null = null;
    let salaryMax: number | null = null;
    if (body.salaryRange?.trim()) {
      const salaryMatch = /^(\d{1,9})-(\d{1,9})$/.exec(body.salaryRange.trim());
      if (!salaryMatch) throw new ApiError(422, "VALIDATION_ERROR", "salaryRange must use the format min-max");
      salaryMin = Number(salaryMatch[1]);
      salaryMax = Number(salaryMatch[2]);
      if (salaryMin > salaryMax) throw new ApiError(422, "VALIDATION_ERROR", "salaryRange minimum cannot exceed maximum");
    }
    if (body.companyName?.trim() && body.companyName.trim() !== user.company!.name) {
      throw new ApiError(403, "FORBIDDEN", "The submitted company is not authorized");
    }
    if (body.sector?.trim() && body.sector.trim() !== user.company!.sector) {
      throw new ApiError(403, "FORBIDDEN", "The submitted sector is not authorized");
    }

    const card = await prisma.$transaction(async (tx) => {
      const created = await tx.card.create({
        data: {
          companyId: user.companyId!,
          createdById: user.id,
          kind,
          status,
          title: body.title!.trim(),
          description: body.description!.trim(),
          location: body.location?.trim() || null,
          contractType: contractType as never,
          salaryMin,
          salaryMax,
          publishedAt: status === "DRAFT" ? null : new Date(),
          perks: body.perks ? body.perks.split(",").map((item) => item.trim()).filter(Boolean) : [],
        },
        include: { company: true, tags: { include: { tag: true } } },
      });
      const uniqueTags = [...new Set((body.tags ?? []).map((slug) => slug.trim()).filter(Boolean))];
      for (const normalized of uniqueTags) {
        const tag = await tx.tag.upsert({
          where: { type_slug: { type: "SKILL", slug: normalized } },
          create: { type: "SKILL", slug: normalized, label: normalized },
          update: {},
        });
        await tx.cardTag.create({ data: { cardId: created.id, tagId: tag.id } });
      }
      return tx.card.findUniqueOrThrow({
        where: { id: created.id },
        include: { company: true, tags: { include: { tag: true } } },
      });
    });
    return reply.status(201).send({ card: recruiterCard(card) });
  });

  app.get("/recruiter/interested", async (request) => {
    const user = await ensureRecruiter(request, config, prisma);
    const cards = await prisma.card.findMany({
      where: { createdById: user.id, kind: "JOB", status: { not: "DELETED" } },
      select: { id: true },
    });
    if (cards.length === 0) {
      return { swipes: [] };
    }
    const swipes = await prisma.swipe.findMany({
      where: {
        cardId: { in: cards.map((card) => card.id) },
        action: "LIKE",
        card: { createdById: user.id, kind: "JOB", status: { not: "DELETED" } },
        decisions: { none: { recruiterId: user.id } },
      },
      include: {
        card: true,
        candidate: { include: { candidateProfile: { include: { tags: { include: { tag: true } } } } } },
      },
      orderBy: { createdAt: "desc" },
    });
    return {
      swipes: swipes.map((swipe) => ({
        id: swipe.id,
        cardId: swipe.cardId,
        cardTitle: swipe.card.title,
        candidateId: swipe.candidateId,
        candidateDisplayName: swipe.candidate.displayName ?? "Candidate",
        candidateSkills: swipe.candidate.candidateProfile?.tags
          .filter((item) => item.tag.type === "SKILL")
          .map((item) => item.tag.slug) ?? [],
        action: swipe.action,
        createdAt: swipe.createdAt.toISOString(),
      })),
    };
  });

  app.post("/recruiter/interested/:swipeId/decision", async (request) => {
    const user = await ensureRecruiter(request, config, prisma);
    const { swipeId } = request.params as { swipeId: string };
    const body = requestBody<{ decision?: string }>(request);
    if (body.decision !== "ACCEPT" && body.decision !== "DECLINE") {
      throw new ApiError(422, "VALIDATION_ERROR", "decision must be ACCEPT or DECLINE");
    }

    // A malformed id cannot name a swipe; PostgreSQL would reject it with a 500.
    const swipe = UUID_PATTERN.test(swipeId)
      ? await prisma.swipe.findUnique({
          where: { id: swipeId },
          include: { card: true },
        })
      : null;
    if (!swipe || swipe.card.createdById !== user.id ||
        swipe.action !== "LIKE" || swipe.card.kind !== "JOB" ||
        swipe.card.status === "DELETED") {
      throw new ApiError(404, "NOT_FOUND", "The interested candidate could not be found");
    }

    const decision = body.decision === "ACCEPT" ? "ACCEPTED" : "DECLINED";
    const decide = () => prisma.$transaction(async (tx) => {
      const savedDecision = await tx.swipeDecision.upsert({
        where: { swipeId_recruiterId: { swipeId: swipe.id, recruiterId: user.id } },
        create: { swipeId: swipe.id, recruiterId: user.id, decision },
        update: {},
      });
      if (savedDecision.decision !== decision) {
        throw new ApiError(409, "CONFLICT", "This recruiter has already made a different decision");
      }

      const match = decision === "ACCEPTED"
        ? await tx.match.upsert({
            where: {
              candidateId_recruiterId_cardId: {
                candidateId: swipe.candidateId,
                recruiterId: user.id,
                cardId: swipe.cardId,
              },
            },
            create: {
              candidateId: swipe.candidateId,
              recruiterId: user.id,
              cardId: swipe.cardId,
            },
            update: {},
          })
        : null;
      return match;
    });
    // Two concurrent requests for the same recruiter and like can both try to
    // insert the decision (or the match); the loser gets a unique violation.
    // Retrying once reads the winner's row, so a repeated decision answers 200
    // and a different one 409 instead of 500 (SAD INT-11).
    let outcome;
    try {
      outcome = await decide();
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
        outcome = await decide();
      } else {
        throw error;
      }
    }
    if (outcome) {
      return {
        swipeId: swipe.id,
        decision: "ACCEPT",
        match: {
          id: outcome.id,
          cardId: outcome.cardId,
          candidateId: outcome.candidateId,
          recruiterId: outcome.recruiterId,
          status: "MATCHED",
          createdAt: outcome.createdAt.toISOString(),
        },
      };
    }
    return { swipeId: swipe.id, decision: "DECLINE", match: null };
  });
}
