/**
 * A sync token is a signed JWT that lets a device connect to PowerSync for 15 minutes. This
 * middleware creates one for the current request.
 * @module
 */
import type { MiddlewareHandler } from "hono";
import { sign, type JwtVariables } from "hono/jwt";

const LIFETIME_SECONDS = 15 * 60;

type SyncTokenEnvironment = {
  readonly Variables: JwtVariables<{ readonly sub: string }> & { readonly syncToken: string };
};

export function issueSyncToken(secret: string): MiddlewareHandler<SyncTokenEnvironment> {
  const key = { kty: "oct", alg: "HS256", kid: "sabi", k: secret };
  return async (context, next) => {
    const { sub } = context.var.jwtPayload;
    const iat = Math.floor(Date.now() / 1000);
    const token = await sign({ sub, aud: "sabi", iat, exp: iat + LIFETIME_SECONDS }, key);
    context.set("syncToken", token);
    await next();
  };
}
