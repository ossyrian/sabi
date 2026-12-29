/**
 * Prints an access token for a device. It stands in for signing in until there are user accounts,
 * so every token is for the same user.
 * @module
 */
import { sign } from "hono/jwt";

import { config } from "./config.ts";

const LIFETIME_SECONDS = 365 * 24 * 60 * 60;

const iat = Math.floor(Date.now() / 1000);
const claims = { sub: "sabi", aud: "sabi-api", iat, exp: iat + LIFETIME_SECONDS };
console.log(await sign(claims, config.SABI_ACCESS_SECRET, "HS256"));
