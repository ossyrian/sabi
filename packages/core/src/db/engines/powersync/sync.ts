import type { CommonPowerSyncDatabase } from "@powersync/common";

import { uploadTransactions, type SendTransactions } from "./upload.ts";

export type SyncServer = {
  readonly powerSyncUrl: string;
  readonly fetchToken: () => Promise<string>;
  readonly sendTransactions: SendTransactions;
};

export type SyncState = {
  readonly isConnected: boolean;
  readonly isTransferring: boolean;
  readonly error: Error | null;
};

export class PowerSyncSync {
  readonly #database: CommonPowerSyncDatabase;
  #token: string | null = null;

  constructor(database: CommonPowerSyncDatabase) {
    this.#database = database;
  }

  get state(): SyncState {
    const { connected, uploading, downloading, uploadError, downloadError } =
      this.#database.currentStatus;
    return {
      isConnected: connected,
      isTransferring: uploading || downloading,
      error: uploadError ?? downloadError ?? null,
    };
  }

  onChange(listener: () => void): () => void {
    return this.#database.registerListener({ statusChanged: listener });
  }

  async connect(server: SyncServer): Promise<void> {
    this.#token = null;
    await this.#database.connect({
      powerSyncEndpoint: server.powerSyncUrl,
      authenticator: {
        resolveCredentials: async () => {
          this.#token ??= await server.fetchToken();
          return this.#token;
        },
        invalidateCredentials: () => {
          this.#token = null;
        },
      },
      upload: async ({ database }) => uploadTransactions(database, server.sendTransactions),
    });
  }

  async disconnect({ rows }: { readonly rows: "keep" | "delete" }): Promise<void> {
    if (rows === "keep") await this.#database.disconnect();
    else await this.#database.disconnectAndClear();
  }
}
