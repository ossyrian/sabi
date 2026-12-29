/**
 * Lets a request through only with an access token that this server signed.
 * @module
 */
import type { MiddlewareHandler } from "hono";
import { jwt } from "hono/jwt";

export function requireAccessToken(secret: string): MiddlewareHandler {
  return jwt({ secret, alg: "HS256", verification: { aud: "sabi-api" } });
}
