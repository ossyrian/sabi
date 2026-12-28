import type { Block, WorkoutSet } from "@sabi/core";

export type CurrentBlockParams = {
  readonly blocks: readonly Block[];
  readonly sets: readonly WorkoutSet[];
  readonly pickedId: string | null;
};

export function currentBlockId(params: CurrentBlockParams): string | null {
  const { blocks, sets, pickedId } = params;
  if (blocks.some((block) => block.id === pickedId)) return pickedId;
  const pending = blocks.find((block) =>
    sets.some((set) => set.block_id === block.id && set.completed_at === null),
  );
  return pending?.id ?? blocks.at(-1)?.id ?? null;
}
