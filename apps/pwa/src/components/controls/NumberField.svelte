<script lang="ts">
  type Props = {
    value: number | null;
    onchange: (value: number | null) => Promise<void>;
    label?: string;
    placeholder?: string;
    isWhole?: boolean;
    isRequired?: boolean;
  };

  const { label, value, onchange, placeholder, isWhole, isRequired }: Props = $props();

  const formatted = $derived(String(value ?? ""));
  const isAllowed = $derived(isWhole ? Number.isInteger : Number.isFinite);

  function toNumber(text: string): number {
    return text === "" ? Number.NaN : Number(text.replace(",", "."));
  }

  function parse(text: string): number | null {
    const number = toNumber(text);
    return [number >= 0, isAllowed(number)].every(Boolean) ? number : null;
  }

  function isRefused(text: string): boolean {
    return parse(text) === null && [isRequired, text !== ""].some(Boolean);
  }

  async function save(event: Event & { currentTarget: HTMLInputElement }): Promise<void> {
    const input = event.currentTarget;
    const text = input.value.trim();
    if (isRefused(text)) {
      input.value = formatted;
      return;
    }
    await onchange(parse(text));
  }
</script>

<input
  class="numeric"
  inputmode={isWhole ? "numeric" : "decimal"}
  autocomplete="off"
  aria-label={label}
  value={formatted}
  {placeholder}
  onfocus={(event) => event.currentTarget.select()}
  onchange={save}
/>

<style>
  .numeric {
    text-align: center;
    min-width: 0;
    padding-inline: 0.25rem;
  }
</style>
