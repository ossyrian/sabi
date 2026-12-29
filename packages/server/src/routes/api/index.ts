import { Hono } from "hono";

import type { Store } from "../../store/index.ts";
import { credentialsRouter } from "./credentials.ts";
import { dataRouter } from "./data.ts";
import { exportRouter } from "./export.ts";
import { importRouter } from "./import.ts";

type ApiRouterParams = { readonly store: Store; readonly syncSecret: string };

export function apiRouter({ store, syncSecret }: ApiRouterParams) {
  return new Hono()
    .route("/credentials", credentialsRouter({ instanceId: store.instanceId, syncSecret }))
    .route("/data", dataRouter(store))
    .route("/export", exportRouter(store))
    .route("/import", importRouter(store));
}
