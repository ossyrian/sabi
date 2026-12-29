/**
 * This router is a proxy. It forwards every request under its path to the PowerSync service.
 * @module
 */
import { Hono } from "hono";
import { proxy } from "hono/proxy";
import { basePath } from "hono/route";

export function powerSyncRouter(powersyncUrl: string) {
  return new Hono().all("/*", async (context) => {
    const { pathname, search } = new URL(context.req.url);
    const target = new URL(pathname.slice(basePath(context).length) + search, powersyncUrl);
    return proxy(target, { raw: context.req.raw, signal: context.req.raw.signal });
  });
}
