<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Block } from "@sabi/core/models/program";
  import type { WorkoutSet } from "@sabi/core/models/workout-set";

  import { exerciseLabel } from "../../wording/labels.ts";
  import { enterValue, logSet, reopenSet } from "../../db/workouts.ts";
  import { formatReps } from "../../wording/format.ts";
  import NumberField from "../controls/NumberField.svelte";

  type Props = { set: WorkoutSet; block: Block; number: number; onlogged: () => void };

  const { set, block, number, onlogged }: Props = $props();

  const isLogged = $derived(set.completed_at !== null);

  async function toggle(): Promise<void> {
    if (isLogged) {
      await reopenSet(set.id);
      return;
    }
    await logSet(set.id, block);
    onlogged();
  }
</script>

<li class={["set", { logged: isLogged }]}>
  <span class="number numeric muted">{number}</span>
  <div class="entries">
    {#each set.entries as entry, index (index)}
      {@const name = exerciseLabel(entry)}
      {@const target = block.exercises[index]?.reps}
      <div class="entry">
        {#if set.type === "multi"}<span class="name muted">{name}</span>{/if}
        <NumberField
          label={copy.workout_load_label({ name, number })}
          value={entry.load}
          placeholder="–"
          onchange={(load) => enterValue({ setId: set.id, index, value: { load } })}
        />
        <NumberField
          label={copy.workout_reps_label({ name, number })}
          value={entry.reps}
          placeholder={target ? formatReps(target) : "–"}
          isWhole
          onchange={(reps) => enterValue({ setId: set.id, index, value: { reps } })}
        />
      </div>
    {/each}
  </div>
  <button
    class="check"
    aria-pressed={isLogged}
    aria-label={copy.workout_done_label({ number })}
    onclick={toggle}
  >
    ✓
  </button>
</li>

<style>
  .set {
    display: grid;
    grid-template-columns: 1.25rem minmax(0, 1fr) 3.5rem;
    align-items: center;
    gap: 0.5rem;
  }

  .entries {
    display: grid;
    gap: 0.375rem;
  }

  .entry {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  .name {
    grid-column: 1 / -1;
  }

  .check {
    align-self: stretch;
    font-size: 1.25rem;
    color: var(--muted);
  }

  .logged .check {
    background: var(--done);
    border-color: var(--done);
    color: var(--ground);
  }

  .logged .entries {
    opacity: 0.7;
  }
</style>
