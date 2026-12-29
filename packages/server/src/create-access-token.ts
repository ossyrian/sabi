/**
 * This module is a command that prints an access token for a device. It takes the place of a
 * sign-in page until Sabi has user accounts.
 * @module
 */
import { sign } from "hono/jwt";

import { config } from "./config.ts";

const LIFETIME_SECONDS = 365 * 24 * 60 * 60;

const iat = Math.floor(Date.now() / 1000);
const claims = { sub: "sabi", aud: "sabi-api", iat, exp: iat + LIFETIME_SECONDS };
console.log(await sign(claims, config.SABI_ACCESS_SECRET, "HS256"));
