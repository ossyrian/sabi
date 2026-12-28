<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import { rejectedWrites } from "../../db/rejected-writes.ts";
  import * as rows from "../../db/rows.ts";
  import { formatDate } from "../../wording/format.ts";

  const rejected = $derived(rejectedWrites.items ?? []);

  function indent(json: string): string {
    return JSON.stringify(JSON.parse(json), null, 2);
  }
</script>

{#if rejected.length > 0}
  <section class="card" aria-label={copy.data_rejected_title}>
    <h2>{copy.data_rejected_title}</h2>
    <p>{copy.data_rejected_help}</p>
    <ul class="stack">
      {#each rejected as write (write.id)}
        <li class="stack">
          <div class="row spread">
            <span class="grow">{formatDate(write.rejected_at)}</span>
            <button type="button" onclick={() => rows.remove("rejected_writes", write.id)}>
              {copy.data_rejected_dismiss}
            </button>
          </div>
          <p class="error">{write.message}</p>
          <details>
            <summary>{copy.data_rejected_details}</summary>
            <pre>{indent(write.operations)}</pre>
          </details>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  summary {
    cursor: pointer;
  }

  pre {
    overflow-x: auto;
    border-radius: var(--radius);
    background: var(--sunken);
    padding: 0.75rem;
    font-size: 0.8125rem;
  }
</style>
