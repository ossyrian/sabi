<script lang="ts">
  type Props = {
    label: string;
    value: number | null;
    onchange: (value: number | null) => Promise<void>;
    placeholder?: string;
    isWhole?: boolean;
    isRequired?: boolean;
  };

  const { label, value, onchange, placeholder, isWhole, isRequired }: Props = $props();

  function parse(text: string): number | null {
    const number = Number(text.trim().replace(",", "."));
    const isValid = number >= 0 && (!isWhole || Number.isInteger(number));
    return text.trim() !== "" && isValid ? number : null;
  }

  async function save(event: Event & { currentTarget: HTMLInputElement }): Promise<void> {
    const input = event.currentTarget;
    const entered = parse(input.value);
    if (entered === null && (isRequired || input.value.trim() !== "")) {
      input.value = String(value ?? "");
      return;
    }
    await onchange(entered);
  }
</script>

<input
  type="text"
  class="numeric"
  inputmode={isWhole ? "numeric" : "decimal"}
  autocomplete="off"
  aria-label={label}
  value={value ?? ""}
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
