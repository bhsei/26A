import Fastify from "fastify";
import { registerErrorHandler } from "./errors.js";
import { registerRequestId } from "./request-id.js";
import { authRoutes } from "./routes/auth.js";
import { feedRoutes } from "./routes/feed.js";
import { healthRoutes } from "./routes/health.js";
import { createDatabase } from "./database.js";
import type { PrismaClient } from "./generated/prisma/client.js";
import { loadConfig, type AppConfig } from "./config.js";
import { candidateRoutes } from "./routes/candidate.js";
import { recruiterRoutes } from "./routes/recruiter.js";
import { matchRoutes } from "./routes/matches.js";
import multipart from "@fastify/multipart";
import { accountRoutes } from "./routes/account.js";
import { connectionRoutes } from "./routes/connections.js";
import { applicationRoutes } from "./routes/applications.js";
import { reportRoutes } from "./routes/reports.js";
import { cardManagementRoutes } from "./routes/card-management.js";
import { chatRoutes } from "./routes/chat.js";
import { scheduleRetentionCleanup } from "./retention.js";

export interface AppDependencies {
  config: AppConfig;
  prisma: PrismaClient;
}

export function buildApp(overrides?: Partial<AppDependencies>) {
  let config = overrides?.config;
  if (!config) {
    try {
      config = loadConfig();
    } catch (error) {
      if (process.env.NODE_ENV !== "test") throw error;
      config = {
        host: "127.0.0.1",
        port: 3000,
        nodeEnv: "test",
        databaseUrl: "postgresql://adoptajob:local-only@localhost:5432/adoptajob",
        jwtSecret: "test-secret-at-least-32-characters",
        matchingUrl: "http://localhost:4000",
        matchingTimeoutMs: 1000,
        matchingApiKey: "test-matching-api-key",
        cvStoragePath: "./.data/cvs",
        cvUploadsEnabled: false,
      };
    }
  }
  const prisma = overrides?.prisma ?? createDatabase(config.databaseUrl);
  const app = Fastify({
    logger: {
      redact: ["req.headers.authorization", "req.headers.cookie"],
    },
  });

  registerRequestId(app);
  registerErrorHandler(app);
  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("Cache-Control", "no-store");
    return payload;
  });
  app.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1, parts: 2 },
  });
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    try {
      const json = body && (body as string).trim().length > 0 ? JSON.parse(body as string) : {};
      done(null, json);
    } catch (err: any) {
      err.statusCode = 400;
      done(err, undefined);
    }
  });
  app.addContentTypeParser('*', (_req, _payload, done) => {
    done(null, null);
  });
  app.register(async (instance) => healthRoutes(instance, {
    prisma,
    matchingUrl: config.matchingUrl,
    matchingTimeoutMs: config.matchingTimeoutMs,
  }));
  app.register(async (instance) => authRoutes(instance, { config, prisma }));
  app.register(async (instance) => feedRoutes(instance, { config, prisma }));
  app.register(async (instance) => candidateRoutes(instance, { config, prisma }));
  app.register(async (instance) => recruiterRoutes(instance, { config, prisma }));
  app.register(async (instance) => matchRoutes(instance, { config, prisma }));
  app.register(async (instance) => accountRoutes(instance, { config, prisma }));
  app.register(async (instance) => connectionRoutes(instance, { config, prisma }));
  app.register(async (instance) => cardManagementRoutes(instance, { config, prisma }));
  app.register(async (instance) => applicationRoutes(instance, { config, prisma }));
  app.register(async (instance) => reportRoutes(instance, { config, prisma }));
  app.register(async (instance) => chatRoutes(instance, { config, prisma }));

  // Retention cleanup (REQ-COMP-001): inactive accounts, CVs of ended matches
  // and old reports. Starts once the server is ready; off when the interval is 0.
  const retentionIntervalMs = config.retentionCleanupIntervalMs ?? 0;
  if (retentionIntervalMs > 0) {
    let stopRetention: (() => void) | undefined;
    app.addHook("onReady", async () => {
      stopRetention = scheduleRetentionCleanup(prisma, config.cvStoragePath, retentionIntervalMs, app.log);
    });
    app.addHook("onClose", async () => stopRetention?.());
  }

  return app;
}
