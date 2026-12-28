<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Program } from "@sabi/core";
  import { untrack } from "svelte";

  import { library } from "../../db/library.ts";
  import { saveProgram } from "../../db/programs.ts";
  import { readProgramDraft, writeProgramDraft } from "../../state/program-draft.ts";

  const { program }: { program: Program } = $props();

  let text = $state(untrack(() => writeProgramDraft(program, library.names)));

  const savedText = $derived(writeProgramDraft(program, library.names));
  const draft = $derived(readProgramDraft({ text, program, library: library.names }));
  const changedNames = $derived(
    draft.ok ? draft.changedExercises.map(({ name }) => name).join(", ") : "",
  );
  const rowCount = $derived(text.split("\n").length + 1);

  async function save(): Promise<void> {
    if (!draft.ok) return;
    const { program: edited, changedExercises } = draft;
    await saveProgram(edited, changedExercises);
    text = writeProgramDraft(edited, {
      ...library.names,
      exercises: [...changedExercises, ...library.exercises],
    });
  }
</script>

<div class="stack">
  <textarea
    class="editor"
    aria-label={copy.program_yaml_label}
    spellcheck="false"
    autocapitalize="off"
    rows={rowCount}
    bind:value={text}
  ></textarea>
  <div role="status">
    {#if !draft.ok}
      <p class="error">{draft.messages.join("\n")}</p>
    {:else if changedNames}
      <p class="muted">{copy.program_yaml_adds({ names: changedNames })}</p>
    {/if}
  </div>
  <div class="row">
    <button
      type="button"
      class="primary"
      disabled={!draft.ok || text === savedText}
      onclick={save}
    >
      {copy.shared_save}
    </button>
    <button type="button" disabled={text === savedText} onclick={() => (text = savedText)}>
      {copy.program_yaml_revert}
    </button>
  </div>
  <p class="muted">
    {copy.program_yaml_help}
  </p>
</div>

<style>
  .editor {
    font-family: ui-monospace, monospace;
    font-size: 0.875rem;
    white-space: pre;
    overflow-x: auto;
    resize: vertical;
  }
</style>
