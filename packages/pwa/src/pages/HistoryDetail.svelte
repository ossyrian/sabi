<script lang="ts">
  import * as copy from "../copy.generated.ts";
  import type { Block } from "@sabi/core/models/program";
  import type { SetEntry } from "@sabi/core/models/workout-set";
  import { blockSets } from "../training/sets.ts";
  import { performanceKey } from "../training/performance.ts";

  import { exerciseLabel } from "../wording/labels.ts";
  import { liveSession, liveSets } from "../db/workouts.ts";
  import {
    blockKind,
    formatClock,
    formatDate,
    formatEntry,
    secondsBetween,
  } from "../wording/format.ts";
  import { routeHref } from "../state/route.ts";

  type DoneExercise = { readonly key: string; readonly label: string; readonly entries: SetEntry[] };

  const { id }: { id: string } = $props();

  const sessionQuery = $derived(liveSession(id));
  const setsQuery = $derived(liveSets(id));
  const session = $derived(sessionQuery.items?.[0] ?? null);
  const sets = $derived(setsQuery.items ?? []);

  function doneExercises(block: Block): DoneExercise[] {
    const entries = blockSets(block.id, sets).flatMap((set): SetEntry[] => [...set.entries]);
    const byExercise = Map.groupBy(entries, (entry) =>
      performanceKey(entry.exercise_id, entry.variant_id),
    );
    return [...byExercise].flatMap(([key, [first, ...rest]]) =>
      first ? [{ key, label: exerciseLabel(first), entries: [first, ...rest] }] : [],
    );
  }
</script>

<main class="page">
  <a href={routeHref({ page: "home" })}>{copy.shared_back}</a>
  {#if session}
    <header>
      <h1>{session.name}</h1>
      <p class="muted numeric">
        {session.ended_at === null
          ? formatDate(session.started_at)
          : copy.history_date_and_time({
              date: formatDate(session.started_at),
              time: formatClock(secondsBetween(session.started_at, Date.parse(session.ended_at))),
            })}
      </p>
    </header>
    {#each session.blocks as block (block.id)}
      {@const exercises = doneExercises(block)}
      {#if exercises.length > 0}
        <section class="card">
          {#if blockKind(block)}<p class="muted">{blockKind(block)}</p>{/if}
          {#each exercises as exercise (exercise.key)}
            <div>
              <h2>{exercise.label}</h2>
              <ol class="row numeric">
                {#each exercise.entries as entry, index (index)}
                  <li class="set">{formatEntry(entry)}</li>
                {/each}
              </ol>
            </div>
          {/each}
        </section>
      {/if}
    {/each}
  {:else if sessionQuery.items}
    <p class="muted">{copy.history_missing}</p>
  {/if}
</main>

<style>
  .set {
    border-radius: var(--radius);
    background: var(--sunken);
    padding: 0.25rem 0.625rem;
  }
</style>
