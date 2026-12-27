/**
 * AsyncAPI's schemas — the places of an AsyncAPI document that hold a
 * schema, by the rule the text's version writes its parts by
 * (`asyncapi-rule`), and what a schema's type is one of. What a
 * schema's fields read as is `schema-fields`'; what a schema can say by
 * its type is `schema-keywords`' — the format's dialect is JSON
 * Schema's draft 07 with a few keywords of its own; the sets the format
 * closes for its other parts are `asyncapi-fields`'.
 *
 * A schema is written as a reusable one, as the payload or the headers
 * of a message — a reusable message, a channel's own, or the one an
 * operation its channel writes is of — and as the headers of a reusable
 * message trait. A text whose parameters say a schema under a key of
 * their own writes one there too: a channel's parameter, and a reusable
 * one. Inside one, a schema is written under the keywords a JSON Schema
 * takes a schema at (`schema-places`).
 *
 * A place may hold a schema of another language under a schema format.
 * A text says the format where its rule has it: at the place itself,
 * the schema then wrapped under it (`schemaFormat` with `schema`); or
 * beside the schema, by the message whose payload it is, the schema
 * standing where it would with none. The format reads the schema as its
 * own dialect where the schema format is one of its own names, of any
 * version, or JSON Schema's; in any other — Avro, RAML, another
 * format's — the keywords are that language's, and nothing here is said
 * of them.
 *
 * In the format's dialect a type is one of JSON Schema's seven
 * (`schema-places`). A type written as a list of them is
 * no plain value and is asked of nothing here. The dialect names the
 * properties a schema requires in a list beside them, each by its name,
 * and the values a schema allows in a list of its own; another language
 * says each its own way, and nothing here is said of it.
 */

import { type AsyncApiRule, asyncApiInMessage } from '@openheaders/core/asyncapi';
import type { AsyncApiReading } from './asyncapi-reading';
import { JSON_SCHEMA_TYPES, leadsToSchema } from './schema-places';
import { isRecord, own, valueAt } from './spec-doc-values';

const REUSABLE = 'components';
const FORMAT = 'schemaFormat';
const WRAPPED = 'schema';
/** The schema formats whose schema is the format's own dialect: its own names, and JSON Schema's. */
const OWN_FORMATS = ['application/vnd.aai.asyncapi', 'application/schema+'] as const;

export interface AsyncApiSchemaHeld {
  /** The schema: the value itself, or the one a schema format wraps. */
  schema: unknown;
  /** The schema format said, where the value wraps its schema under one. */
  format?: string;
}

/**
 * A schema as a place holds it: the schema itself, or the one a schema
 * format wraps, in a text whose places say their schema's format
 * themselves.
 */
export function asyncApiSchemaHeld(rule: AsyncApiRule, value: unknown): AsyncApiSchemaHeld {
  if (rule.schemaFormatOf !== null || !isRecord(value)) return { schema: value };
  return typeof value.schemaFormat === 'string' && value.schema !== undefined
    ? { schema: value.schema, format: value.schemaFormat }
    : { schema: value };
}

/** Where the schema a place holds is written: the place itself, or under the keyword a schema format wraps it by. */
export function asyncApiSchemaPlace(held: AsyncApiSchemaHeld, at: readonly string[]): readonly string[] {
  return held.format !== undefined ? [...at, WRAPPED] : at;
}

/** A place of a document that holds a schema. */
interface Holder {
  /** How many names lead to it. */
  lead: number;
  /** The message that says the schema's format beside it, where the place is such a message's. */
  saidBy?: readonly string[];
}

/** The place of the document a place is written under that holds a schema; null for none. */
function heldAt(rule: AsyncApiRule, at: readonly string[]): Holder | null {
  const inMessage = asyncApiInMessage(rule, at);
  if (inMessage !== null) {
    const [keyword] = inMessage;
    if (keyword !== 'payload' && keyword !== 'headers') return null;
    const lead = at.length - inMessage.length + 1;
    return keyword === rule.schemaFormatOf ? { lead, saidBy: at.slice(0, lead - 1) } : { lead };
  }
  const reusable = at[0] === REUSABLE;
  const [section, name, inner, innerName, innerKeyword] = reusable ? at.slice(1) : at;
  if (name === undefined) return null;
  if (reusable && section === 'schemas') return { lead: 3 };
  if (reusable && section === 'messageTraits') return inner === 'headers' ? { lead: 4 } : null;
  if (rule.parameterSchema === null) return null;
  // A parameter's schema, under the key it says it by: a reusable parameter's, and a channel's own.
  if (reusable && section === 'parameters') return inner === rule.parameterSchema ? { lead: 4 } : null;
  const ofChannel = section === 'channels' && inner === 'parameters' && innerName !== undefined;
  return ofChannel && innerKeyword === rule.parameterSchema ? { lead: (reusable ? 1 : 0) + 5 } : null;
}

/**
 * What a text writes under a key of the mapping at a place — asked of
 * whatever holds the text: a reader, or the text's own syntax.
 */
export interface AsyncApiWritten {
  /** The word written there; undefined where the mapping says none under the key. */
  word: (holder: readonly string[], key: string) => string | undefined;
  /** Whether the mapping writes the key at all. */
  has: (holder: readonly string[], key: string) => boolean;
}

/** Whether a schema in the format's own dialect is written at a place. */
export function asyncApiSchemaAt(rule: AsyncApiRule, written: AsyncApiWritten, schema: readonly string[]): boolean {
  const held = heldAt(rule, schema);
  if (held === null) return false;
  const place = schema.slice(0, held.lead);
  let inside = schema.slice(held.lead);
  if (held.saidBy !== undefined) {
    // Said beside the schema: the schema stands at its place whatever its language.
    const format = written.word(held.saidBy, FORMAT);
    if (format !== undefined && !OWN_FORMATS.some((known) => format.startsWith(known))) return false;
  } else if (rule.schemaFormatOf === null) {
    const format = written.has(place, WRAPPED) ? written.word(place, FORMAT) : undefined;
    if (format !== undefined) {
      if (inside[0] !== WRAPPED || !OWN_FORMATS.some((known) => format.startsWith(known))) return false;
      inside = inside.slice(1);
    }
  }
  return leadsToSchema(inside);
}

/** What a document a reader holds writes under a key of a place. */
export function asyncApiWrittenRead(reading: AsyncApiReading): AsyncApiWritten {
  const under = (holder: readonly string[], key: string) => own(valueAt(reading.root, holder), key);
  return {
    word: (holder, key) => {
      const said = under(holder, key);
      return typeof said === 'string' ? said : undefined;
    },
    has: (holder, key) => under(holder, key) !== undefined,
  };
}

/** Whether a schema in the format's own dialect is written at a place of a document a reader holds. */
export function asyncApiSchemaReadAt(reading: AsyncApiReading, schema: readonly string[]): boolean {
  return asyncApiSchemaAt(reading.rule, asyncApiWrittenRead(reading), schema);
}

/**
 * The types the value written at a place is one of, where the place is
 * the type of a schema in the format's own dialect; null for any other
 * place.
 */
export function asyncApiSchemaTypesAt(reading: AsyncApiReading, at: readonly string[]): readonly string[] | null {
  return at[at.length - 1] === 'type' && asyncApiSchemaReadAt(reading, at.slice(0, -1)) ? JSON_SCHEMA_TYPES : null;
}

/**
 * Whether a place is the list by which a schema in the format's own
 * dialect names the properties it requires.
 */
export function asyncApiSchemaRequiresAt(reading: AsyncApiReading, at: readonly string[]): boolean {
  return at[at.length - 1] === 'required' && asyncApiSchemaReadAt(reading, at.slice(0, -1));
}

/**
 * Whether a place is the list by which a schema in the format's own
 * dialect names the values it allows.
 */
export function asyncApiSchemaAllowsAt(reading: AsyncApiReading, at: readonly string[]): boolean {
  return at[at.length - 1] === 'enum' && asyncApiSchemaReadAt(reading, at.slice(0, -1));
}
