import Type, { type Static } from "typebox";
import { Value } from "typebox/value";

const Config = Type.Object({
  PORT: Type.Integer({ minimum: 1, maximum: 65_535, default: 8787 }),
  DATABASE_ENGINE: Type.Union([Type.Literal("postgres"), Type.Literal("local")]),
  DATABASE_URL: Type.String({ minLength: 1 }),
  SABI_ACCESS_SECRET: Type.String({ pattern: "^[A-Za-z0-9_-]{43,}$" }),
  SABI_SYNC_SECRET: Type.String({ pattern: "^[A-Za-z0-9_-]{43,}$" }),
  POWERSYNC_URL: Type.String({ format: "url" }),
  SABI_WEB_ROOT: Type.String({ minLength: 1, default: "web" }),
});

export type Config = Static<typeof Config>;

const environment = Value.Convert(Config, Value.Default(Config, { ...process.env }));
const problems = Value.Errors(Config, environment);
if (problems.length > 0) {
  throw new Error(`invalid configuration: ${JSON.stringify(problems)}`);
}

export const config = Value.Parse(Config, environment);
