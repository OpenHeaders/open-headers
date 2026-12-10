/**
 * The inside of a JSON Schema — what its type is one of, and where it
 * holds a schema of its own — said once for every format that writes a
 * schema in a dialect of JSON Schema (`asyncapi-schemas`,
 * `openapi-schemas`, `openapi-places`). Which places of a document hold
 * a schema at all is each format's to say.
 *
 * A type is one of JSON Schema's seven, in the order its definition
 * lists them. Inside a schema, a schema is written under the keywords
 * the dialect takes one at: a property, an array's items, a part of a
 * composition.
 */

export const JSON_SCHEMA_TYPES = ['array', 'boolean', 'integer', 'null', 'number', 'object', 'string'] as const;

/** The keywords a schema is written under by itself. */
const SCHEMA_UNDER: ReadonlySet<string> = new Set([
  'additionalItems',
  'additionalProperties',
  'contains',
  'else',
  'if',
  'items',
  'not',
  'propertyNames',
  'then',
]);
/** The keywords a schema is written under by a name, or by its place in a list. */
const SCHEMAS_UNDER: ReadonlySet<string> = new Set([
  'allOf',
  'anyOf',
  'definitions',
  'dependencies',
  'items',
  'oneOf',
  'patternProperties',
  'properties',
]);

/** Whether names lead from a schema down to a schema written inside it — or are none, the schema itself. */
export function leadsToSchema(names: readonly string[]): boolean {
  let index = 0;
  while (index < names.length) {
    const keyword = names[index];
    const next = names[index + 1];
    if (SCHEMAS_UNDER.has(keyword) && next !== undefined && (keyword !== 'items' || /^\d+$/.test(next))) index += 2;
    else if (SCHEMA_UNDER.has(keyword)) index += 1;
    else return false;
  }
  return true;
}
