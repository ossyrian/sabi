import Type, { type Static } from "typebox";

export const messageResponseSchema = Type.Object({ message: Type.String() });

export type MessageResponse = Static<typeof messageResponseSchema>;
