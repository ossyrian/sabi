<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Progression } from "@sabi/core";
  import { untrack } from "svelte";

  import * as rows from "../../db/rows.ts";
  import { progressionProblemText } from "../../wording/problem-text.ts";
  import { compileProgression } from "../../training/progression.ts";
  import ConfirmButton from "../controls/ConfirmButton.svelte";

  const REP_RANGE = { reps_min: 5, reps_max: 8 };
  const EXAMPLES = [
    { load: 60, reps: 8 },
    { load: 60, reps: 6 },
  ];

  type Props = { progression: Progression; onsaved?: () => void; isNew?: boolean };

  const { progression, onsaved, isNew = false }: Props = $props();

  let name = $state(untrack(() => progression.name));
  let expression = $state(untrack(() => progression.expression));

  const compiled = $derived(compileProgression(expression));
  const isChanged = $derived(
    name.trim() !== progression.name || expression.trim() !== progression.expression,
  );
  const canSave = $derived(compiled.ok && name.trim() !== "" && (isNew || isChanged));

  async function save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const edited = { name: name.trim(), expression: expression.trim() };
    if (isNew) await rows.add("progressions", { ...progression, ...edited });
    else {
      const change = (stored: Progression): Progression => ({ ...stored, ...edited });
      await rows.change({ table: "progressions", id: progression.id, change });
    }
    onsaved?.();
  }
</script>

<form class="card" onsubmit={save}>
  <label>
    {copy.library_name}
    <input type="text" bind:value={name} />
  </label>
  <label>
    {copy.library_progression_expression}
    <input type="text" class="code" autocapitalize="off" spellcheck="false" bind:value={expression} />
  </label>
  {#if compiled.ok}
    <ul class="muted numeric">
      {#each EXAMPLES as example (example.reps)}
        <li>
          {copy.library_progression_example({
            ...example,
            min: REP_RANGE.reps_min,
            max: REP_RANGE.reps_max,
            next:
              compiled.nextLoad({ ...example, ...REP_RANGE }) ?? copy.library_progression_no_load,
          })}
        </li>
      {/each}
    </ul>
  {:else}
    <p class="error">{progressionProblemText(compiled.problem)}</p>
  {/if}
  <div class="row">
    <button class="primary" disabled={!canSave}>{copy.shared_save}</button>
    {#if isNew}
      <button type="button" onclick={() => onsaved?.()}>{copy.shared_cancel}</button>
    {:else}
      <ConfirmButton
        class="quiet danger"
        title={copy.library_progression_delete_title({ name: progression.name })}
        message={copy.library_progression_delete_message}
        confirmLabel={copy.shared_delete}
        onconfirm={() => rows.remove("progressions", progression.id)}
      >
        {copy.shared_delete}
      </ConfirmButton>
    {/if}
  </div>
</form>

<style>
  .code {
    font-family: ui-monospace, monospace;
  }
</style>
