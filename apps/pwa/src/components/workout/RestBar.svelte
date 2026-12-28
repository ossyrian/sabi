<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import { formatClock } from "../../wording/format.ts";
  import { restTimer } from "../../state/rest-timer.svelte.ts";

  const EXTENSION_SECONDS = 30;

  const { restSeconds }: { restSeconds: number } = $props();

  const remaining = $derived(restTimer.remainingSeconds);
  const isOver = $derived(remaining !== null && remaining <= 0);
</script>

<section class={["rest", { over: isOver }]} aria-label={copy.workout_rest_label}>
  {#if remaining === null}
    <span class="grow muted">{copy.workout_rest}</span>
    <button type="button" onclick={() => restTimer.start(restSeconds)}>
      {copy.workout_rest_start({ time: formatClock(restSeconds) })}
    </button>
  {:else}
    <span class="grow">
      <span class="time numeric" role="timer">{formatClock(remaining)}</span>
      <span class="muted">{isOver ? copy.workout_rest_over : copy.workout_rest}</span>
    </span>
    <button
      type="button"
      aria-label={copy.workout_rest_extend_label}
      onclick={() => restTimer.extend(EXTENSION_SECONDS)}
    >
      {copy.workout_rest_extend}
    </button>
    <button type="button" onclick={() => restTimer.stop()}>{isOver ? copy.workout_rest_done : copy.workout_rest_skip}</button>
    <progress max={restTimer.totalSeconds} value={Math.max(0, remaining)} aria-hidden="true"
    ></progress>
  {/if}
</section>

<style>
  .rest {
    position: sticky;
    bottom: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--sunken);
    padding: 0.5rem 0.75rem;
    margin-bottom: env(safe-area-inset-bottom);
  }

  .over {
    border-color: var(--accent);
  }

  .time {
    font-size: 1.5rem;
    font-weight: 700;
  }

  .over .time {
    color: var(--accent);
  }

  progress {
    flex-basis: 100%;
    height: 0.25rem;
    accent-color: var(--accent);
  }
</style>
