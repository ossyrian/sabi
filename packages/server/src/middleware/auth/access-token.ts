/**
 * Lets a request through only with the access token of this server.
 * @module
 */
import type { MiddlewareHandler } from "hono";
import { bearerAuth } from "hono/bearer-auth";

const WRONG_TOKEN = { message: "missing or wrong access token" };

export function requireAccessToken(accessToken: string): MiddlewareHandler {
  return bearerAuth({
    token: accessToken,
    invalidToken: WRONG_TOKEN,
    noAuthenticationHeader: WRONG_TOKEN,
  });
}
