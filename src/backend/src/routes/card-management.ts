import type { FastifyInstance, FastifyPluginOptions, FastifyRequest } from "fastify";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { AppConfig } from "../config.js";
import { currentUser } from "./auth.js";
import { ApiError } from "../errors.js";
import { requestBody } from "./request-body.js";

interface CardManagementOptions extends FastifyPluginOptions {
  config: AppConfig;
  prisma: PrismaClient;
}

async function recruiter(request: FastifyRequest, config: AppConfig, prisma: PrismaClient) {
  const user = await currentUser(request, config.jwtSecret, prisma);
  const companyId = user.companyId;
  if (user.role !== "RECRUITER" || !companyId) {
    throw new ApiError(403, "FORBIDDEN", "A recruiter belonging to a company is required");
  }
  return { ...user, companyId };
}

const CONTRACT_TYPES: Record<string, "FULL_TIME" | "PART_TIME" | "INTERNSHIP" | "TEMPORARY" | "FREELANCE"> = {
  FULL_TIME: "FULL_TIME",
  "Full-time": "FULL_TIME",
  PART_TIME: "PART_TIME",
  "Part-time": "PART_TIME",
  INTERNSHIP: "INTERNSHIP",
  Internship: "INTERNSHIP",
  TEMPORARY: "TEMPORARY",
  Temporary: "TEMPORARY",
  FREELANCE: "FREELANCE",
  Freelance: "FREELANCE",
};

function cardId(request: FastifyRequest): string {
  const id = (request.params as { cardId?: string }).cardId;
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new ApiError(400, "BAD_REQUEST", "cardId must be a UUID");
  }
  return id;
}

function parseSalaryRange(value: string | null | undefined): { salaryMin?: number | null; salaryMax?: number | null } {
  if (value === undefined) return {};
  if (value === null || value.trim() === "") return { salaryMin: null, salaryMax: null };
  const match = /^(\d{1,9})-(\d{1,9})$/.exec(value.trim());
  if (!match) throw new ApiError(422, "VALIDATION_ERROR", "salaryRange must use the format min-max");
  const salaryMin = Number(match[1]);
  const salaryMax = Number(match[2]);
  if (salaryMin > salaryMax) throw new ApiError(422, "VALIDATION_ERROR", "salaryRange minimum cannot exceed maximum");
  return { salaryMin, salaryMax };
}

export async function cardManagementRoutes(app: FastifyInstance, options: CardManagementOptions): Promise<void> {
  const { config, prisma } = options;

  app.patch("/recruiter/cards/:cardId", async (request) => {
    const user = await recruiter(request, config, prisma);
    const id = cardId(request);
    const body = requestBody<{
      title?: string;
      description?: string;
      location?: string | null;
      contractType?: string | null;
      tags?: string[];
      salaryRange?: string | null;
      perks?: string | string[] | null;
    }>(request);
    const existing = await prisma.card.findFirst({
      where: { id, createdById: user.id, status: { not: "DELETED" } },
      include: { company: true },
    });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "The card was not found");
    const existingTags = await prisma.cardTag.findMany({
      where: { cardId: id },
      include: { tag: true },
    });

    const contractType = body.contractType === undefined
      ? undefined
      : body.contractType === null || body.contractType === ""
        ? null
        : CONTRACT_TYPES[body.contractType];
    if (body.contractType && !contractType) {
      throw new ApiError(422, "VALIDATION_ERROR", "contractType is not supported");
    }
    if (body.tags !== undefined && (!Array.isArray(body.tags) ||
        body.tags.some((tag) => typeof tag !== "string" || tag.trim().length > 60))) {
      throw new ApiError(422, "VALIDATION_ERROR", "tags must be an array of strings");
    }
    if (body.perks !== undefined && body.perks !== null &&
        typeof body.perks !== "string" &&
        (!Array.isArray(body.perks) || body.perks.some((perk) => typeof perk !== "string"))) {
      throw new ApiError(422, "VALIDATION_ERROR", "perks must be a string or an array of strings");
    }
    const salary = parseSalaryRange(body.salaryRange);
    const tags = body.tags?.map((tag) => tag.trim()).filter(Boolean);
    const perks = body.perks === undefined
      ? undefined
      : body.perks === null
        ? []
        : (Array.isArray(body.perks) ? body.perks : body.perks.split(","))
          .map((item) => item.trim()).filter(Boolean);
    const title = body.title === undefined ? existing.title : body.title.trim();
    const description = body.description === undefined ? existing.description : body.description.trim();
    const location = body.location === undefined ? existing.location : body.location?.trim() || null;
    const effectiveContract = contractType === undefined ? existing.contractType : contractType;
    const effectiveTags = tags === undefined
      ? existingTags.map(({ tag }) => tag.slug)
      : [...new Set(tags)];
    if (!title || title.length > 120 || !description || description.length > 2000) {
      throw new ApiError(422, "VALIDATION_ERROR", "title and description cannot be empty");
    }
    if ((existing.kind === "JOB" && (!location || !effectiveContract)) || effectiveTags.length === 0) {
      throw new ApiError(422, "VALIDATION_ERROR", "Job cards require location, contractType and at least one tag");
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.card.update({
        where: { id },
        data: {
          title,
          description,
          location,
          contractType: effectiveContract,
          ...salary,
          ...(perks === undefined ? {} : { perks }),
        },
      });
      if (tags !== undefined) {
        await tx.cardTag.deleteMany({ where: { cardId: id } });
        for (const slug of effectiveTags) {
          const tag = await tx.tag.upsert({
            where: { type_slug: { type: "SKILL", slug } },
            create: { type: "SKILL", slug, label: slug },
            update: {},
          });
          await tx.cardTag.create({ data: { cardId: id, tagId: tag.id } });
        }
      }
      return tx.card.findUniqueOrThrow({
        where: { id },
        include: { company: true },
      });
    });
    const updatedTags = await prisma.cardTag.findMany({
      where: { cardId: id },
      include: { tag: true },
    });
    const contractLabels: Record<string, string> = {
      FULL_TIME: "Full-time",
      PART_TIME: "Part-time",
      INTERNSHIP: "Internship",
      TEMPORARY: "Temporary",
      FREELANCE: "Freelance",
    };
    return {
      card: {
        id: updated.id,
        kind: updated.kind,
        companyName: updated.company.name,
        sector: updated.company.sector,
        title: updated.title,
        description: updated.description,
        location: updated.location ?? "",
        contractType: updated.contractType ? contractLabels[updated.contractType] ?? updated.contractType : "",
        tags: updatedTags.map(({ tag }) => tag.slug),
        salaryRange: updated.salaryMin == null || updated.salaryMax == null
          ? null
          : `${updated.salaryMin}-${updated.salaryMax}`,
        perks: updated.perks.join(", ") || null,
        status: updated.status,
        published: updated.status === "PUBLISHED",
        createdAt: updated.createdAt.toISOString(),
      },
    };
  });

  app.post("/recruiter/cards/:cardId/publish", async (request) => {
    const user = await recruiter(request, config, prisma);
    const id = cardId(request);
    const card = await prisma.card.findFirst({
      where: { id, createdById: user.id },
    });
    if (!card || card.status === "DELETED") throw new ApiError(404, "NOT_FOUND", "The card was not found");
    const tagCount = await prisma.cardTag.count({ where: { cardId: id } });
    if (!card.title.trim() || !card.description.trim() || tagCount === 0 ||
        (card.kind === "JOB" && (!card.location || !card.contractType))) {
      throw new ApiError(422, "VALIDATION_ERROR", "Job cards require location, contractType and at least one tag");
    }
    if (card.status !== "PUBLISHED") {
      await prisma.card.update({
        where: { id },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      });
    }
    return { cardId: id, status: "PUBLISHED" };
  });

  app.post("/recruiter/cards/:cardId/unpublish", async (request) => {
    const user = await recruiter(request, config, prisma);
    const id = cardId(request);
    const card = await prisma.card.findFirst({ where: { id, createdById: user.id } });
    if (!card || card.status === "DELETED") throw new ApiError(404, "NOT_FOUND", "The card was not found");
    await prisma.card.update({ where: { id }, data: { status: "UNPUBLISHED" } });
    return { cardId: id, status: "UNPUBLISHED" };
  });

  app.delete("/recruiter/cards/:cardId", async (request, reply) => {
    const user = await recruiter(request, config, prisma);
    const id = cardId(request);
    const card = await prisma.card.findFirst({ where: { id, createdById: user.id } });
    if (!card || card.status === "DELETED") throw new ApiError(404, "NOT_FOUND", "The card was not found");
    await prisma.card.update({ where: { id }, data: { status: "DELETED" } });
    return reply.status(204).send();
  });
}
