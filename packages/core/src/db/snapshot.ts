import type { Engine, ExistingRows } from "./engine.ts";
import { TABLE_NAMES, type TableName, type TableRows } from "./tables.ts";

export type Snapshot = { [Table in TableName]: TableRows[Table][] };

export function snapshotSize(snapshot: Snapshot): number {
  return TABLE_NAMES.reduce((total, table) => total + snapshot[table].length, 0);
}

export async function loadSnapshot(engine: Engine): Promise<Snapshot> {
  return engine.transaction(async (transaction) => ({
    muscle_groups: await transaction.read({ table: "muscle_groups" }),
    exercises: await transaction.read({ table: "exercises" }),
    progressions: await transaction.read({ table: "progressions" }),
    programs: await transaction.read({ table: "programs" }),
    sessions: await transaction.read({ table: "sessions" }),
    sets: await transaction.read({ table: "sets" }),
    rejected_writes: await transaction.read({ table: "rejected_writes" }),
  }));
}

type SaveTableParams<Table extends TableName> = SaveSnapshotParams & {
  readonly table: Table;
};

async function saveTable<Table extends TableName>(params: SaveTableParams<Table>): Promise<void> {
  const { engine, table, snapshot, existing } = params;
  await engine.write({ table, rows: snapshot[table], existing });
}

export type SaveSnapshotParams = {
  readonly engine: Engine;
  readonly snapshot: Snapshot;
  readonly existing: ExistingRows;
};

export async function saveSnapshot(params: SaveSnapshotParams): Promise<void> {
  const { engine, snapshot, existing } = params;
  await engine.transaction(async (transaction) => {
    for (const table of TABLE_NAMES) {
      await saveTable({ engine: transaction, table, snapshot, existing });
    }
  });
}
