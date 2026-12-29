<script lang="ts">
  type Props = { value: string; onrename: (name: string) => Promise<void>; label?: string };

  const { value, onrename, label }: Props = $props();

  async function save(input: HTMLInputElement): Promise<void> {
    const name = input.value.trim();
    if (name === "") {
      input.value = value;
      return;
    }
    await onrename(name);
  }
</script>

<input aria-label={label} {value} onchange={(event) => save(event.currentTarget)} />
