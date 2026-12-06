/**
 * A JSON Schema read as a card's fields: a declared type with the
 * schemas it names kept as names, what the schema says beside its type,
 * and its properties — its own, a named schema's, and those of every
 * part of an `allOf`.
 *
 * Which reference is a part of the text, and which keywords a field
 * says beside its type, are the format's to say (`SchemaDialect`): the
 * formats write a schema in dialects of their own.
 */

import type { SpecCardField, SpecCardTypePart } from './spec-card-shapes';
import { isRecord, type Json, list, own, refOf, resolved, text } from './spec-doc-values';

/** How a keyword's value reads: by itself, after its keyword, or as a list after its keyword. */
export type SchemaFactShape = 'bare' | 'value' | 'list';

export interface SchemaDialect {
  root: Json;
  /** A reference as a name, leading to its part where the text holds it. */
  refPart: (ref: string) => SpecCardTypePart;
  /** The keywords a field says beside its type, in the order it says them. */
  facts: readonly (readonly [keyword: string, shape: SchemaFactShape])[];
}

const COMPOSERS: readonly (readonly [string, string])[] = [
  ['oneOf', ' | '],
  ['anyOf', ' | '],
  ['allOf', ' & '],
];

/** How far a schema is followed into what it is made of. */
const MAX_SCHEMA_DEPTH = 4;
/** How many values of a list a field names before it trails off. */
const MAX_LISTED_VALUES = 8;

/** Runs of a type put side by side, a joiner between each two. */
export function joinedTypes(members: SpecCardTypePart[][], joiner: string): SpecCardTypePart[] {
  return members.flatMap((member, index) => (index === 0 ? member : [{ text: joiner }, ...member]));
}

/** A schema's declared type, a schema it names kept as a name that leads to it. */
export function schemaType(dialect: SchemaDialect, schema: unknown, depth = 0): SpecCardTypePart[] {
  if (!isRecord(schema) || depth > MAX_SCHEMA_DEPTH) return [];
  const ref = refOf(schema);
  if (ref !== undefined) return [dialect.refPart(ref)];
  for (const [keyword, joiner] of COMPOSERS) {
    const members = list(schema[keyword])
      .map((member) => schemaType(dialect, member, depth + 1))
      .filter((member) => member.length > 0);
    if (members.length > 0) return joinedTypes(members, joiner);
  }
  const type = Array.isArray(schema.type)
    ? schema.type.filter((entry) => typeof entry === 'string').join(' | ')
    : text(schema.type);
  if (type === 'array' || (type === undefined && schema.items !== undefined)) {
    const items = schemaType(dialect, schema.items, depth + 1);
    if (items.length === 0) return [{ text: 'array' }];
    return items.length === 1 ? [...items, { text: '[]' }] : [{ text: '(' }, ...items, { text: ')[]' }];
  }
  if (type !== undefined && type !== '') return [{ text: type }];
  if (isRecord(schema.properties)) return [{ text: 'object' }];
  return Array.isArray(schema.enum) ? [{ text: 'enum' }] : [];
}

/** A value as a fact says it: a word as it is, anything else — an empty word too — as JSON writes it. */
function factValue(value: unknown): string {
  return typeof value === 'string' && value !== '' ? value : JSON.stringify(value);
}

/** What a schema says beside its type, in the document's keywords. */
export function schemaFacts(dialect: SchemaDialect, schema: unknown): string[] {
  if (!isRecord(schema) || refOf(schema) !== undefined) return [];
  const facts: string[] = [];
  for (const [keyword, shape] of dialect.facts) {
    const value = own(schema, keyword);
    if (shape === 'bare') {
      const said = text(value);
      if (said !== undefined) facts.push(said);
    } else if (shape === 'value') {
      if (value !== undefined) facts.push(`${keyword}: ${factValue(value)}`);
    } else if (Array.isArray(value) && value.length > 0) {
      const values = value.slice(0, MAX_LISTED_VALUES).map(factValue).join(', ');
      facts.push(`${keyword}: ${values}${value.length > MAX_LISTED_VALUES ? ', …' : ''}`);
    }
  }
  return facts;
}

function schemaField(dialect: SchemaDialect, name: string, schema: unknown, required: boolean): SpecCardField {
  const description = text(own(schema, 'description'));
  return {
    name,
    type: schemaType(dialect, schema),
    facts: schemaFacts(dialect, schema),
    required,
    deprecated: own(schema, 'deprecated') === true,
    ...(description !== undefined ? { description } : {}),
  };
}

/** A schema's properties as fields — its own, a named schema's, and those of every part of an `allOf`. */
export function schemaFields(dialect: SchemaDialect, schema: unknown, depth = 0): SpecCardField[] {
  const target = resolved(dialect.root, schema).value;
  if (!isRecord(target) || depth > MAX_SCHEMA_DEPTH) return [];
  const fields = new Map<string, SpecCardField>();
  for (const member of list(target.allOf)) {
    for (const field of schemaFields(dialect, member, depth + 1)) fields.set(field.name, field);
  }
  const required = new Set(list(target.required).filter((name) => typeof name === 'string'));
  if (isRecord(target.properties)) {
    for (const [name, property] of Object.entries(target.properties)) {
      fields.set(name, schemaField(dialect, name, property, required.has(name)));
    }
  }
  if (fields.size === 0 && target.items !== undefined) {
    return [schemaField(dialect, 'items', target.items, false)];
  }
  return [...fields.values()];
}
