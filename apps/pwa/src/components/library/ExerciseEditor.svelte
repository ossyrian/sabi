<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Exercise, MuscleGroupLink } from "@sabi/core";

  import { isVariantUsed } from "../../db/library.ts";
  import * as rows from "../../db/rows.ts";
  import { listMuscleGroups } from "../../wording/labels.ts";
  import ConfirmButton from "../controls/ConfirmButton.svelte";

  const LINK_TYPES = ["primary", "secondary"] as const;

  const { exercise }: { exercise: Exercise } = $props();

  let newVariant = $state("");
  let problem = $state<string | null>(null);

  const muscleGroups = $derived(listMuscleGroups());
  const primaryNames = $derived(
    muscleGroups.filter(({ id }) => linkType(id) === "primary").map(({ name }) => name),
  );

  function linkType(muscleGroupId: string): MuscleGroupLink["type"] | null {
    const link = exercise.muscle_groups.find((item) => item.muscle_group_id === muscleGroupId);
    return link?.type ?? null;
  }

  async function change(apply: (stored: Exercise) => Partial<Exercise>): Promise<void> {
    await rows.change({
      table: "exercises",
      id: exercise.id,
      change: (stored) => ({ ...stored, ...apply(stored) }),
    });
  }

  async function rename(input: HTMLInputElement): Promise<void> {
    const name = input.value.trim();
    if (name === "") {
      input.value = exercise.name;
      return;
    }
    await change(() => ({ name }));
  }

  async function linkMuscleGroup(muscleGroupId: string, choice: string): Promise<void> {
    const type = LINK_TYPES.find((candidate) => candidate === choice);
    const link = type ? [{ type, muscle_group_id: muscleGroupId }] : [];
    await change(({ muscle_groups }) => ({
      muscle_groups: [
        ...muscle_groups.filter((item) => item.muscle_group_id !== muscleGroupId),
        ...link,
      ],
    }));
  }

  async function addVariant(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = newVariant.trim();
    if (name === "") return;
    newVariant = "";
    await change(({ variants }) => ({
      variants: [...variants, { id: crypto.randomUUID(), name }],
    }));
  }

  async function renameVariant(id: string, input: HTMLInputElement): Promise<void> {
    const name = input.value.trim();
    if (name === "") return;
    await change(({ variants }) => ({
      variants: variants.map((item) => (item.id === id ? { id, name } : item)),
    }));
  }

  async function removeVariant(id: string): Promise<void> {
    if (await isVariantUsed(id)) {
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
      <input
        type="text"
        value={exercise.name}
        onchange={(event) => rename(event.currentTarget)}
      />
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
        <input
          type="text"
          class="grow"
          aria-label={copy.library_variant_label}
          value={variant.name}
          onchange={(event) => renameVariant(variant.id, event.currentTarget)}
        />
        <button
          type="button"
          class="icon quiet"
          aria-label={copy.shared_remove_label({ name: variant.name })}
          onclick={() => removeVariant(variant.id)}
        >
          ✕
        </button>
      </div>
    {/each}
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    <form class="row" onsubmit={addVariant}>
      <input
        type="text"
        class="grow"
        aria-label={copy.library_new_variant_label}
        placeholder={copy.library_new_variant}
        bind:value={newVariant}
      />
      <button>{copy.library_add_variant}</button>
    </form>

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
