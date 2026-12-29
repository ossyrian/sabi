<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Exercise, MuscleGroupLink } from "@sabi/core/models/exercise";

  import { rows } from "../../db/connection.ts";
  import { changeExercise } from "../../db/library.ts";
  import { listMuscleGroups } from "../../wording/labels.ts";
  import AddForm from "../controls/AddForm.svelte";
  import ConfirmButton from "../controls/ConfirmButton.svelte";
  import NameField from "../controls/NameField.svelte";

  const LINK_TYPES = ["primary", "secondary"] as const;

  const { exercise }: { exercise: Exercise } = $props();

  let problem = $state<string | null>(null);

  const muscleGroups = $derived(listMuscleGroups());
  const primaryNames = $derived(
    muscleGroups.filter(({ id }) => linkType(id) === "primary").map(({ name }) => name),
  );

  function linkType(muscleGroupId: string): MuscleGroupLink["type"] | null {
    const [type = null] = exercise.muscle_groups
      .filter((link) => link.muscle_group_id === muscleGroupId)
      .map((link) => link.type);
    return type;
  }

  async function change(apply: (stored: Exercise) => Partial<Exercise>): Promise<void> {
    await changeExercise(exercise.id, apply);
  }

  async function linkMuscleGroup(muscleGroupId: string, choice: string): Promise<void> {
    const type = LINK_TYPES.find((candidate) => candidate === choice);
    const link = type ? [{ type, muscle_group_id: muscleGroupId }] : [];
    await change((stored) => ({
      muscle_groups: [
        ...stored.muscle_groups.filter((item) => item.muscle_group_id !== muscleGroupId),
        ...link,
      ],
    }));
  }

  async function addVariant(name: string): Promise<void> {
    await change(({ variants }) => ({
      variants: [...variants, { id: crypto.randomUUID(), name }],
    }));
  }

  async function renameVariant(id: string, name: string): Promise<void> {
    await change(({ variants }) => ({
      variants: variants.map((item) => (item.id === id ? { id, name } : item)),
    }));
  }

  async function removeVariant(id: string): Promise<void> {
    if (await rows.isVariantUsed(id)) {
      problem = copy.library_variant_in_use;
      return;
    }
    problem = null;
    await change(({ variants }) => ({ variants: variants.filter((item) => item.id !== id) }));
  }
</script>

<details class="card">
  <summary>
    {exercise.name}
    <span class="muted">{primaryNames.join(", ")}</span>
  </summary>
  <div class="stack body">
    <label>
      {copy.library_name}
      <NameField value={exercise.name} onrename={(name) => change(() => ({ name }))} />
    </label>
    <label>
      {copy.library_notes}
      <textarea
        rows="2"
        value={exercise.notes ?? ""}
        onchange={(event) => {
          const notes = event.currentTarget.value.trim() || null;
          return change(() => ({ notes }));
        }}
      ></textarea>
    </label>

    <h3>{copy.library_variants_title}</h3>
    {#each exercise.variants as variant (variant.id)}
      <div class="row">
        <NameField
          label={copy.library_variant_label}
          value={variant.name}
          onrename={(name) => renameVariant(variant.id, name)}
        />
        <button
          class="icon quiet"
          aria-label={copy.shared_remove_label({ name: variant.name })}
          onclick={() => removeVariant(variant.id)}
        >
          ✕
        </button>
      </div>
    {/each}
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    <AddForm
      label={copy.library_new_variant_label}
      placeholder={copy.library_new_variant}
      action={copy.library_add_variant}
      onadd={addVariant}
    />

    <h3>{copy.library_muscle_groups_title}</h3>
    <div class="groups">
      {#each muscleGroups as group (group.id)}
        <label>
          {group.name}
          <select
            value={linkType(group.id) ?? ""}
            onchange={(event) => linkMuscleGroup(group.id, event.currentTarget.value)}
          >
            <option value="">{copy.library_muscle_group_none}</option>
            <option value="primary">{copy.library_muscle_group_primary}</option>
            <option value="secondary">{copy.library_muscle_group_secondary}</option>
          </select>
        </label>
      {/each}
    </div>

    <ConfirmButton
      class="quiet danger"
      title={copy.library_remove_exercise_title({ name: exercise.name })}
      message={copy.library_remove_exercise_message}
      confirmLabel={copy.shared_remove}
      onconfirm={() => change(() => ({ archived_at: new Date().toISOString() }))}
    >
      {copy.library_remove_exercise}
    </ConfirmButton>
  </div>
</details>

<style>
  summary {
    cursor: pointer;
    font-weight: 600;
  }

  summary .muted {
    font-weight: 400;
  }

  .body {
    padding-top: var(--gap);
  }

  .groups {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
    gap: 0.5rem;
  }
</style>
