<script lang="ts">
  import * as copy from "../copy.generated.ts";
  import type { Block } from "@sabi/core/models/program";
  import type { Session } from "@sabi/core/models/session";
  import { blockSets, loggedSets } from "../training/sets.ts";
  import { currentBlockId } from "../state/current-block.ts";
  import { moveItem } from "../training/blocks.ts";

  import ConfirmButton from "../components/controls/ConfirmButton.svelte";
  import ExercisePicker, { type ExerciseChoice } from "../components/controls/ExercisePicker.svelte";
  import MoveButtons from "../components/controls/MoveButtons.svelte";
  import RestBar from "../components/workout/RestBar.svelte";
  import SetRow from "../components/workout/SetRow.svelte";
  import { exerciseLabel } from "../wording/labels.ts";
  import {
    appendBlock,
    appendSet,
    discardWorkout,
    endWorkout,
    liveSets,
    removeBlock,
    reorderBlocks,
    substitute,
  } from "../db/workouts.ts";
  import { clock } from "../state/clock.ts";
  import { blockKind, formatClock, secondsBetween } from "../wording/format.ts";
  import { restTimer } from "../state/rest-timer.svelte.ts";
  import { goTo } from "../state/route.ts";

  const DEFAULT_REST_SECONDS = 120;

  const { session }: { session: Session } = $props();

  const setsQuery = $derived(liveSets(session.id));
  const sets = $derived(setsQuery.items ?? []);
  let pickedId = $state<string | null>(null);

  const currentId = $derived(currentBlockId({ blocks: session.blocks, sets, pickedId }));
  const current = $derived(session.blocks.find((block) => block.id === currentId) ?? null);
  const currentSets = $derived(current ? blockSets(current.id, sets) : []);
  const loggedCount = $derived(loggedSets(sets).length);

  function blockTitle(block: Block): string {
    return block.exercises.map((exercise) => exerciseLabel(exercise)).join(" + ");
  }

  function progress(block: Block): string {
    const own = blockSets(block.id, sets);
    return `${loggedSets(own).length}/${own.length}`;
  }

  function startRest(pendingCount: number, seconds: number): void {
    if ([pendingCount, seconds].every((value) => value > 0)) {
      restTimer.start(seconds);
    }
  }

  function rest(block: Block, setId: string): void {
    const pending = sets
      .filter((set) => set.completed_at === null)
      .filter((set) => set.id !== setId);
    pickedId = pending.some((set) => set.block_id === block.id) ? pickedId : null;
    startRest(pending.length, block.rest_seconds);
  }

  async function add(choices: readonly ExerciseChoice[]): Promise<void> {
    const block = await appendBlock(session.id, choices);
    pickedId = block.id;
  }

  type SwapParams = { block: Block; index: number; choices: readonly ExerciseChoice[] };

  async function swap({ block, index, choices }: SwapParams): Promise<void> {
    const [choice] = choices;
    if (choice) {
      await substitute({ sessionId: session.id, block, index, choice });
    }
  }

  async function discard(): Promise<void> {
    restTimer.stop();
    await discardWorkout(session.id);
    goTo({ page: "home" });
  }

  async function end(): Promise<void> {
    if (loggedCount === 0) {
      await discard();
      return;
    }
    restTimer.stop();
    await endWorkout(session.id);
    goTo({ page: "history", id: session.id });
  }
</script>

<main class="page">
  <header class="row">
    <div class="grow">
      <h1>{session.name}</h1>
      <p class="muted numeric" role="timer" aria-label={copy.workout_time_label}>
        {formatClock(secondsBetween(session.started_at, clock.now))}
      </p>
    </div>
    <ConfirmButton
      class="quiet danger"
      title={copy.workout_discard_title}
      message={copy.workout_discard_message}
      confirmLabel={copy.workout_discard}
      onconfirm={discard}
    >
      {copy.workout_discard}
    </ConfirmButton>
    <ConfirmButton
      class="primary"
      title={copy.workout_end_title}
      message={loggedCount === 0
        ? copy.workout_end_nothing_done
        : copy.workout_end_message({ done: loggedCount, total: sets.length })}
      confirmLabel={copy.workout_end_confirm}
      onconfirm={end}
    >
      {copy.workout_end}
    </ConfirmButton>
  </header>

  {#if current}
    <section class="card" aria-label={copy.workout_current_label}>
      {#if blockKind(current)}<p class="muted">{blockKind(current)}</p>{/if}
      {#each current.exercises as exercise, index (index)}
        {@const name = exerciseLabel(exercise)}
        <div class="row">
          <h2 class="grow">{name}</h2>
          <ExercisePicker
            title={copy.workout_substitute_label({ name })}
            label={copy.workout_substitute_label({ name })}
            class="quiet"
            onpick={(choices) => swap({ block: current, index, choices })}
          >
            {copy.workout_substitute}
          </ExercisePicker>
        </div>
      {/each}
      <div class="columns muted" aria-hidden="true">
        <span></span><span>{copy.workout_load}</span><span>{copy.workout_reps}</span><span></span>
      </div>
      <ol class="stack">
        {#each currentSets as set, index (set.id)}
          <SetRow {set} block={current} number={index + 1} onlogged={() => rest(current, set.id)} />
        {/each}
      </ol>
      <button onclick={() => appendSet(session.id, current)}>{copy.workout_add_set}</button>
    </section>
  {:else}
    <p class="muted">{copy.workout_empty}</p>
  {/if}

  <section class="stack">
    <h2>{copy.workout_schedule_title}</h2>
    <ol class="stack">
      {#each session.blocks as block, index (block.id)}
        {@const title = blockTitle(block)}
        <li class={["scheduled", { current: block.id === currentId }]}>
          <button
            class="quiet select"
            aria-current={block.id === currentId ? "step" : undefined}
            onclick={() => (pickedId = block.id)}
          >
            <span class="grow">{title}</span>
            <span class="muted numeric">{progress(block)}</span>
          </button>
          <MoveButtons
            name={title}
            {index}
            count={session.blocks.length}
            onmove={(to) =>
              reorderBlocks(session.id, (blocks) => moveItem({ items: blocks, from: index, to }))}
          />
          <ConfirmButton
            class="icon quiet"
            label={copy.shared_remove_label({ name: title })}
            title={copy.workout_remove_title({ name: title })}
            message={copy.workout_remove_message}
            confirmLabel={copy.shared_remove}
            onconfirm={() => removeBlock(session.id, block.id)}
          >
            ✕
          </ConfirmButton>
        </li>
      {/each}
    </ol>
    <ExercisePicker title={copy.workout_add_title} isMultiple onpick={add}>{copy.shared_add_exercise}</ExercisePicker>
  </section>

  <RestBar restSeconds={current?.rest_seconds || DEFAULT_REST_SECONDS} />
</main>

<style>
  .columns {
    display: grid;
    grid-template-columns: 1.25rem repeat(2, minmax(0, 1fr)) 3.5rem;
    gap: 0.5rem;
    text-align: center;
  }

  .scheduled {
    display: flex;
    align-items: center;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .current {
    border-color: var(--accent);
  }

  .select {
    flex: 1 1 0;
    min-width: 0;
    text-align: start;
    font-weight: 400;
  }

  .current .select {
    font-weight: 600;
  }
</style>
