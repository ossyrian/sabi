/**
 * Opens a database engine. Callers read and write rows, and never see Drizzle or a driver.
 * Each backend is imported on demand, so that the browser does not load Postgres.
 * @module
 */
import type { PostgresEngine } from "./engines/postgres/base.ts";
import type { PowerSyncEngine } from "./engines/powersync/base.ts";

type PostgresBackendOptions = {
  readonly engine: "postgres";
  readonly url: string;
};

type PowerSyncBackendOptions = {
  readonly engine: "powersync";
};

type LocalBackendOptions = {
  readonly engine: "local";
  readonly url: string;
};

type BackendOptions = PostgresBackendOptions | PowerSyncBackendOptions | LocalBackendOptions;

export async function engine(options: BackendOptions): Promise<PostgresEngine | PowerSyncEngine> {
  switch (options.engine) {
    case "postgres":
      return (await import("./engines/postgres/index.ts")).engine(options.url);
    case "powersync":
      return (await import("./engines/powersync/index.ts")).engine();
    case "local":
      return (await import("./engines/local/index.ts")).engine(options.url);
  }
}
