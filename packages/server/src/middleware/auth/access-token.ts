/**
 * An access token is a signed JWT that lets a device use the API. This middleware rejects every
 * request that has no valid one.
 * @module
 */
import type { MiddlewareHandler } from "hono";
import { jwt } from "hono/jwt";

export function requireAccessToken(secret: string): MiddlewareHandler {
  return jwt({ secret, alg: "HS256", verification: { aud: "sabi-api" } });
}
