import type { FastifyInstance, FastifyPluginOptions, FastifyRequest } from "fastify";
import type { PrismaClient } from "../../node_modules/.generated/prisma/client.js";
import type { AppConfig } from "../config.js";
import { readCv, removeCv, storeCv } from "../cv-storage.js";
import { currentUser } from "./auth.js";
import { ApiError } from "../errors.js";
import { requestBody } from "./request-body.js";

const MAX_CV_BYTES = 5 * 1024 * 1024;
const PDF_SIGNATURE = Buffer.from("%PDF-");

interface ApplicationRouteOptions extends FastifyPluginOptions {
  config: AppConfig;
  prisma: PrismaClient;
}

function matchId(request: FastifyRequest): string {
  const id = (request.params as { matchId?: string }).matchId;
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new ApiError(400, "BAD_REQUEST", "matchId must be a UUID");
  }
  return id;
}

export async function applicationRoutes(app: FastifyInstance, options: ApplicationRouteOptions): Promise<void> {
  const { config, prisma } = options;

  app.post("/matches/:matchId/application", async (request, reply) => {
    const id = matchId(request);
    const user = await currentUser(request, config.jwtSecret, prisma);
    if (user.role !== "CANDIDATE") throw new ApiError(403, "FORBIDDEN", "Only candidates can apply");
    const match = await prisma.match.findUnique({ where: { id }, include: { card: true } });
    if (!match || match.candidateId !== user.id) throw new ApiError(404, "NOT_FOUND", "The match was not found");
    if (match.endedAt) throw new ApiError(409, "CONFLICT", "The match is closed");
    if (match.card.kind !== "JOB") throw new ApiError(409, "CONFLICT", "Applications are only available for Job Cards");
    if (await prisma.application.findUnique({ where: { matchId: id } })) {
      throw new ApiError(409, "CONFLICT", "An application already exists for this match");
    }

    let message: string | undefined;
    let cvBytes: Buffer | undefined;
    if (request.isMultipart()) {
      try {
        for await (const part of request.parts({
          limits: { fileSize: MAX_CV_BYTES, files: 1, fields: 1, parts: 2 },
        })) {
          if (part.type === "file") {
            if (part.fieldname !== "cv" || part.mimetype !== "application/pdf") {
              throw new ApiError(422, "VALIDATION_ERROR", "cv must be a PDF file");
            }
            cvBytes = await part.toBuffer();
            if (part.file.truncated || cvBytes.length > MAX_CV_BYTES) {
              throw new ApiError(413, "PAYLOAD_TOO_LARGE", "CV files must not exceed 5 MB");
            }
          } else if (part.fieldname === "message" && typeof part.value === "string") {
            message = part.value;
          } else {
            throw new ApiError(422, "VALIDATION_ERROR", "Only message and cv fields are accepted");
          }
        }
      } catch (error) {
        if (error instanceof app.multipartErrors.RequestFileTooLargeError) {
          throw new ApiError(413, "PAYLOAD_TOO_LARGE", "CV files must not exceed 5 MB");
        }
        throw error;
      }
    } else {
      const body = requestBody<{ message?: string }>(request);
      message = body.message;
    }
    message = message?.trim();
    if (!message || message.length > 2000) {
      throw new ApiError(422, "VALIDATION_ERROR", "message must contain 1 to 2000 characters");
    }
    if (cvBytes) {
      if (!config.cvUploadsEnabled) {
        throw new ApiError(503, "SERVICE_UNAVAILABLE", "CV uploads are disabled on this server");
      }
      if (cvBytes.length < PDF_SIGNATURE.length || !cvBytes.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)) {
        throw new ApiError(422, "VALIDATION_ERROR", "The uploaded file does not contain a PDF signature");
      }
    }

    const storageKey = cvBytes ? await storeCv(config.cvStoragePath, cvBytes) : null;
    try {
      const application = await prisma.application.create({
        data: {
          matchId: id,
          message,
          cvStorageKey: storageKey,
          cvSizeBytes: cvBytes?.length ?? null,
        },
        select: { id: true, matchId: true, message: true, cvSizeBytes: true, createdAt: true },
      });
      return reply.status(201).send({
        application: {
          ...application,
          createdAt: application.createdAt.toISOString(),
          cvAvailable: storageKey !== null,
        },
      });
    } catch (error) {
      if (storageKey) {
        try {
          await removeCv(config.cvStoragePath, storageKey);
        } catch (cleanupError) {
          request.log.error({ err: cleanupError }, "Unable to remove an orphaned CV after application creation failed");
        }
      }
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
        throw new ApiError(409, "CONFLICT", "An application already exists for this match");
      }
      throw error;
    }
  });

  app.get("/matches/:matchId/application", async (request) => {
    const id = matchId(request);
    const user = await currentUser(request, config.jwtSecret, prisma);
    if (user.role !== "RECRUITER") throw new ApiError(403, "FORBIDDEN", "Only the recruiter can view this application");
    const match = await prisma.match.findUnique({ where: { id } });
    if (!match || match.recruiterId !== user.id) throw new ApiError(404, "NOT_FOUND", "The application was not found");
    const application = await prisma.application.findUnique({
      where: { matchId: id },
      select: { id: true, matchId: true, message: true, cvSizeBytes: true, createdAt: true, cvStorageKey: true },
    });
    if (!application) throw new ApiError(404, "NOT_FOUND", "The application was not found");
    return {
      application: {
        id: application.id,
        matchId: application.matchId,
        message: application.message,
        cvSizeBytes: application.cvSizeBytes,
        cvAvailable: application.cvStorageKey !== null,
        createdAt: application.createdAt.toISOString(),
      },
    };
  });

  app.get("/matches/:matchId/application/cv", async (request, reply) => {
    const id = matchId(request);
    const user = await currentUser(request, config.jwtSecret, prisma);
    if (user.role !== "RECRUITER") throw new ApiError(403, "FORBIDDEN", "Only the recruiter can download this CV");
    const match = await prisma.match.findUnique({ where: { id } });
    if (!match || match.recruiterId !== user.id) throw new ApiError(404, "NOT_FOUND", "The CV was not found");
    const application = await prisma.application.findUnique({
      where: { matchId: id },
      select: { cvStorageKey: true },
    });
    if (!application?.cvStorageKey) throw new ApiError(404, "NOT_FOUND", "The CV was not found");
    const bytes = await readCv(config.cvStoragePath, application.cvStorageKey);
    return reply
      .type("application/pdf")
      .header("Content-Disposition", 'attachment; filename="application.pdf"')
      .send(bytes);
  });
}
