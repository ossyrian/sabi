<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Block, PlannedSession, Program } from "@sabi/core/models/program";
  import { createBlock, moveItem } from "../../training/blocks.ts";

  import * as programs from "../../db/programs.ts";
  import BlockEditor from "./BlockEditor.svelte";
  import ConfirmButton from "../controls/ConfirmButton.svelte";
  import ExercisePicker, { type ExerciseChoice } from "../controls/ExercisePicker.svelte";
  import MoveButtons from "../controls/MoveButtons.svelte";
  import NameField from "../controls/NameField.svelte";

  const { program }: { program: Program } = $props();

  async function changeProgram(change: (program: Program) => Partial<Program>): Promise<void> {
    await programs.changeProgram(program.id, change);
  }

  async function changeSessions(
    change: (sessions: readonly PlannedSession[]) => PlannedSession[],
  ): Promise<void> {
    await changeProgram((stored) => ({ sessions: change(stored.sessions) }));
  }

  async function changeSession(
    id: string,
    change: (session: PlannedSession) => PlannedSession,
  ): Promise<void> {
    await changeSessions((sessions) =>
      sessions.map((session) => (session.id === id ? change(session) : session)),
    );
  }

  async function changeBlocks(
    sessionId: string,
    change: (blocks: readonly Block[]) => Block[],
  ): Promise<void> {
    await changeSession(sessionId, (session) => ({ ...session, blocks: change(session.blocks) }));
  }

  async function addSession(): Promise<void> {
    await changeSessions((sessions) => [
      ...sessions,
      { id: crypto.randomUUID(), name: copy.program_default_session_name({ number: sessions.length + 1 }), blocks: [] },
    ]);
  }

  async function addBlock(sessionId: string, choices: readonly ExerciseChoice[]): Promise<void> {
    const picked = choices.map((choice) => ({ ...choice, load: null }));
    const block = createBlock(picked, () => crypto.randomUUID());
    await changeBlocks(sessionId, (blocks) => [...blocks, block]);
  }
</script>

<div class="stack">
  <label>
    {copy.program_name}
    <NameField value={program.name} onrename={(name) => changeProgram(() => ({ name }))} />
  </label>
  <label>
    {copy.program_notes}
    <textarea
      rows="2"
      value={program.notes ?? ""}
      onchange={(event) => {
        const notes = event.currentTarget.value.trim() || null;
        return changeProgram(() => ({ notes }));
      }}
    ></textarea>
  </label>
</div>

{#each program.sessions as session, index (session.id)}
  <section class="card" aria-label={session.name}>
    <div class="row">
      <label class="grow">
        {copy.program_session_name}
        <NameField
          value={session.name}
          onrename={(name) => changeSession(session.id, (stored) => ({ ...stored, name }))}
        />
      </label>
      <MoveButtons
        name={session.name}
        {index}
        count={program.sessions.length}
        onmove={(to) => changeSessions((items) => moveItem({ items, from: index, to }))}
      />
      <ConfirmButton
        class="icon quiet"
        label={copy.shared_remove_label({ name: session.name })}
        title={copy.program_remove_session_title({ name: session.name })}
        message={copy.shared_history_kept}
        confirmLabel={copy.shared_remove}
        onconfirm={() =>
          changeSessions((sessions) => sessions.filter(({ id }) => id !== session.id))}
      >
        ✕
      </ConfirmButton>
    </div>
    <ol class="stack">
      {#each session.blocks as block, at (block.id)}
        <BlockEditor
          {block}
          index={at}
          count={session.blocks.length}
          onchange={(change) =>
            changeBlocks(session.id, (blocks) =>
              blocks.map((stored) => (stored.id === block.id ? change(stored) : stored)),
            )}
          onmove={(to) =>
            changeBlocks(session.id, (items) => moveItem({ items, from: at, to }))}
          onremove={() =>
            changeBlocks(session.id, (blocks) => blocks.filter(({ id }) => id !== block.id))}
        />
      {/each}
    </ol>
    <ExercisePicker
      title={copy.program_add_to_session_title({ name: session.name })}
      isMultiple
      onpick={(choices) => addBlock(session.id, choices)}
    >
      {copy.shared_add_exercise}
    </ExercisePicker>
  </section>
{/each}

<button onclick={addSession}>{copy.program_add_session}</button>
