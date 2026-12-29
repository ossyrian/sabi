import type { Block } from "@sabi/core/types/program";
import type { WorkoutSet } from "@sabi/core/types/workout-set";

export type CurrentBlockParams = {
  readonly blocks: readonly Block[];
  readonly sets: readonly WorkoutSet[];
  readonly pickedId: string | null;
};

export function currentBlockId(params: CurrentBlockParams): string | null {
  const { blocks, sets, pickedId } = params;
  const pendingIds = new Set(
    sets.filter((set) => set.completed_at === null).map((set) => set.block_id),
  );
  const [currentId = null] = [
    ...blocks.filter(({ id }) => id === pickedId),
    ...blocks.filter(({ id }) => pendingIds.has(id)),
    ...blocks.slice(-1),
  ].map(({ id }) => id);
  return currentId;
}
