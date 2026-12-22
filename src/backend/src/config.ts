import "dotenv/config";

export interface AppConfig {
  host: string;
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  jwtSecret: string;
  matchingUrl: string;
  matchingTimeoutMs: number;
  matchingApiKey: string;
  cvStoragePath: string;
  cvUploadsEnabled: boolean;
  // Interval of the REQ-COMP-001 retention cleanup; 0 or absent disables it.
  retentionCleanupIntervalMs?: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port");
  }
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be set");
  }
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set and contain at least 32 characters");
  }
  if (!env.MATCHING_SERVICE_API_KEY || env.MATCHING_SERVICE_API_KEY.length < 16) {
    throw new Error("MATCHING_SERVICE_API_KEY must be set and contain at least 16 characters");
  }

  const matchingTimeoutMs = Number(env.MATCHING_TIMEOUT_MS ?? 1000);
  if (!Number.isInteger(matchingTimeoutMs) || matchingTimeoutMs < 1) {
    throw new Error("MATCHING_TIMEOUT_MS must be a positive integer");
  }

  const retentionHours = Number(env.RETENTION_CLEANUP_INTERVAL_H ?? 24);
  if (!Number.isFinite(retentionHours) || retentionHours < 0) {
    throw new Error("RETENTION_CLEANUP_INTERVAL_H must be 0 (disabled) or a positive number of hours");
  }

  return {
    host: env.HOST ?? "0.0.0.0",
    port,
    nodeEnv: env.NODE_ENV ?? "development",
    databaseUrl: env.DATABASE_URL,
    jwtSecret: env.JWT_SECRET,
    matchingUrl: env.MATCHING_SERVICE_URL ?? "http://localhost:4000",
    matchingTimeoutMs,
    matchingApiKey: env.MATCHING_SERVICE_API_KEY,
    cvStoragePath: env.CV_STORAGE_PATH ?? "./.data/cvs",
    cvUploadsEnabled: env.CV_UPLOADS_ENABLED === "true",
    retentionCleanupIntervalMs: retentionHours * 60 * 60 * 1000,
  };
}
