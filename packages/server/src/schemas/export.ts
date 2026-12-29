import Type from "typebox";

export const ExportRequest = Type.Object({
  format: Type.Union([Type.Literal("csv"), Type.Literal("jsonl")]),
});
