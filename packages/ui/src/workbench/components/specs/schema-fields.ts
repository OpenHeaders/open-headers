/**
 * A JSON Schema read as a card's fields: a declared type with the
 * schemas it names kept as names, what the schema says beside its type,
 * and its properties — its own, a named schema's, and those of every
 * part of an `allOf`.
 *
 * Which reference is a part of the text, and which keywords a field
 * says beside its type, are the format's to say (`SchemaDialect`): the
 * formats write a schema in dialects of their own.
 *
 * A schema read at a place — the names from the text's root down to
 * where it is written — says where its plain values are written too,
 * for a page that writes one anew: a type the schema says itself, and a
 * fact that is one value. Whether the text writes a plain value at a
 * place is the format's reader's to say (`writesAt`); a format no page
 * writes says none. A property says where its schema lists the names it
 * requires, too, for a page that marks one required: whether the text
 * takes a name there is the format's reader's to say (`requiresAt`). A
 * fact that reads a list — the values a schema allows — says where the
 * list is written, for a page that adds a value to it and takes one
 * out: whether the text takes one there is the reader's to say too
 * (`allowsAt`). A property says where its description is written, for
 * a page that writes it anew: whether the text writes a text there is
 * the reader's to say (`describesAt`). A property says where it is
 * written itself, for a page that writes under it what it does not say
 * yet: whether the text takes a keyword there is the reader's to say
 * (`takesAt`), and one written as a reference says none. A schema a
 * type names says where the reference to it is written, for a page that
 * names another schema in its place: whether the text takes one there
 * is the reader's to say (`namesAt`). A schema says where it says that
 * it is no longer to be used, for a page that ticks it: whether the
 * text takes the word there is the reader's to say (`deprecatesAt`),
 * and one written as a reference says none. A schema read through a
 * reference is another part's to change, and nothing under it says a
 * place.
 */

import { plainField, type SpecCardFact, type SpecCardField, type SpecCardTypePart } from './spec-card-shapes';
import { isRecord, type Json, list, own, refOf, resolved, text } from './spec-doc-values';

/** How a keyword's value reads: by itself, after its keyword, or as a list after its keyword. */
export type SchemaFactShape = 'bare' | 'value' | 'list';

export interface SchemaDialect {
  root: Json;
  /** A reference as a name, leading to its part where the text holds it. */
  refPart: (ref: string) => SpecCardTypePart;
  /** The keywords a field says beside its type, in the order it says them. */
  facts: readonly (readonly [keyword: string, shape: SchemaFactShape])[];
  /** Whether the text writes at a place a plain value a page can write anew by itself. */
  writesAt?: (at: readonly string[]) => boolean;
  /**
   * Whether a place is the list a schema names the properties it
   * requires in, one a page can add a name to and take one from by
   * itself — the list itself may not be written yet.
   */
  requiresAt?: (at: readonly string[]) => boolean;
  /**
   * Whether a place is the list a schema names the values it allows
   * in, one a page can add a value to and take one from by itself.
   */
  allowsAt?: (at: readonly string[]) => boolean;
  /**
   * Whether the text writes at a place a text a page can write anew by
   * itself, however many lines it runs over: a schema's description.
   */
  describesAt?: (at: readonly string[]) => boolean;
  /**
   * Whether the text writes at a place a schema a page can write a
   * keyword under by itself: one of the format's own dialect, written
   * so that the text takes a line more.
   */
  takesAt?: (at: readonly string[]) => boolean;
  /**
   * Whether the text writes at a place a reference a page can write
   * anew by itself, to name another part of the text in its place.
   */
  namesAt?: (at: readonly string[]) => boolean;
  /**
   * Whether a place is where a schema says it is no longer to be used,
   * by a word a page can say there and take out by itself — the word
   * may not be written yet.
   */
  deprecatesAt?: (at: readonly string[]) => boolean;
  /**
   * Whether a place is a named entry that is no schema and says what
   * one says beside its type — a server's variable, a channel's
   * parameter — whose own values a page can write anew by itself.
   */
  entriesAt?: (at: readonly string[]) => boolean;
}

/** Where a schema is written, when what reads it writes it itself. */
type Place = readonly string[] | undefined;

const COMPOSERS: readonly (readonly [string, string])[] = [
  ['oneOf', ' | '],
  ['anyOf', ' | '],
  ['allOf', ' & '],
];

/** How far a schema is followed into what it is made of. */
const MAX_SCHEMA_DEPTH = 4;
/** How many values of a list a field names before it trails off. */
const MAX_LISTED_VALUES = 8;

function under(at: Place, ...names: string[]): Place {
  return at === undefined ? undefined : [...at, ...names];
}

/** Where a schema written at `at` writes a keyword's plain value, where the text takes it anew. */
function writtenAt(dialect: SchemaDialect, at: Place, keyword: string): { at?: readonly string[] } {
  const place = under(at, keyword);
  return place !== undefined && dialect.writesAt?.(place) === true ? { at: place } : {};
}

/**
 * Where a schema written at `at` says that it is no longer to be used,
 * where the text takes the word there and takes it out. None for one
 * written as a reference, which says what another says.
 */
export function schemaDeprecatedAt(
  dialect: SchemaDialect,
  schema: unknown,
  at: Place,
): { deprecatedSaidAt?: readonly string[] } {
  const place = refOf(schema) === undefined ? under(at, 'deprecated') : undefined;
  return place !== undefined && dialect.deprecatesAt?.(place) === true ? { deprecatedSaidAt: place } : {};
}

/** Runs of a type put side by side, a joiner between each two. */
export function joinedTypes(members: SpecCardTypePart[][], joiner: string): SpecCardTypePart[] {
  return members.flatMap((member, index) => (index === 0 ? member : [{ text: joiner }, ...member]));
}

/** A schema a schema written at `at` names by a reference: its name, and where the reference is written where the text takes another. */
function namedSchema(dialect: SchemaDialect, ref: string, at: Place): SpecCardTypePart {
  const place = under(at, '$ref');
  const named = dialect.refPart(ref);
  return place !== undefined && dialect.namesAt?.(place) === true ? { ...named, at: place } : named;
}

/** A schema's declared type, a schema it names kept as a name that leads to it. */
export function schemaType(dialect: SchemaDialect, schema: unknown, at?: Place, depth = 0): SpecCardTypePart[] {
  if (!isRecord(schema) || depth > MAX_SCHEMA_DEPTH) return [];
  const ref = refOf(schema);
  if (ref !== undefined) return [namedSchema(dialect, ref, at)];
  for (const [keyword, joiner] of COMPOSERS) {
    const members = list(schema[keyword])
      .map((member, index) => schemaType(dialect, member, under(at, keyword, String(index)), depth + 1))
      .filter((member) => member.length > 0);
    if (members.length > 0) return joinedTypes(members, joiner);
  }
  const type = Array.isArray(schema.type)
    ? schema.type.filter((entry) => typeof entry === 'string').join(' | ')
    : text(schema.type);
  if (type === 'array' || (type === undefined && schema.items !== undefined)) {
    const items = schemaType(dialect, schema.items, under(at, 'items'), depth + 1);
    if (items.length === 0) return [{ text: 'array', ...writtenAt(dialect, at, 'type') }];
    return items.length === 1 ? [...items, { text: '[]' }] : [{ text: '(' }, ...items, { text: ')[]' }];
  }
  if (type !== undefined && type !== '') return [{ text: type, ...writtenAt(dialect, at, 'type') }];
  return isRecord(schema.properties) ? [{ text: 'object' }] : [];
}

/** A value as a fact says it: a word as it is, anything else — an empty word too — as JSON writes it. */
function factValue(value: unknown): string {
  return typeof value === 'string' && value !== '' ? value : JSON.stringify(value);
}

/** One thing a schema says beside its type, under the keyword it says it by. */
interface Said extends SpecCardFact {
  keyword: string;
  shape: SchemaFactShape;
}

/**
 * What a schema says beside its type, each under its keyword. One says
 * where it is written only where it reads as the text says it: a word,
 * a number, true or false. One that reads a list says where the list is
 * written, where the text takes a value into it and out of it.
 */
function saidBeside(dialect: SchemaDialect, schema: unknown, at: Place): Said[] {
  if (!isRecord(schema) || refOf(schema) !== undefined) return [];
  const said: Said[] = [];
  for (const [keyword, shape] of dialect.facts) {
    const value = own(schema, keyword);
    const plain = text(value);
    const place = plain !== undefined ? writtenAt(dialect, at, keyword) : {};
    if (shape === 'bare') {
      if (plain !== undefined) said.push({ keyword, shape, text: plain, ...place });
    } else if (shape === 'value') {
      if (value !== undefined) said.push({ keyword, shape, text: factValue(value), ...place });
    } else if (Array.isArray(value) && value.length > 0) {
      const values = value.slice(0, MAX_LISTED_VALUES).map(factValue).join(', ');
      const listed = under(at, keyword);
      const listAt = listed !== undefined && dialect.allowsAt?.(listed) === true ? { listAt: listed } : {};
      said.push({ keyword, shape, text: `${values}${value.length > MAX_LISTED_VALUES ? ', …' : ''}`, ...listAt });
    }
  }
  return said;
}

/** What a schema says beside its type, in the document's keywords; one that reads by itself says no keyword. */
export function schemaFacts(dialect: SchemaDialect, schema: unknown, at?: Place): SpecCardFact[] {
  return saidBeside(dialect, schema, at).map(({ keyword, shape, ...fact }) =>
    shape === 'bare' ? fact : { keyword, ...fact },
  );
}

/**
 * What a schema says of itself, each a field under its own keyword: the
 * type it writes, then what it says beside it. A type it only implies —
 * by its properties, by what it is made of — is no value it writes.
 */
export function schemaOwnFields(dialect: SchemaDialect, schema: unknown, at?: Place): SpecCardField[] {
  if (!isRecord(schema)) return [];
  const type = Array.isArray(schema.type)
    ? schema.type.filter((entry) => typeof entry === 'string').join(' | ')
    : text(schema.type);
  // A type written as a list is no plain value: the text writes none at its place.
  const typed = writtenAt(dialect, at, 'type');
  return [
    ...(type !== undefined && type !== '' ? [plainField('type', { type: [{ text: type, ...typed }] })] : []),
    ...saidBeside(dialect, schema, at).map(({ keyword, text: said, at: place, listAt }) =>
      plainField(keyword, {
        type: [{ text: said, ...(place !== undefined ? { at: place } : {}) }],
        ...(listAt !== undefined ? { listAt } : {}),
      }),
    ),
  ];
}

function schemaField(
  dialect: SchemaDialect,
  name: string,
  schema: unknown,
  required: boolean,
  at: Place,
  requiredAt?: Place,
): SpecCardField {
  const description = text(own(schema, 'description'));
  const described = under(at, 'description');
  // What a reference says is another schema's: nothing is written beside it.
  const takes = at !== undefined && refOf(schema) === undefined && dialect.takesAt?.(at) === true;
  return {
    name,
    type: schemaType(dialect, schema, at),
    facts: schemaFacts(dialect, schema, at),
    required,
    deprecated: own(schema, 'deprecated') === true,
    ...(takes ? { at } : {}),
    ...(description !== undefined ? { description } : {}),
    ...(described !== undefined && dialect.describesAt?.(described) === true ? { descriptionAt: described } : {}),
    ...(requiredAt !== undefined ? { requiredAt } : {}),
    ...schemaDeprecatedAt(dialect, schema, at),
  };
}

/** A schema's fields, and the keyword they are read from. */
export interface SchemaFieldsRead {
  fields: SpecCardField[];
  /** `properties` for fields that are each a property by its name; `items` for the one field an array's items are. */
  keyword: 'properties' | 'items';
}

/**
 * A schema's properties as fields — its own, a named schema's, and
 * those of every part of an `allOf`; where it has none, what an array's
 * items are, as one field under that keyword.
 */
export function schemaFieldsRead(dialect: SchemaDialect, schema: unknown, at?: Place, depth = 0): SchemaFieldsRead {
  const target = resolved(dialect.root, schema).value;
  if (!isRecord(target) || depth > MAX_SCHEMA_DEPTH) return { fields: [], keyword: 'properties' };
  const place = refOf(schema) === undefined ? at : undefined;
  const fields = new Map<string, SpecCardField>();
  for (const [index, member] of list(target.allOf).entries()) {
    const read = schemaFieldsRead(dialect, member, under(place, 'allOf', String(index)), depth + 1);
    for (const field of read.fields) fields.set(field.name, field);
  }
  const required = new Set(list(target.required).filter((name) => typeof name === 'string'));
  if (isRecord(target.properties)) {
    // The names a schema requires are listed beside its properties, once for them all.
    const listed = under(place, 'required');
    const requiredAt = listed !== undefined && dialect.requiresAt?.(listed) === true ? listed : undefined;
    for (const [name, property] of Object.entries(target.properties)) {
      const written = under(place, 'properties', name);
      fields.set(name, schemaField(dialect, name, property, required.has(name), written, requiredAt));
    }
  }
  if (fields.size === 0 && target.items !== undefined) {
    return { fields: [schemaField(dialect, 'items', target.items, false, under(place, 'items'))], keyword: 'items' };
  }
  return { fields: [...fields.values()], keyword: 'properties' };
}

/** A schema's fields: its properties, or what an array's items are. */
export function schemaFields(dialect: SchemaDialect, schema: unknown, at?: Place): SpecCardField[] {
  return schemaFieldsRead(dialect, schema, at).fields;
}
