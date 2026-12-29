import Type from "typebox";

export const ImportRequest = Type.Object({
  file: Type.Refine(Type.Unsafe<File>(Type.Unknown()), (file) => file instanceof File),
  existing: Type.Optional(Type.Union([Type.Literal("replace"), Type.Literal("keep")])),
});

export const ImportResponse = Type.Object({ rows: Type.Integer({ minimum: 0 }) });
