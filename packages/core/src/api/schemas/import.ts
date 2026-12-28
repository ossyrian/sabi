import Type, { type Static } from "typebox";

export const importQuerySchema = Type.Object({
  existing: Type.Union([Type.Literal("replace"), Type.Literal("keep")], { default: "replace" }),
});

export const importResponseSchema = Type.Object({ rows: Type.Integer({ minimum: 0 }) });

export type ImportQuery = Static<typeof importQuerySchema>;
export type ImportResponse = Static<typeof importResponseSchema>;
