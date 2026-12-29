/**
 * This module is the decoder for uploaded rows. It checks the columns of a row against the model
 * of its table and converts them to the types of the model.
 * @module
 */
import Type, { type TSchema } from "typebox";
import { AssertError, DecodeUnsafe, Value } from "typebox/value";

import { jsonFields } from "../../../codecs/json.ts";
import { RejectedRowError } from "../../../errors.ts";
import { SnapshotModel, TableNameModel, type TableName } from "../../../models/snapshot.ts";
import { SetEntryModel, WorkoutSetModel } from "../../../models/workout-set.ts";
import type { Cells } from "./base.ts";

const [SingleSetModel, MultiSetModel] = WorkoutSetModel.anyOf;

const SetColumns = Type.Object({
  ...SingleSetModel.properties,
  type: Type.Union([SingleSetModel.properties.type, MultiSetModel.properties.type]),
  entries: Type.Array(SetEntryModel, { minItems: 1 }),
});

function describeProblem(error: unknown): string {
  return error instanceof AssertError ? JSON.stringify(error.cause.errors) : String(error);
}

function decodeOrReject(decode: () => unknown): Cells {
  try {
    return decode() as Cells;
  } catch (cause) {
    throw new RejectedRowError(describeProblem(cause), { cause });
  }
}

export function requireTrainingTable(name: string): TableName {
  if (!Value.Check(TableNameModel, name)) {
    throw new RejectedRowError(`unknown table: ${name}`);
  }
  return name;
}

export function decodeRow(table: TableName, cells: Cells): Cells {
  const model: TSchema = SnapshotModel.properties[table].items;
  return decodeOrReject(() => Value.Decode(jsonFields(model), cells));
}

function columnsOf(table: TableName): TSchema {
  return table === "sets" ? SetColumns : SnapshotModel.properties[table].items;
}

export function decodeColumns(table: TableName, cells: Cells): Cells {
  const columns = Type.Partial(jsonFields(columnsOf(table)), { additionalProperties: false });
  return decodeOrReject(() => DecodeUnsafe({}, columns, Value.Parse(columns, cells)));
}
