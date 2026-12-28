<script lang="ts">
  import * as copy from "../copy.generated.ts";
  import type { PlannedSession, Program } from "@sabi/core";

  import { createProgram, programs } from "../db/programs.ts";
  import { activeSession, history, startWorkout } from "../db/workouts.ts";
  import { clock } from "../state/clock.ts";
  import { formatDate, formatDaysAgo, formatClock, secondsBetween } from "../wording/format.ts";
  import { goTo, routeHref } from "../state/route.ts";

  const PAGE_SIZE = 20;

  let shownCount = $state(PAGE_SIZE);

  const active = $derived(activeSession.items?.[0] ?? null);
  const logged = $derived(history.items ?? []);

  function lastDone(planned: PlannedSession): string {
    const last = logged.find(({ session }) => session.planned_session_id === planned.id);
    return last ? formatDaysAgo(last.session.started_at, clock.now) : copy.home_never_done;
  }

  async function start(program: Program, planned: PlannedSession): Promise<void> {
    await startWorkout(program, planned);
    goTo({ page: "workout" });
  }

  async function addProgram(): Promise<void> {
    const program = await createProgram(copy.program_default_name);
    goTo({ page: "program", id: program.id });
  }
</script>

<main class="page">
  {#if active}
    <a class="button primary" href={routeHref({ page: "workout" })}>
      {copy.home_resume({ name: active.name })}
      <span class="numeric">
        {formatClock(secondsBetween(active.started_at, clock.now))}
      </span>
    </a>
  {/if}

  <section class="stack">
    <div class="row spread">
      <h1>{copy.home_programs_title}</h1>
      <button type="button" onclick={addProgram}>{copy.home_new_program}</button>
    </div>
    {#each programs.items ?? [] as program (program.id)}
      <article class="card">
        <div class="row spread">
          <h2 class="grow">{program.name}</h2>
          <a href={routeHref({ page: "program", id: program.id })} aria-label={copy.home_edit_program_label({ name: program.name })}>
            {copy.home_edit_program}
          </a>
        </div>
        {#if program.notes}<p class="muted">{program.notes}</p>{/if}
        <ul class="stack">
          {#each program.sessions as planned (planned.id)}
            <li class="row spread">
              <span class="grow">
                {planned.name}
                <span class="muted">{lastDone(planned)}</span>
              </span>
              <button
                type="button"
                class={{ primary: !active }}
                aria-label={copy.home_start_label({ name: planned.name })}
                disabled={active !== null || planned.blocks.length === 0}
                onclick={() => start(program, planned)}
              >
                {copy.home_start}
              </button>
            </li>
          {:else}
            <li class="muted">{copy.home_program_empty}</li>
          {/each}
        </ul>
      </article>
    {:else}
      <p class="muted">{copy.home_programs_empty}</p>
    {/each}
  </section>

  <section class="stack">
    <h1>{copy.home_history_title}</h1>
    <ul class="stack">
      {#each logged.slice(0, shownCount) as { session, setCount } (session.id)}
        <li>
          <a class="entry" href={routeHref({ page: "history", id: session.id })}>
            <span class="grow">{session.name}</span>
            <span class="muted numeric">{setCount === 1 ? copy.home_history_sets_one : copy.home_history_sets_other({ count: setCount })}</span>
            <span class="muted">{formatDate(session.started_at)}</span>
          </a>
        </li>
      {:else}
        <li class="muted">{copy.home_history_empty}</li>
      {/each}
    </ul>
    {#if logged.length > shownCount}
      <button type="button" onclick={() => (shownCount += PAGE_SIZE)}>{copy.home_history_more}</button>
    {/if}
  </section>
</main>

<style>
  .entry {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.75rem;
    border-bottom: 1px solid var(--line);
    padding-block: 0.625rem;
    color: inherit;
    text-decoration: none;
  }
</style>
