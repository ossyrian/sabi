export interface Marshaler<Value, Encoded> {
  marshal(value: Value): Encoded;
}

export type UnmarshalResult<Value, Problem> =
  | { readonly ok: true; readonly value: Value }
  | { readonly ok: false; readonly problems: readonly Problem[] };

export interface Unmarshaler<Value, Encoded, Problem> {
  unmarshal(encoded: Encoded): UnmarshalResult<Value, Problem>;
}

export type Codec<Value, Encoded, Problem> = Marshaler<Value, Encoded> &
  Unmarshaler<Value, Encoded, Problem>;
