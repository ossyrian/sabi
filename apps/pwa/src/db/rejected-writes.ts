import { watch } from "./live-query.ts";

export const rejectedWrites = watch({
  table: "rejected_writes",
  clauses: "order by rejected_at desc",
});
