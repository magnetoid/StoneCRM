// Derives the schema sent to the model from spec/monument.schema.json.
// Structured outputs accept only part of JSON Schema: no if/then, no
// numeric or length limits, no "contains", and every object must set
// additionalProperties to false. So this keeps the shape and drops those
// keywords; the full validator still checks everything afterwards.

import specSchema from "./monument.schema.json" with { type: "json" };

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

const DROP = new Set([
  "$schema", "$id", "if", "then", "else", "contains",
  "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf",
  "minLength", "maxLength", "pattern", "minItems", "maxItems", "uniqueItems", "default",
]);

const isObj = (v: Json | undefined): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function walk(node: Json): Json {
  if (Array.isArray(node)) return node.map(walk);
  if (!isObj(node)) return node;
  const out: Obj = {};
  for (const [key, value] of Object.entries(node)) {
    if (DROP.has(key)) continue;
    if ((key === "properties" || key === "$defs") && isObj(value)) {
      out[key] = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)]));
    } else if ((key === "items" || key === "additionalProperties") && isObj(value)) {
      out[key] = walk(value);
    } else if ((key === "allOf" || key === "anyOf" || key === "oneOf") && Array.isArray(value)) {
      const kept = value.map(walk).filter((v) => !isObj(v) || Object.keys(v).length > 0);
      if (kept.length) out[key] = kept;
    } else {
      out[key] = value;
    }
  }
  if (Array.isArray(out.type)) {
    out.anyOf = out.type.map((t) => ({ type: t }));
    delete out.type;
  }
  return out;
}

/** The spec schema in the form structured outputs accept. */
export function deriveOutputSchema(schema: Obj = specSchema as unknown as Obj): Obj {
  const copy = structuredClone(schema);
  const part = (copy.$defs as Obj).part as Obj;
  // Each part kind's allowed options live in an if/then branch. Merge them into one options object.
  const merged: Obj = {};
  for (const branch of (part.allOf as Json[] | undefined) ?? []) {
    const opts = isObj(branch) && isObj(branch.then) && isObj(branch.then.properties) ? branch.then.properties.options : undefined;
    if (isObj(opts) && isObj(opts.properties)) Object.assign(merged, opts.properties);
  }
  (part.properties as Obj).options = { type: "object", additionalProperties: false, properties: merged };
  return walk(copy) as Obj;
}
