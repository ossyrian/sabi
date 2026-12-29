import { rejectedWrites as rejectedWritesTable } from "@sabi/core/db/powersync/tables";
import { desc, eq } from "drizzle-orm";

import { database } from "./connection.ts";
import { LiveQuery } from "./live-query.ts";

export const rejectedWrites = new LiveQuery(
  database.select().from(rejectedWritesTable).orderBy(desc(rejectedWritesTable.rejected_at)),
);

export async function removeRejectedWrite(id: string): Promise<void> {
  await database.delete(rejectedWritesTable).where(eq(rejectedWritesTable.id, id));
}
