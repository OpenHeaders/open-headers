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
 * and a header's — the status a response of an operation is written
 * under, and the name a header of a response is. The members known are
 * the ones a body is likeliest to come in and every content type the
 * text writes a body under; the statuses a response is likeliest to be
 * written under (`openapi-statuses`) and every status the text writes
 * one under; the headers a response is likeliest to carry
 * (`openapi-headers`) and every one the text writes under a response.
 * Any text is a content type; a status is one only where the format
 * reads it as one, and a header's name where HTTP writes it as one. A
 * reusable response, a reusable header and a reusable content type go
 * by a name their author chose, of no set.
 *
 * A content type is a member of its set where a text lists the types a
 * body is sent in and a response comes in beside its operations too
 * (`@openheaders/core/openapi-bodies`): a word of the list an operation
 * writes under either keyword, or the document at its root. The members
 * known for a word more are those of the set the list holds none of.
 *
 * The members stand in one order, a text before every longer one that
 * starts with it, so the member a typed text spells out comes before
 * the ones it only begins.
 */

import { OPENAPI_CONSUMES, OPENAPI_PRODUCES } from '@openheaders/core/openapi-bodies';
import { isHttpHeaderName, OPENAPI_KNOWN_RESPONSE_HEADERS } from './openapi-headers';
import { openApiHeldAt, openApiHeldUnder } from './openapi-places';
import type { OpenApiReading } from './openapi-reading';
import { openApiSchemaAt } from './openapi-schemas';
import { isOpenApiStatus, OPENAPI_KNOWN_STATUSES } from './openapi-statuses';
import { eachRecord, type Json, own, text, valueAt } from './spec-doc-values';

const FORMAT = 'format';
/** The keywords a list of content types is written under, beside what it is of. */
const LISTED_UNDER: readonly string[] = [OPENAPI_CONSUMES, OPENAPI_PRODUCES];
/** The keywords a map of entries named by a member of an open set is written under. */
const NAMED_UNDER: ReadonlySet<string> = new Set(['content', 'responses', 'headers']);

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

/** An open set the format writes a member of as the key of an entry. */
export type OpenApiNameSet = 'contentType' | 'status' | 'header';

/** The members of each set a person is likeliest to mean. */
const LIKELIEST: Readonly<Record<OpenApiNameSet, readonly string[]>> = {
  contentType: CONTENT_TYPES,
  status: OPENAPI_KNOWN_STATUSES,
  header: OPENAPI_KNOWN_RESPONSE_HEADERS,
};

/**
 * The open set the names of the entries of the map written at a place
 * are members of: a body's content types, an operation's responses, a
 * response's headers; null for a place that is no such map. The map is
 * one the format writes there, whether the text does yet or not.
 */
export function openApiNameSetUnder(at: readonly string[]): OpenApiNameSet | null {
  const held = openApiHeldUnder(at);
  const holder = openApiHeldAt(at.slice(0, -1));
  // A reusable content type goes by a name its author chose; one a holder is offered in by the content type it is.
  if (held === 'mediaType') return holder !== null ? 'contentType' : null;
  // A reusable response goes by a name its author chose; an operation's by its status.
  if (held === 'response') return holder === 'operation' ? 'status' : null;
  // So does a reusable header; a response's goes by the header it is.
  return held === 'header' && holder === 'response' ? 'header' : null;
}

/** The open set the name of the entry written at a place is a member of; null for a name of no such set. */
export function openApiNameSetAt(at: readonly string[]): OpenApiNameSet | null {
  return at.length === 0 ? null : openApiNameSetUnder(at.slice(0, -1));
}

/**
 * Whether a text is a member of a set at all: any text is a content
 * type, a status what the format reads as one, a header's name what
 * HTTP writes as one.
 */
export function openApiNameFits(set: OpenApiNameSet, name: string): boolean {
  if (set === 'status') return isOpenApiStatus(name);
  return set !== 'header' || isHttpHeaderName(name);
}

/** Whether every text is a member of a set: a content type's alone. */
export function openApiNameSetTakesAny(set: OpenApiNameSet): boolean {
  return set === 'contentType';
}

/** The members of each set a text writes an entry under, in the order it writes them. */
type Written = Readonly<Record<OpenApiNameSet, readonly string[]>>;

const writtenBy = new WeakMap<OpenApiReading, Written>();

function readWritten(root: Json): Written {
  const written: Record<OpenApiNameSet, string[]> = { contentType: [], status: [], header: [] };
  eachRecord(root, (record, path) => {
    if (path.length === 0 || openApiHeldAt(path) === 'operation') {
      for (const keyword of LISTED_UNDER) {
        const listed = own(record, keyword);
        for (const type of Array.isArray(listed) ? listed : []) {
          if (typeof type === 'string' && type !== '') written.contentType.push(type);
        }
      }
    }
    const keyword = path[path.length - 1];
    const set = keyword !== undefined && NAMED_UNDER.has(keyword) ? openApiNameSetUnder(path) : null;
    if (set === null) return;
    for (const name of Object.keys(record)) {
      if (openApiNameFits(set, name)) written[set].push(name);
    }
  });
  return written;
}

function writtenOf(reading: OpenApiReading): Written {
  const held = writtenBy.get(reading);
  if (held !== undefined) return held;
  const written = readWritten(reading.root);
  writtenBy.set(reading, written);
  return written;
}

/**
 * Whether a place is a list of content types written beside what it is
 * of: an operation's under either keyword, or the document's at its
 * root, the text writing it yet or not.
 */
export function openApiContentTypesAt(at: readonly string[]): boolean {
  const keyword = at[at.length - 1];
  if (keyword === undefined || !LISTED_UNDER.includes(keyword)) return false;
  return at.length === 1 || openApiHeldAt(at.slice(0, -1)) === 'operation';
}

/** The content types known for a word more of such a list: those of the set it holds none of, in the set's order. */
export function openApiContentTypesKnown(reading: OpenApiReading, held: readonly string[]): string[] {
  const known = new Set([...LIKELIEST.contentType, ...writtenOf(reading).contentType]);
  return [...known].filter((type) => !held.includes(type)).sort();
}

/**
 * The known members of the open set the names of the entries of the map
 * written at a place are of: the ones named for the set and the ones
 * the text writes; null for a place that is no such map.
 */
export function openApiKnownNamesUnder(reading: OpenApiReading, at: readonly string[]): readonly string[] | null {
  const set = openApiNameSetUnder(at);
  return set === null ? null : [...new Set([...LIKELIEST[set], ...writtenOf(reading)[set]])].sort();
}
