<script lang="ts">
  import * as copy from "../copy.generated.ts";
  import ConfirmButton from "../components/controls/ConfirmButton.svelte";
  import ProgramVisual from "../components/program/ProgramVisual.svelte";
  import { programs } from "../db/programs.ts";
  import * as rows from "../db/rows.ts";
  import { goTo, routeHref } from "../state/route.ts";

  const { id }: { id: string } = $props();

  let isYaml = $state(false);

  const program = $derived(programs.items?.find((item) => item.id === id) ?? null);

  async function remove(): Promise<void> {
    await rows.remove("programs", id);
    goTo({ page: "home" });
  }
</script>

<main class="page">
  <a href={routeHref({ page: "home" })}>{copy.shared_back}</a>
  {#if program}
    <header class="row spread">
      <h1 class="grow">{program.name}</h1>
      <div class="row" role="group" aria-label={copy.program_editor_label}>
        <button type="button" aria-pressed={!isYaml} onclick={() => (isYaml = false)}>
          {copy.program_visual}
        </button>
        <button type="button" aria-pressed={isYaml} onclick={() => (isYaml = true)}>
          {copy.program_yaml}
        </button>
      </div>
    </header>
    {#if isYaml}
      {#await import("../components/program/ProgramYaml.svelte") then { default: ProgramYaml }}
        <ProgramYaml {program} />
      {/await}
    {:else}
      <ProgramVisual {program} />
    {/if}
    <ConfirmButton
      class="quiet danger"
      title={copy.program_delete_title({ name: program.name })}
      message={copy.shared_history_kept}
      confirmLabel={copy.shared_delete}
      onconfirm={remove}
    >
      {copy.program_delete}
    </ConfirmButton>
  {:else if programs.items}
    <p class="muted">{copy.program_missing}</p>
  {/if}
</main>

<style>
  [aria-pressed="true"] {
    border-color: var(--accent);
    color: var(--accent);
  }
</style>
