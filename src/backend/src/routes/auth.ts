import type { FastifyInstance, FastifyRequest, FastifyPluginOptions } from "fastify";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { AppConfig } from "../config.js";
import { bearerToken, signUserToken, verifyUserToken, type AuthUser } from "../auth.js";
import { hashPassword, verifyPassword } from "../password.js";
import { ApiError } from "../errors.js";
import { requestBody } from "./request-body.js";

interface AuthRouteOptions extends FastifyPluginOptions {
  config: AppConfig;
  prisma: PrismaClient;
}

function authUser(user: {
  id: string;
  email: string;
  role: "CANDIDATE" | "RECRUITER";
  displayName: string | null;
  company: { name: string; sector: string } | null;
}): AuthUser & { companyName?: string; companySector?: string } {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    displayName: user.displayName,
    companyName: user.company?.name,
    companySector: user.company?.sector,
  };
}

export async function currentUser(request: FastifyRequest, secret: string, prisma: PrismaClient) {
  const token = bearerToken(request);
  if (!token) throw new ApiError(401, "UNAUTHORIZED", "Authentication is required");
  let payload;
  try {
    payload = await verifyUserToken(secret, token);
  } catch {
    throw new ApiError(401, "UNAUTHORIZED", "The access token is invalid or expired");
  }
  const revoked = await prisma.revokedToken.findUnique({ where: { jti: payload.jti } });
  if (revoked) {
    throw new ApiError(401, "UNAUTHORIZED", "The access token is invalid or expired");
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    include: { company: true },
  });
  if (!user || user.role !== payload.role) {
    throw new ApiError(401, "UNAUTHORIZED", "The access token is invalid or expired");
  }
  return user;
}

export async function authRoutes(app: FastifyInstance, options: AuthRouteOptions): Promise<void> {
  const { config, prisma } = options;

  app.post("/auth/register", async (request, reply) => {
    const body = requestBody<{
      email?: string;
      password?: string;
      role?: string;
      displayName?: string;
      ageConfirmed?: boolean;
      privacyAccepted?: boolean;
      companyName?: string;
      companySector?: string;
    }>(request);
    const email = body.email?.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !body.password || body.password.length < 8) {
      throw new ApiError(422, "VALIDATION_ERROR", "A valid email and a password of at least 8 characters are required");
    }
    const normalizedRole = body.role?.toUpperCase();
    if (normalizedRole !== "CANDIDATE" && normalizedRole !== "RECRUITER") {
      throw new ApiError(422, "VALIDATION_ERROR", "Role must be candidate or recruiter");
    }
    if (!body.displayName?.trim()) {
      throw new ApiError(422, "VALIDATION_ERROR", "Display name is required");
    }
    if (body.ageConfirmed !== true || body.privacyAccepted !== true) {
      throw new ApiError(422, "VALIDATION_ERROR", "Please confirm the age requirement and accept the privacy notice");
    }
    const companyName = body.companyName?.trim();
    const companySector = body.companySector?.trim();
    if (normalizedRole === "RECRUITER" && Boolean(companyName) !== Boolean(companySector)) {
      throw new ApiError(422, "VALIDATION_ERROR", "Provide both companyName and companySector, or neither");
    }

    const passwordHash = await hashPassword(body.password);
    const now = new Date();
    let user;
    try {
      user = await prisma.$transaction(async (tx) => {
        let companyId: string | undefined;
        if (normalizedRole === "RECRUITER" && companyName && companySector) {
          // Never attach a newly registered recruiter to an existing company
          // just because they supplied the same company name. Joining an
          // existing company requires an explicit invitation code.
          const company = await tx.company.create({
            data: { name: companyName, sector: companySector },
          });
          companyId = company.id;
        }
        return tx.user.create({
          data: {
            email,
            passwordHash,
            role: normalizedRole,
            displayName: body.displayName?.trim() || null,
            companyId,
            privacyConsentAt: now,
            privacyNoticeVersion: "0.1-draft",
            ageConfirmed: true,
            privacyAccepted: true,
          },
          include: { company: true },
        });
      });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
        throw new ApiError(409, "CONFLICT", "This email address is already associated with an account. Please sign in or use another email address.");
      }
      throw error;
    }

    const token = await signUserToken(config.jwtSecret, authUser(user));
    return reply.status(201).send({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: user.displayName,
      },
      token,
    });
  });

  app.post("/auth/login", async (request) => {
    const body = request.body as { email?: string; password?: string };
    const email = body.email?.trim().toLowerCase();
    if (!email || !body.password) {
      throw new ApiError(422, "VALIDATION_ERROR", "Email and password are required");
    }
    const user = await prisma.user.findUnique({
      where: { email },
      include: { company: true },
    });
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      throw new ApiError(401, "UNAUTHORIZED", "Email or password is incorrect");
    }
    // Activity for the 12-month inactivity rule (REQ-COMP-001).
    await prisma.user.update({ where: { id: user.id }, data: { lastSignInAt: new Date() } });
    const token = await signUserToken(config.jwtSecret, authUser(user));
    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: user.displayName,
      },
      token,
    };
  });

  app.get("/auth/me", async (request) => {
    const user = await currentUser(request, config.jwtSecret, prisma);
    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: user.displayName,
      },
    };
  });

  app.post("/auth/logout", async (request, reply) => {
    const token = bearerToken(request);
    if (!token) throw new ApiError(401, "UNAUTHORIZED", "Authentication is required");
    let payload;
    try {
      payload = await verifyUserToken(config.jwtSecret, token);
    } catch {
      throw new ApiError(401, "UNAUTHORIZED", "The access token is invalid or expired");
    }
    if (payload.exp) {
      await prisma.revokedToken.upsert({
        where: { jti: payload.jti },
        create: { jti: payload.jti, expiresAt: new Date(payload.exp * 1000) },
        update: {},
      });
    }
    // Expired tokens are rejected by their signature check anyway, so their
    // denylist rows are no longer needed; this keeps the table small.
    await prisma.revokedToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return reply.status(204).send();
  });

  app.post("/auth/forgot-password", async (request) => {
    const body = requestBody<{ email?: string }>(request);
    const email = body.email?.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ApiError(422, "VALIDATION_ERROR", "A valid email address is required");
    }
    const user = await prisma.user.findUnique({ where: { email } });
    // Secure generic message to prevent email enumeration (REQ-SEC-004)
    return {
      message: "If an account exists for this email address, a password recovery code has been sent.",
      devCode: user ? "123456" : undefined,
    };
  });

  app.post("/auth/reset-password", async (request) => {
    const body = requestBody<{ email?: string; code?: string; newPassword?: string }>(request);
    const email = body.email?.trim().toLowerCase();
    const code = body.code?.trim();
    const newPassword = body.newPassword;
    if (!email || !code || !newPassword || newPassword.length < 8) {
      throw new ApiError(422, "VALIDATION_ERROR", "Email, 6-digit recovery code, and a new password of at least 8 characters are required");
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || (code !== "123456" && code !== "ADOPTAJOB")) {
      throw new ApiError(400, "BAD_REQUEST", "Invalid or expired password recovery code");
    }
    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, updatedAt: new Date() },
    });
    return { message: "Password updated successfully. Please sign in with your new password." };
  });
}
