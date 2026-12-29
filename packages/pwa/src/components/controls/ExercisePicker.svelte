<script lang="ts" module>
  import type { Prescription } from "@sabi/core/models/program";

  export type ExerciseChoice = Pick<Prescription, "exercise_id" | "variant_id">;
</script>

<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Snippet } from "svelte";

  import { createExercise, library } from "../../db/library.ts";
  import { exerciseLabel } from "../../wording/labels.ts";

  type Props = {
    title: string;
    onpick: (choices: readonly ExerciseChoice[]) => Promise<void>;
    children: Snippet;
    isMultiple?: boolean;
    class?: string;
    label?: string;
  };

  const props: Props = $props();
  const titleId = $props.id();

  let dialog: HTMLDialogElement;
  let search = $state("");
  let picked = $state.raw<readonly ExerciseChoice[]>([]);

  const choices = $derived(
    library.activeExercises.flatMap((exercise): ExerciseChoice[] => [
      { exercise_id: exercise.id, variant_id: null },
      ...exercise.variants.map((variant) => ({ exercise_id: exercise.id, variant_id: variant.id })),
    ]),
  );
  const words = $derived(search.toLowerCase().split(/\s+/).filter(Boolean));
  const matches = $derived(
    choices.filter((choice) => {
      const label = exerciseLabel(choice).toLowerCase();
      return words.every((word) => label.includes(word));
    }),
  );
  const newName = $derived(search.trim());
  const canCreate = $derived(
    newName !== "" &&
      !library.activeExercises.some(({ name }) => name.toLowerCase() === newName.toLowerCase()),
  );
  const addLabel = $derived(
    [copy.picker_add, copy.picker_add, copy.picker_add_superset][picked.length] ?? copy.picker_add_circuit({ count: picked.length }),
  );

  function open(): void {
    search = "";
    picked = [];
    dialog.showModal();
  }

  function isSame(left: ExerciseChoice, right: ExerciseChoice): boolean {
    return left.exercise_id === right.exercise_id && left.variant_id === right.variant_id;
  }

  async function finish(result: readonly ExerciseChoice[]): Promise<void> {
    dialog.close();
    await props.onpick(result);
  }

  function toggle(choice: ExerciseChoice): readonly ExerciseChoice[] {
    const others = picked.filter((item) => !isSame(item, choice));
    return others.length === picked.length ? [...picked, choice] : others;
  }

  async function choose(choice: ExerciseChoice): Promise<void> {
    if (props.isMultiple) {
      picked = toggle(choice);
      return;
    }
    await finish([choice]);
  }

  async function create(): Promise<void> {
    const name = newName;
    search = "";
    const exercise = await createExercise(name);
    await choose({ exercise_id: exercise.id, variant_id: null });
  }
</script>

<button class={props.class} aria-label={props.label} onclick={open}>
  {@render props.children()}
</button>

<dialog bind:this={dialog} aria-labelledby={titleId} closedby="any">
  <div class="stack">
    <div class="row">
      <h2 id={titleId} class="grow">{props.title}</h2>
      <button class="quiet" onclick={() => dialog.close()}>{copy.shared_close}</button>
    </div>
    <input
      type="search"
      aria-label={copy.picker_search_label}
      placeholder={copy.picker_search}
      bind:value={search}
    />
    <ul class="stack choices">
      {#each matches as choice (`${choice.exercise_id}/${choice.variant_id}`)}
        {@const order = picked.findIndex((item) => isSame(item, choice)) + 1}
        <li>
          <button
            class={["choice", { picked: order > 0 }]}
            aria-pressed={props.isMultiple ? order > 0 : undefined}
            onclick={() => choose(choice)}
          >
            <span class="grow">{exerciseLabel(choice)}</span>
            {#if order > 0}<span class="numeric" aria-hidden="true">{order}</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
    {#if canCreate}
      <button onclick={create}>{copy.picker_create({ name: newName })}</button>
    {:else if matches.length === 0}
      <p class="muted">{copy.picker_empty}</p>
    {/if}
    {#if props.isMultiple}
      <button
        class="primary"
        disabled={picked.length === 0}
        onclick={() => finish(picked)}
      >
        {addLabel}
      </button>
    {/if}
  </div>
</dialog>

<style>
  .choices {
    gap: 0.25rem;
    max-height: 45dvh;
    overflow-y: auto;
  }

  .choice {
    width: 100%;
    text-align: start;
    font-weight: 400;
  }

  .picked {
    border-color: var(--accent);
    font-weight: 600;
  }
</style>
