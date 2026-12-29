<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Progression } from "@sabi/core/models/progression";
  import { untrack } from "svelte";

  import { removeProgression, saveProgression } from "../../db/library.ts";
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
    await saveProgression({
      ...progression,
      name: name.trim(),
      expression: expression.trim(),
    });
    onsaved?.();
  }
</script>

<form class="card" onsubmit={save}>
  <label>
    {copy.library_name}
    <input bind:value={name} />
  </label>
  <label>
    {copy.library_progression_expression}
    <input class="code" autocapitalize="off" spellcheck="false" bind:value={expression} />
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
        onconfirm={() => removeProgression(progression.id)}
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
