<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Block, Prescription, RepRange } from "@sabi/core";
  import { createBlock } from "../../training/blocks.ts";

  import { library } from "../../db/library.ts";
  import { exerciseLabel } from "../../wording/labels.ts";
  
  import ExercisePicker, { type ExerciseChoice } from "../controls/ExercisePicker.svelte";
  import MoveButtons from "../controls/MoveButtons.svelte";
  import NumberField from "../controls/NumberField.svelte";

  type Props = {
    block: Block;
    index: number;
    count: number;
    onchange: (change: (block: Block) => Block) => Promise<void>;
    onmove: (to: number) => Promise<void>;
    onremove: () => Promise<void>;
  };

  const { block, index, count, onchange, onmove, onremove }: Props = $props();

  const numberedKind = $derived.by(() => {
    const number = index + 1;
    if (block.exercises.length === 1) return copy.program_exercise_number({ number });
    if (block.exercises.length === 2) return copy.program_superset_number({ number });
    return copy.program_circuit_number({ number });
  });
  const title = $derived(
    block.exercises.map((exercise) => exerciseLabel(exercise)).join(" + "),
  );

  async function changeExercise(at: number, changes: Partial<Prescription>): Promise<void> {
    await onchange((stored) => ({
      ...stored,
      exercises: stored.exercises.map((exercise, position) =>
        position === at ? { ...exercise, ...changes } : exercise,
      ),
    }));
  }

  async function changeReps(at: number, reps: RepRange): Promise<void> {
    await changeExercise(at, { reps });
  }

  async function addExercises(choices: readonly ExerciseChoice[]): Promise<void> {
    const picked = choices.map((choice) => ({ ...choice, load: null }));
    const added = createBlock(picked, () => crypto.randomUUID());
    await onchange((stored) => ({
      ...stored,
      exercises: [...stored.exercises, ...added.exercises],
    }));
  }

  async function removeExercise(at: number): Promise<void> {
    if (block.exercises.length === 1) {
      await onremove();
      return;
    }
    await onchange((stored) => ({ ...stored, exercises: stored.exercises.toSpliced(at, 1) }));
  }
</script>

<li class="block stack">
  <div class="row spread">
    <span class="grow muted">{numberedKind}</span>
    <MoveButtons name={title} {index} {count} {onmove} />
  </div>

  {#each block.exercises as exercise, at (at)}
    {@const name = exerciseLabel(exercise)}
    <div class="stack">
      <div class="row spread">
        <ExercisePicker
          title={copy.program_replace_label({ name })}
          label={copy.program_replace_label({ name })}
          class="grow name"
          onpick={async ([choice]) => {
            if (choice) await changeExercise(at, choice);
          }}
        >
          {name}
        </ExercisePicker>
        <button
          type="button"
          class="icon quiet"
          aria-label={copy.shared_remove_label({ name })}
          onclick={() => removeExercise(at)}
        >
          ✕
        </button>
      </div>
      <div class="fields">
        <label>
          {copy.program_reps_from}
          <NumberField
            label={copy.program_reps_from_label({ name })}
            value={exercise.reps.min}
            isWhole
            isRequired
            onchange={async (min) => {
              if (min) await changeReps(at, { min, max: Math.max(min, exercise.reps.max) });
            }}
          />
        </label>
        <label>
          {copy.program_reps_to}
          <NumberField
            label={copy.program_reps_to_label({ name })}
            value={exercise.reps.max}
            isWhole
            isRequired
            onchange={async (max) => {
              if (max) await changeReps(at, { min: Math.min(max, exercise.reps.min), max });
            }}
          />
        </label>
        <label>
          {copy.program_first_load}
          <NumberField
            label={copy.program_first_load_label({ name })}
            value={exercise.load}
            placeholder="–"
            onchange={(load) => changeExercise(at, { load })}
          />
        </label>
        <label>
          {copy.program_progression}
          <select
            value={exercise.progression_id ?? ""}
            onchange={(event) =>
              changeExercise(at, { progression_id: event.currentTarget.value || null })}
          >
            <option value="">{copy.program_no_progression}</option>
            {#each library.progressions as progression (progression.id)}
              <option value={progression.id}>{progression.name}</option>
            {/each}
          </select>
        </label>
      </div>
    </div>
  {/each}

  <div class="rounds">
    <label>
      {copy.program_sets}
      <NumberField
        label={copy.program_sets_label({ name: title })}
        value={block.sets}
        isWhole
        isRequired
        onchange={async (sets) => {
          if (sets) await onchange((stored) => ({ ...stored, sets }));
        }}
      />
    </label>
    <label>
      {copy.program_rest}
      <NumberField
        label={copy.program_rest_label({ name: title })}
        value={block.rest_seconds}
        isWhole
        isRequired
        onchange={(rest) => onchange((stored) => ({ ...stored, rest_seconds: rest ?? 0 }))}
      />
    </label>
    <ExercisePicker title={copy.program_add_to_superset_title} isMultiple onpick={addExercises}>
      {copy.program_add_to_superset}
    </ExercisePicker>
  </div>
</li>

<style>
  .block {
    border-top: 1px solid var(--line);
    padding-top: var(--gap);
  }

  .block :global(.name) {
    justify-content: start;
    text-align: start;
  }

  .fields,
  .rounds {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(6rem, 1fr));
    align-items: end;
    gap: 0.5rem;
  }
</style>
