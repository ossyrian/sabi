import Type from "typebox";

export const CredentialsResponse = Type.Object({
  token: Type.String(),
  instance_id: Type.String(),
  api_version: Type.Literal(2),
});
