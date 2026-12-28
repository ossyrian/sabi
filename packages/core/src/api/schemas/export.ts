import Type, { type Static } from "typebox";

import { SNAPSHOT_FORMATS } from "../../io/snapshot/formats.ts";

export const exportQuerySchema = Type.Object({ format: Type.Enum([...SNAPSHOT_FORMATS]) });

export type ExportQuery = Static<typeof exportQuerySchema>;
