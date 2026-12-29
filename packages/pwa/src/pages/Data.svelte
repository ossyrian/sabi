<script lang="ts">
  import * as copy from "../copy.generated.ts";
  import { csv } from "@sabi/core/codecs/csv";
  import { jsonl } from "@sabi/core/codecs/jsonl";
  import type { Snapshot } from "@sabi/core/models/snapshot";
  import { Value } from "typebox/value";

  import RejectedWrites from "../components/sync/RejectedWrites.svelte";
  import { engine } from "../db/connection.ts";
  import { errorText, serverProblemText } from "../wording/problem-text.ts";
  import { connectToServer, disconnectFromServer, sync } from "../sync/connection.svelte.ts";

  const ZIP_FIRST_BYTE = 0x50;
  const EXPORTS = {
    csv: { codec: csv, fileName: "sabi.csv.zip" },
    jsonl: { codec: jsonl, fileName: "sabi.jsonl" },
  };

  let url = $state(location.origin);
  let accessToken = $state("");
  let isConnecting = $state(false);
  let connectError = $state<string | null>(null);
  let importMessage = $state<string | null>(null);
  let importError = $state<string | null>(null);

  const syncError = $derived(sync.state.error);
  const transferLabel = $derived(sync.state.isTransferring ? copy.data_syncing : copy.data_synced);
  const connectionLabel = $derived(sync.state.isConnected ? transferLabel : copy.data_unreachable);
  const syncLabel = $derived(syncError ? syncProblemLabel(syncError) : connectionLabel);

  function syncProblemLabel(error: Error): string {
    const detail = sync.problem ? serverProblemText(sync.problem) : error.message;
    return copy.data_sync_problem({ detail });
  }

  async function exportSnapshot(format: keyof typeof EXPORTS): Promise<void> {
    const { codec, fileName } = EXPORTS[format];
    const file = new Uint8Array(Value.Encode(codec, await engine.load()));
    const href = URL.createObjectURL(new Blob([file]));
    const link = document.createElement("a");
    link.href = href;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(href);
  }

  function chooseCodec(file: Uint8Array) {
    return file[0] === ZIP_FIRST_BYTE ? csv : jsonl;
  }

  function readImport(content: Uint8Array): Snapshot | null {
    try {
      return Value.Decode(chooseCodec(content), content);
    } catch (error) {
      importError = copy.data_import_unreadable({ detail: String(error) });
      return null;
    }
  }

  async function storeImport(snapshot: Snapshot, file: string): Promise<void> {
    try {
      await engine.save({ snapshot, existing: "replace" });
      importMessage = copy.data_imported({ count: Object.values(snapshot).flat().length, file });
    } catch (error) {
      importError = copy.data_import_failed({ detail: errorText(error) });
    }
  }

  async function importFile(file: File): Promise<void> {
    importMessage = null;
    importError = null;
    const snapshot = readImport(new Uint8Array(await file.arrayBuffer()));
    if (snapshot) {
      await storeImport(snapshot, file.name);
    }
  }

  async function importChosen(input: HTMLInputElement): Promise<void> {
    const files = [...(input.files ?? [])];
    input.value = "";
    await Promise.all(files.map(importFile));
  }

  async function connect(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    isConnecting = true;
    connectError = null;
    try {
      await connectToServer({ url, access_token: accessToken });
      accessToken = "";
    } catch (error) {
      connectError = copy.data_not_connected({ detail: errorText(error) });
    } finally {
      isConnecting = false;
    }
  }
</script>

<main class="page">
  <section class="stack">
    <h1>{copy.data_sync_title}</h1>
    {#if sync.serverUrl}
      <div class="card">
        <p>{sync.serverUrl}</p>
        <p class={syncError ? "error" : "muted"} role="status">{syncLabel}</p>
        <button onclick={disconnectFromServer}>{copy.data_disconnect}</button>
      </div>
      <p class="muted">{copy.data_disconnect_help}</p>
    {:else}
      <p class="muted">{copy.data_sync_off}</p>
      <form class="card" onsubmit={connect}>
        <label>
          {copy.data_server_address}
          <input type="url" required bind:value={url} />
        </label>
        <label>
          {copy.data_access_token}
          <input type="password" required autocomplete="off" bind:value={accessToken} />
        </label>
        {#if connectError}<p class="error" role="alert">{connectError}</p>{/if}
        <button class="primary" disabled={isConnecting}>
          {isConnecting ? copy.data_connecting : copy.data_connect}
        </button>
      </form>
    {/if}
  </section>

  <RejectedWrites />

  <section class="stack">
    <h1>{copy.data_archive_title}</h1>
    <p class="muted">{copy.data_export_help}</p>
    <div class="row">
      <button class="grow" onclick={() => exportSnapshot("jsonl")}>
        {copy.data_export_jsonl}
      </button>
      <button class="grow" onclick={() => exportSnapshot("csv")}>
        {copy.data_export_csv}
      </button>
    </div>
    <label>
      {copy.data_import}
      <input
        type="file"
        accept=".jsonl,.zip"
        onchange={(event) => importChosen(event.currentTarget)}
      />
    </label>
    <p class="muted">{copy.data_import_help}</p>
    {#if importMessage}<p role="status">{importMessage}</p>{/if}
    {#if importError}<p class="error" role="alert">{importError}</p>{/if}
  </section>
</main>
