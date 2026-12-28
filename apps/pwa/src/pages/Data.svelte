<script lang="ts">
  import * as copy from "../copy.generated.ts";
  import {
    snapshotSize,
    loadSnapshot,
    saveSnapshot,
    SNAPSHOT_FORMAT_DETAILS,
    unmarshalSnapshot,
    type SnapshotFormat,
  } from "@sabi/core";

  import RejectedWrites from "../components/sync/RejectedWrites.svelte";
  import { engine } from "../db/connection.ts";
  import { errorText, serverProblemText } from "../wording/problem-text.ts";
  import { connectToServer, disconnectFromServer, sync } from "../sync/connection.svelte.ts";

  let url = $state(location.origin);
  let accessToken = $state("");
  let isConnecting = $state(false);
  let connectError = $state<string | null>(null);
  let importMessage = $state<string | null>(null);
  let importError = $state<string | null>(null);

  const syncError = $derived(sync.state.error);
  const syncLabel = $derived.by(() => {
    if (syncError) {
      const detail = sync.problem ? serverProblemText(sync.problem) : syncError.message;
      return copy.data_sync_problem({ detail });
    }
    if (sync.state.isConnected) {
      return sync.state.isTransferring ? copy.data_syncing : copy.data_synced;
    }
    return copy.data_unreachable;
  });

  async function exportSnapshot(format: SnapshotFormat): Promise<void> {
    const { codec, mediaType, fileExtension } = SNAPSHOT_FORMAT_DETAILS[format];
    const file = new Uint8Array(codec.marshal(await loadSnapshot(engine)));
    const href = URL.createObjectURL(new Blob([file], { type: mediaType }));
    const link = document.createElement("a");
    link.href = href;
    link.download = `sabi${fileExtension}`;
    link.click();
    URL.revokeObjectURL(href);
  }

  async function importSnapshot(input: HTMLInputElement): Promise<void> {
    const [file] = input.files ?? [];
    if (!file) return;
    importMessage = null;
    importError = null;
    const parsed = unmarshalSnapshot(new Uint8Array(await file.arrayBuffer()));
    input.value = "";
    if (!parsed.ok) {
      importError = copy.data_import_unreadable({
        detail: parsed.problems.map((item) => item.detail).join("; "),
      });
      return;
    }
    try {
      await saveSnapshot({ engine, snapshot: parsed.value, existing: "replace" });
      importMessage = copy.data_imported({
        count: snapshotSize(parsed.value),
        file: file.name,
      });
    } catch (error) {
      importError = copy.data_import_failed({ detail: errorText(error) });
    }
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
        <button type="button" onclick={disconnectFromServer}>{copy.data_disconnect}</button>
      </div>
      <p class="muted">{copy.data_disconnect_help}</p>
    {:else}
      <p class="muted">
        {copy.data_sync_off}
      </p>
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
    <p class="muted">
      {copy.data_export_help}
    </p>
    <div class="row">
      <button type="button" class="grow" onclick={() => exportSnapshot("jsonl")}>
        {copy.data_export_jsonl}
      </button>
      <button type="button" class="grow" onclick={() => exportSnapshot("csv")}>
        {copy.data_export_csv}
      </button>
    </div>
    <label>
      {copy.data_import}
      <input
        type="file"
        accept=".jsonl,.zip"
        onchange={(event) => importSnapshot(event.currentTarget)}
      />
    </label>
    <p class="muted">{copy.data_import_help}</p>
    {#if importMessage}<p role="status">{importMessage}</p>{/if}
    {#if importError}<p class="error" role="alert">{importError}</p>{/if}
  </section>
</main>
