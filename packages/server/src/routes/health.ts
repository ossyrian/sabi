import { Hono } from "hono";
import { defineHandler } from "hono/handler";

export function healthRouter() {
  return new Hono().get(
    "/",
    defineHandler(() => ({ status: "ok" })),
  );
}
