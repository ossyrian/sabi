import Type from "typebox";

export const id = Type.String({ minLength: 1 });
export const name = Type.String({ pattern: "\\S" });
export const notes = Type.Union([Type.String({ minLength: 1 }), Type.Null()], { default: null });
export const load = Type.Union([Type.Number({ minimum: 0 }), Type.Null()], { default: null });
export const timestamp = Type.String({ format: "date-time" });
export const optionalId = Type.Union([id, Type.Null()], { default: null });
export const optionalTimestamp = Type.Union([timestamp, Type.Null()], { default: null });
