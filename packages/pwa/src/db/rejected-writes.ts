import { rows } from "./connection.ts";
import { liveRows } from "./live-query.ts";

export const rejectedWrites = liveRows({ table: "rejected_writes", orderBy: "rejected_at" });

export async function removeRejectedWrite(id: string): Promise<void> {
  await rows.delete({ table: "rejected_writes", where: { id } });
}
