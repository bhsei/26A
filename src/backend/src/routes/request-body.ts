import type { FastifyRequest } from "fastify";
import { ApiError } from "../errors.js";

export function requestBody<T>(request: FastifyRequest): T {
  const body: unknown = request.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "BAD_REQUEST", "The request body must be a JSON object");
  }
  return body as T;
}
