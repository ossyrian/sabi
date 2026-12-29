/**
 * Signs the short-lived token that a device shows to PowerSync.
 * @module
 */
import type { MiddlewareHandler } from "hono";
import { SignJWT } from "jose";

const TOKEN_LIFETIME = "15m";

type SyncTokenEnvironment = { readonly Variables: { readonly syncToken: string } };

export function issueSyncToken(secret: string): MiddlewareHandler<SyncTokenEnvironment> {
  const key = Buffer.from(secret, "base64url");
  return async (context, next) => {
    const token = await new SignJWT()
      .setProtectedHeader({ alg: "HS256", kid: "sabi" })
      .setSubject("sabi")
      .setAudience("sabi")
      .setIssuedAt()
      .setExpirationTime(TOKEN_LIFETIME)
      .sign(key);
    context.set("syncToken", token);
    await next();
  };
}
