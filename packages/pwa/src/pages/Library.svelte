<script lang="ts">
  import * as copy from "../copy.generated.ts";
  import type { Progression } from "@sabi/core/models/progression";

  import AddForm from "../components/controls/AddForm.svelte";
  import ExerciseEditor from "../components/library/ExerciseEditor.svelte";
  import ProgressionEditor from "../components/library/ProgressionEditor.svelte";
  import {
    createExercise,
    createMuscleGroup,
    library,
    removeMuscleGroup,
  } from "../db/library.ts";
  import { listMuscleGroups } from "../wording/labels.ts";

  let draft = $state.raw<Progression | null>(null);
  let problem = $state<string | null>(null);

  function isTaken(name: string, items: readonly { name: string }[]): boolean {
    return items.some((item) => item.name.toLowerCase() === name.toLowerCase());
  }

  function nameProblem(name: string): string | null {
    return isTaken(name, library.activeExercises) ? copy.library_exercise_exists({ name }) : null;
  }

  async function addExercise(name: string): Promise<void> {
    problem = nameProblem(name);
    if (problem === null) {
      await createExercise(name);
    }
  }

  async function addMuscleGroup(name: string): Promise<void> {
    if (!isTaken(name, listMuscleGroups())) {
      await createMuscleGroup(name);
    }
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
    <AddForm
      placeholder={copy.library_new_exercise}
      action={copy.shared_add_exercise}
      onadd={addExercise}
    />
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    {#each library.activeExercises as exercise (exercise.id)}
      <ExerciseEditor {exercise} />
    {/each}
  </section>

  <section class="stack">
    <h1>{copy.library_progressions_title}</h1>
    <p class="muted">{copy.library_progressions_help}</p>
    {#each library.progressions as progression (progression.id)}
      <ProgressionEditor {progression} />
    {/each}
    {#if draft}
      {#key draft.id}
        <ProgressionEditor progression={draft} isNew onsaved={() => (draft = null)} />
      {/key}
    {:else}
      <button onclick={addProgression}>{copy.library_add_progression}</button>
    {/if}
  </section>

  <section class="stack">
    <h1>{copy.library_custom_groups_title}</h1>
    <ul class="stack">
      {#each library.customMuscleGroups as group (group.id)}
        <li class="row">
          <span class="grow">{group.name}</span>
          <button
            class="quiet danger"
            aria-label={copy.shared_delete_label({ name: group.name })}
            onclick={() => removeMuscleGroup(group.id)}
          >
            {copy.shared_delete}
          </button>
        </li>
      {/each}
    </ul>
    <AddForm
      label={copy.library_new_group_label}
      placeholder={copy.library_new_group}
      action={copy.library_add_group}
      onadd={addMuscleGroup}
    />
  </section>
</main>
