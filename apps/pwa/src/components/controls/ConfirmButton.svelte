<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  import type { Snippet } from "svelte";

  type Props = {
    title: string;
    message: string;
    confirmLabel: string;
    onconfirm: () => Promise<void>;
    children: Snippet;
    class?: string;
    label?: string;
  };

  const props: Props = $props();
  const titleId = $props.id();

  let dialog: HTMLDialogElement;

  async function confirm(): Promise<void> {
    dialog.close();
    await props.onconfirm();
  }
</script>

<button
  type="button"
  class={props.class}
  aria-label={props.label}
  onclick={() => dialog.showModal()}
>
  {@render props.children()}
</button>

<dialog bind:this={dialog} aria-labelledby={titleId} closedby="any">
  <div class="stack">
    <h2 id={titleId}>{props.title}</h2>
    <p>{props.message}</p>
    <div class="row">
      <button type="button" class="grow" onclick={() => dialog.close()}>{copy.shared_cancel}</button>
      <button type="button" class="grow primary" onclick={confirm}>{props.confirmLabel}</button>
    </div>
  </div>
</dialog>
