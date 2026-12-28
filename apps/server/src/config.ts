import { describeMismatch } from "@sabi/core";
import Type from "typebox";
import { Value } from "typebox/value";

const environmentSchema = Type.Object({
  PORT: Type.Integer({ minimum: 1, maximum: 65_535, default: 8787 }),
  DATABASE_URL: Type.String({ minLength: 1 }),
  SABI_ACCESS_TOKEN: Type.String({ minLength: 16 }),
  SABI_SYNC_SECRET: Type.String({ pattern: "^[A-Za-z0-9_-]{43,}$" }),
  POWERSYNC_URL: Type.String({ format: "url" }),
  SABI_WEB_ROOT: Type.Optional(Type.String({ minLength: 1 })),
});

export type Config = {
  readonly port: number;
  readonly databaseUrl: string;
  readonly accessToken: string;
  readonly syncSecret: string;
  readonly powersyncUrl: string;
  readonly webRoot: string | null;
};

export function loadConfig(environment: Readonly<Record<string, string | undefined>>): Config {
  const values = Value.Convert(
    environmentSchema,
    Value.Default(environmentSchema, { ...environment }),
  );
  if (!Value.Check(environmentSchema, values)) {
    throw new Error(`invalid configuration: ${describeMismatch(environmentSchema, values)}`);
  }
  return {
    port: values.PORT,
    databaseUrl: values.DATABASE_URL,
    accessToken: values.SABI_ACCESS_TOKEN,
    syncSecret: values.SABI_SYNC_SECRET,
    powersyncUrl: values.POWERSYNC_URL,
    webRoot: values.SABI_WEB_ROOT ?? null,
  };
}
