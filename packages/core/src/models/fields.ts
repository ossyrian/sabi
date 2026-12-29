import Type from "typebox";

export const Id = Type.String({ minLength: 1 });
export const Name = Type.String({ pattern: "\\S" });
export const Notes = Type.Union([Type.String({ minLength: 1 }), Type.Null()], { default: null });
export const Load = Type.Union([Type.Number({ minimum: 0 }), Type.Null()], { default: null });
export const Timestamp = Type.String({ format: "date-time" });
export const OptionalId = Type.Union([Id, Type.Null()], { default: null });
export const OptionalTimestamp = Type.Union([Timestamp, Type.Null()], { default: null });
