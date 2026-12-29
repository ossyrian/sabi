import { Hono } from "hono";
import { defineHandler } from "hono/handler";

import { issueSyncToken } from "../../middleware/auth/sync-token.ts";
import { CredentialsResponse } from "../../schemas/credentials.ts";
import { standardSchema } from "../../standard-schema.ts";

type CredentialsRouterParams = { readonly instanceId: string; readonly syncSecret: string };

export function credentialsRouter({ instanceId, syncSecret }: CredentialsRouterParams) {
  return new Hono().get(
    "/",
    defineHandler({ response: standardSchema(CredentialsResponse) })(
      issueSyncToken(syncSecret),
      (context) => ({
        token: context.var.syncToken,
        instance_id: instanceId,
        api_version: 2 as const,
      }),
    ),
  );
}
