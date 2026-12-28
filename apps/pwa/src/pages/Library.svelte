<script lang="ts">
  import * as copy from "../copy.generated.ts";
  import type { Progression } from "@sabi/core";

  import ExerciseEditor from "../components/library/ExerciseEditor.svelte";
  import ProgressionEditor from "../components/library/ProgressionEditor.svelte";
  import { createExercise, library } from "../db/library.ts";
  import * as rows from "../db/rows.ts";
  import { listMuscleGroups } from "../wording/labels.ts";

  let newExercise = $state("");
  let newMuscleGroup = $state("");
  let draft = $state.raw<Progression | null>(null);
  let problem = $state<string | null>(null);

  function isTaken(name: string, items: readonly { name: string }[]): boolean {
    return items.some((item) => item.name.toLowerCase() === name.toLowerCase());
  }

  async function addExercise(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = newExercise.trim();
    if (name === "") return;
    problem = isTaken(name, library.activeExercises) ? copy.library_exercise_exists({ name }) : null;
    if (problem) return;
    newExercise = "";
    await createExercise(name);
  }

  async function addMuscleGroup(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = newMuscleGroup.trim();
    if (name === "" || isTaken(name, listMuscleGroups())) return;
    const created_at = new Date().toISOString();
    newMuscleGroup = "";
    await rows.add("muscle_groups", { id: crypto.randomUUID(), name, created_at });
  }

  function addProgression(): void {
    draft = {
      id: crypto.randomUUID(),
      name: copy.library_progression_default_name,
      expression: "reps >= reps_max ? load + 2.5 : load",
      created_at: new Date().toISOString(),
    };
  }
</script>

<main class="page">
  <section class="stack">
    <h1>{copy.library_exercises_title}</h1>
    <form class="row" onsubmit={addExercise}>
      <input
        type="text"
        class="grow"
        aria-label={copy.library_new_exercise}
        placeholder={copy.library_new_exercise}
        bind:value={newExercise}
      />
      <button>{copy.shared_add_exercise}</button>
    </form>
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    {#each library.activeExercises as exercise (exercise.id)}
      <ExerciseEditor {exercise} />
    {/each}
  </section>

  <section class="stack">
    <h1>{copy.library_progressions_title}</h1>
    <p class="muted">
      {copy.library_progressions_help}
    </p>
    {#each library.progressions as progression (progression.id)}
      <ProgressionEditor {progression} />
    {/each}
    {#if draft}
      {#key draft.id}
        <ProgressionEditor progression={draft} isNew onsaved={() => (draft = null)} />
      {/key}
    {:else}
      <button type="button" onclick={addProgression}>{copy.library_add_progression}</button>
    {/if}
  </section>

  <section class="stack">
    <h1>{copy.library_custom_groups_title}</h1>
    <ul class="stack">
      {#each library.customMuscleGroups as group (group.id)}
        <li class="row spread">
          <span class="grow">{group.name}</span>
          <button
            type="button"
            class="quiet danger"
            aria-label={copy.shared_delete_label({ name: group.name })}
            onclick={() => rows.remove("muscle_groups", group.id)}
          >
            {copy.shared_delete}
          </button>
        </li>
      {/each}
    </ul>
    <form class="row" onsubmit={addMuscleGroup}>
      <input
        type="text"
        class="grow"
        aria-label={copy.library_new_group_label}
        placeholder={copy.library_new_group}
        bind:value={newMuscleGroup}
      />
      <button>{copy.library_add_group}</button>
    </form>
  </section>
</main>
