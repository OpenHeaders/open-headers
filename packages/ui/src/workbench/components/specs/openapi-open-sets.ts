/**
 * OpenAPI's open sets — the places of an OpenAPI document whose value
 * is one of a set the format leaves open, and the members of each that
 * are known. Any other text is one of the set too: the members are what
 * a person is likeliest to mean, never all a place takes. The sets the
 * format closes are `openapi-fields`' and `openapi-schemas`'.
 *
 * A schema says a format, wherever one is written (`openapi-places`).
 * The members known go by the type the schema says beside it: for an
 * integer and for a number, the ones the format names; for a string,
 * the ones the format names and the ones JSON Schema does, whose
 * dialect a 3.1 text writes its schemas in. They are the same in every
 * version's text. A schema that says a list of types takes the members
 * of each, and one that says no type those of every type.
 *
 * What the text itself says at the other places of the set is known
 * too, for the type it is said beside: a house format said once is one
 * a person means to write again. A text is read for them once.
 *
 * A name is one of an open set too, where the format writes a member as
 * the key of an entry: the content type a body is written under
 * (`openapi-places`) — a request body's and a response's, a parameter's
 * and a header's. The members known are the ones a body is likeliest to
 * come in and every content type the text writes a body under.
 *
 * The members stand in one order, a text before every longer one that
 * starts with it, so the member a typed text spells out comes before
 * the ones it only begins.
 */

import { openApiHeldAt } from './openapi-places';
import type { OpenApiReading } from './openapi-reading';
import { openApiSchemaAt } from './openapi-schemas';
import { eachRecord, type Json, own, text, valueAt } from './spec-doc-values';

const FORMAT = 'format';
const CONTENT = 'content';

/** The content types a body is likeliest to come in. */
const CONTENT_TYPES: readonly string[] = [
  'application/json',
  'application/xml',
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
  'application/octet-stream',
];

/** The formats named for a schema of each type; a type not listed has none named. */
const NAMED: Readonly<Record<string, readonly string[]>> = {
  integer: ['int32', 'int64'],
  number: ['float', 'double'],
  string: [
    // JSON Schema's own.
    'date-time',
    'date',
    'time',
    'duration',
    'email',
    'idn-email',
    'hostname',
    'idn-hostname',
    'ipv4',
    'ipv6',
    'uri',
    'uri-reference',
    'iri',
    'iri-reference',
    'uuid',
    'uri-template',
    'json-pointer',
    'relative-json-pointer',
    'regex',
    // The format's, beside them.
    'byte',
    'binary',
    'password',
  ],
};

/** What the formats of a schema that says no type are known under. */
const NO_TYPE = '';

/** The formats a text's schemas say, by the type each is said beside. */
type Said = ReadonlyMap<string, readonly string[]>;

const saidBy = new WeakMap<OpenApiReading, Said>();

/** The types a schema says it is of: its one, or each of a list of them; none where it says none. */
function typesSaid(schema: unknown): string[] {
  const type = own(schema, 'type');
  if (Array.isArray(type)) return type.filter((entry): entry is string => typeof entry === 'string');
  return typeof type === 'string' ? [type] : [];
}

/** What every schema of a text says as its format, as the text reads it, in the order it writes them. */
function readSaid(root: Json): Said {
  const said = new Map<string, string[]>();
  eachRecord(root, (record, path) => {
    const format = text(own(record, FORMAT));
    if (format === undefined || !openApiSchemaAt(path)) return;
    const types = typesSaid(record);
    for (const type of types.length > 0 ? types : [NO_TYPE]) said.set(type, [...(said.get(type) ?? []), format]);
  });
  return said;
}

function saidOf(reading: OpenApiReading): Said {
  const held = saidBy.get(reading);
  if (held !== undefined) return held;
  const said = readSaid(reading.root);
  saidBy.set(reading, said);
  return said;
}

/**
 * The known members of the open set the value written at a place is one
 * of — the ones named for it and the ones the text says; null for a
 * place of no such set.
 */
export function openApiKnownAt(reading: OpenApiReading, at: readonly string[]): readonly string[] | null {
  const schema = at.slice(0, -1);
  if (at[at.length - 1] !== FORMAT || !openApiSchemaAt(schema)) return null;
  const said = saidOf(reading);
  const types = typesSaid(valueAt(reading.root, schema));
  const of = types.length > 0 ? types : [...Object.keys(NAMED), ...said.keys()];
  const known = of.flatMap((type) => [...(Object.hasOwn(NAMED, type) ? NAMED[type] : []), ...(said.get(type) ?? [])]);
  return [...new Set(known)].sort();
}

const contentTypesBy = new WeakMap<OpenApiReading, readonly string[]>();

/** Every content type a text writes a body under, in the order it writes them. */
function readContentTypes(root: Json): string[] {
  const written: string[] = [];
  eachRecord(root, (record, path) => {
    if (path[path.length - 1] !== CONTENT) return;
    for (const name of Object.keys(record)) {
      if (openApiHeldAt([...path, name]) === 'mediaType') written.push(name);
    }
  });
  return written;
}

function contentTypesOf(reading: OpenApiReading): readonly string[] {
  const held = contentTypesBy.get(reading);
  if (held !== undefined) return held;
  const written = readContentTypes(reading.root);
  contentTypesBy.set(reading, written);
  return written;
}

/**
 * The known members of the open set the name of the entry written at a
 * place is one of — a content type: the ones a body is likeliest to come
 * in and the ones the text writes; null for a place whose name is of no
 * such set.
 */
export function openApiKnownNamesAt(reading: OpenApiReading, at: readonly string[]): readonly string[] | null {
  if (openApiHeldAt(at) !== 'mediaType') return null;
  return [...new Set([...CONTENT_TYPES, ...contentTypesOf(reading)])].sort();
}
