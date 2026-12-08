/**
 * AsyncAPI's schemas — the places of an AsyncAPI 3 document that hold a
 * schema, and what a schema's type is one of. What a schema's fields
 * read as is `schema-fields`'; what a schema can say by its type is
 * `asyncapi-schema-keywords`'; the sets the format closes for its other
 * parts are `asyncapi-fields`'.
 *
 * A schema is written as a reusable one, as the payload or the headers
 * of a message — a reusable message, or a channel's own — and as the
 * headers of a reusable message trait. Inside one, a schema is written
 * under the keywords the format's dialect takes a schema at: a
 * property, an array's items, a part of a composition.
 *
 * A place may hold a schema of another language under a schema format
 * (`schemaFormat` with `schema`). The format reads the wrapped schema as
 * its own dialect where the schema format is one of its own names, of
 * any version, or JSON Schema's; in any other — Avro, RAML, another
 * format's — the keywords are that language's, and nothing here is said
 * of them.
 *
 * In the format's dialect a type is one of JSON Schema's seven, in the
 * order its definition lists them. A type written as a list of them is
 * no plain value and is asked of nothing here. The dialect names the
 * properties a schema requires in a list beside them, each by its name,
 * and the values a schema allows in a list of its own; another language
 * says each its own way, and nothing here is said of it.
 */

import type { AsyncApiReading } from './asyncapi-reading';
import { isRecord, valueAt } from './spec-doc-values';

const TYPES = ['array', 'boolean', 'integer', 'null', 'number', 'object', 'string'] as const;

const REUSABLE = 'components';
const WRAPPED = 'schema';
/** The schema formats whose schema is the format's own dialect: its own names, and JSON Schema's. */
const OWN_FORMATS = ['application/vnd.aai.asyncapi', 'application/schema+'] as const;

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

export interface AsyncApiSchemaHeld {
  /** The schema: the value itself, or the one a schema format wraps. */
  schema: unknown;
  /** The schema format said, where the value wraps its schema under one. */
  format?: string;
}

/** A schema as a place holds it: the schema itself, or the one a schema format wraps. */
export function asyncApiSchemaHeld(value: unknown): AsyncApiSchemaHeld {
  return isRecord(value) && typeof value.schemaFormat === 'string' && value.schema !== undefined
    ? { schema: value.schema, format: value.schemaFormat }
    : { schema: value };
}

/** Where the schema a place holds is written: the place itself, or under the keyword a schema format wraps it by. */
export function asyncApiSchemaPlace(held: AsyncApiSchemaHeld, at: readonly string[]): readonly string[] {
  return held.format !== undefined ? [...at, WRAPPED] : at;
}

/** How many names lead to the place of the document a place is written under that holds a schema; null for none. */
function heldAt(at: readonly string[]): number | null {
  const reusable = at[0] === REUSABLE;
  const lead = reusable ? 1 : 0;
  const [section, name, inner, , keyword] = at.slice(lead);
  if (name === undefined) return null;
  const messagePart = (said: string | undefined) => said === 'payload' || said === 'headers';
  if (reusable && section === 'schemas') return 3;
  if (reusable && section === 'messages') return messagePart(inner) ? 4 : null;
  if (reusable && section === 'messageTraits') return inner === 'headers' ? 4 : null;
  // A channel's message, by its name: the keyword stands after it.
  if (section === 'channels' && inner === 'messages') return messagePart(keyword) ? lead + 5 : null;
  return null;
}

/** Whether names lead from a schema down to a schema written inside it — or are none, the schema itself. */
function leadsToSchema(names: readonly string[]): boolean {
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

/**
 * The schema format the value written at a place wraps its schema
 * under, where it wraps one — asked of whatever holds the text: a
 * reader, or the text's own syntax.
 */
export type AsyncApiSchemaFormatAt = (at: readonly string[]) => string | undefined;

/** Whether a schema in the format's own dialect is written at a place. */
export function asyncApiSchemaAt(formatAt: AsyncApiSchemaFormatAt, schema: readonly string[]): boolean {
  const lead = heldAt(schema);
  if (lead === null) return false;
  const format = formatAt(schema.slice(0, lead));
  let inside = schema.slice(lead);
  if (format !== undefined) {
    if (inside[0] !== WRAPPED || !OWN_FORMATS.some((own) => format.startsWith(own))) return false;
    inside = inside.slice(1);
  }
  return leadsToSchema(inside);
}

/** The schema format a place of a document a reader holds wraps its schema under. */
export function asyncApiSchemaFormatRead(reading: AsyncApiReading): AsyncApiSchemaFormatAt {
  return (at) => asyncApiSchemaHeld(valueAt(reading.root, at)).format;
}

function ownSchemaAt(reading: AsyncApiReading, schema: readonly string[]): boolean {
  return asyncApiSchemaAt(asyncApiSchemaFormatRead(reading), schema);
}

/**
 * The types the value written at a place is one of, where the place is
 * the type of a schema in the format's own dialect; null for any other
 * place.
 */
export function asyncApiSchemaTypesAt(reading: AsyncApiReading, at: readonly string[]): readonly string[] | null {
  return at[at.length - 1] === 'type' && ownSchemaAt(reading, at.slice(0, -1)) ? TYPES : null;
}

/**
 * Whether a place is the list by which a schema in the format's own
 * dialect names the properties it requires.
 */
export function asyncApiSchemaRequiresAt(reading: AsyncApiReading, at: readonly string[]): boolean {
  return at[at.length - 1] === 'required' && ownSchemaAt(reading, at.slice(0, -1));
}

/**
 * Whether a place is the list by which a schema in the format's own
 * dialect names the values it allows.
 */
export function asyncApiSchemaAllowsAt(reading: AsyncApiReading, at: readonly string[]): boolean {
  return at[at.length - 1] === 'enum' && ownSchemaAt(reading, at.slice(0, -1));
}
