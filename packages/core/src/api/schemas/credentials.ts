import Type, { type Static } from "typebox";

export const credentialsSchema = Type.Object({
  token: Type.String(),
  instance_id: Type.String(),
  api_version: Type.Number(),
});

export type Credentials = Static<typeof credentialsSchema>;
