<script lang="ts">
  import * as copy from "./copy.generated.ts";
  import { library } from "./db/library.ts";
  import { sync } from "./sync/connection.svelte.ts";
  import { rejectedWrites } from "./db/rejected-writes.ts";
  import { activeSession } from "./db/workouts.ts";
  import Data from "./pages/Data.svelte";
  import HistoryDetail from "./pages/HistoryDetail.svelte";
  import Home from "./pages/Home.svelte";
  import LibraryPage from "./pages/Library.svelte";
  import ProgramPage from "./pages/Program.svelte";
  import Workout from "./pages/Workout.svelte";
  import { routeHref, router, type Route } from "./state/route.ts";

  const LINKS: readonly { route: Route; label: string }[] = [
    { route: { page: "home" }, label: copy.frame_link_home },
    { route: { page: "library" }, label: copy.frame_link_library },
    { route: { page: "data" }, label: copy.frame_link_data },
  ];

  const route = $derived(router.route);
  const active = $derived(activeSession.items?.[0] ?? null);
  const hasRejectedWrites = $derived((rejectedWrites.items ?? []).length > 0);
  const syncError = $derived(
    sync.serverUrl === null ? null : sync.state.error,
  );
</script>

<header class="bar">
  <a class="brand" href={routeHref({ page: "home" })}>{copy.frame_brand} <span lang="ja">{copy.frame_brand_japanese}</span></a>
  <nav class="row">
    {#each LINKS as link (link.label)}
      <a
        href={routeHref(link.route)}
        aria-current={route.page === link.route.page ? "page" : undefined}
      >
        {link.label}
        {#if link.route.page === "data" && (syncError || hasRejectedWrites)}<span class="alert" aria-label={copy.frame_sync_problem_label}
            >!</span
          >{/if}
      </a>
    {/each}
  </nav>
</header>

<svelte:boundary>
  {#if !library.isLoaded || activeSession.items === null}
    <main class="page"><p class="muted">{copy.frame_loading}</p></main>
  {:else if route.page === "workout" && active}
    {#key active.id}<Workout session={active} />{/key}
  {:else if route.page === "library"}
    <LibraryPage />
  {:else if route.page === "data"}
    <Data />
  {:else if route.page === "program"}
    {#key route.id}<ProgramPage id={route.id} />{/key}
  {:else if route.page === "history"}
    <HistoryDetail id={route.id} />
  {:else}
    <Home />
  {/if}

  {#snippet failed(error, reset)}
    <main class="page">
      <h1>{copy.frame_broken_title}</h1>
      <p class="error">{error instanceof Error ? error.message : String(error)}</p>
      <button type="button" onclick={reset}>{copy.frame_broken_retry}</button>
    </main>
  {/snippet}
</svelte:boundary>

<style>
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    border-bottom: 1px solid var(--line);
    padding: 0.5rem 1rem;
    padding-top: max(0.5rem, env(safe-area-inset-top));
  }

  .brand {
    font-weight: 700;
    color: var(--ink);
    text-decoration: none;
  }

  nav a {
    padding: 0.625rem 0.5rem;
    color: var(--muted);
    text-decoration: none;
  }

  nav a[aria-current] {
    color: var(--accent);
    font-weight: 600;
  }

  .alert {
    color: var(--danger);
    font-weight: 700;
  }
</style>
