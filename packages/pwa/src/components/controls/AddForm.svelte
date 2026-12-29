<script lang="ts">
  type Props = {
    placeholder: string;
    action: string;
    onadd: (name: string) => Promise<void>;
    label?: string;
  };

  const { placeholder, action, onadd, label = placeholder }: Props = $props();

  let text = $state("");

  async function add(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = text.trim();
    text = "";
    if (name !== "") {
      await onadd(name);
    }
  }
</script>

<form class="row" onsubmit={add}>
  <input aria-label={label} {placeholder} bind:value={text} />
  <button>{action}</button>
</form>
