<script lang="ts">
  import * as copy from "../../copy.generated.ts";
  type Props = {
    name: string;
    index: number;
    count: number;
    onmove: (to: number) => Promise<void>;
  };

  const { name, index, count, onmove }: Props = $props();
</script>

<button
  type="button"
  class="icon quiet"
  aria-label={copy.shared_move_up_label({ name })}
  disabled={index === 0}
  onclick={() => onmove(index - 1)}
>
  ↑
</button>
<button
  type="button"
  class="icon quiet"
  aria-label={copy.shared_move_down_label({ name })}
  disabled={index === count - 1}
  onclick={() => onmove(index + 1)}
>
  ↓
</button>
