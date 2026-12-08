/**
 * AsyncAPI's schema keywords — what a schema in the format's own
 * dialect can say of itself, by the type it says, and the text each
 * keyword is first written with. Which places hold such a schema is
 * `asyncapi-schemas`'; which part of a text takes a field, and where it
 * lands, are `asyncapi-insert`'s and `yaml-insert`'s.
 *
 * The dialect is JSON Schema's draft 07 with a few keywords of the
 * format's own. Listed here are the keywords a schema's card reads
 * (`asyncapi-card`), in the order it reads them, so a keyword written
 * from a page is one the page then draws: a description, what the
 * schema's type takes, and whether it is deprecated. A string takes a
 * format, the bounds of its length and a pattern; an integer and a
 * number a format and the bounds of their value; each of them, and true
 * or false, one value, a default, the values allowed and examples. An
 * array that says nothing of its items takes what they are. An object's
 * properties are each added by a name, which is not a field's press.
 *
 * A keyword's first text is a value of the schema's type: the format
 * has a default conform to the type said beside it, and a page writes a
 * value anew as the kind the text writes there. A schema's type comes
 * first, written as the one its properties or its items imply, a string
 * otherwise — unless the schema is made of other schemas, which say it.
 * A type written as a list of types, and one that is none of the
 * dialect's, takes no keyword of a type.
 */

import type { SpecSnippet } from './spec-insertion';

/** What a schema says that what it can also say goes by. */
export interface AsyncApiSchemaSaid {
  /** The type it says, where it says one type. */
  type: string | undefined;
  /** Whether it writes a keyword. */
  says: (keyword: string) => boolean;
}

export interface AsyncApiSchemaKeyword {
  keyword: string;
  /** The text the keyword is first written with. */
  snippet: SpecSnippet;
}

type Plain = 'string' | 'integer' | 'number' | 'boolean';

/** A value of each type a text writes on one line. */
const VALUE: Readonly<Record<Plain, string>> = { string: 'value', integer: '0', number: '0', boolean: 'true' };
/** The first of the formats the format's own text lists for a type; true or false has none. */
const FORMAT: Readonly<Partial<Record<Plain, string>>> = { string: 'date-time', integer: 'int32', number: 'float' };

/** The keywords a schema is made of other schemas by: its type is theirs to say. */
const COMPOSERS = ['allOf', 'anyOf', 'oneOf', 'not', 'if'] as const;

const one = (keyword: string, token: string): AsyncApiSchemaKeyword => ({
  keyword,
  snippet: { lines: [`${keyword}: ${token}`], token },
});

const listed = (keyword: string, token: string): AsyncApiSchemaKeyword => ({
  keyword,
  snippet: { lines: [`${keyword}:`, `  - ${token}`], token },
});

const ITEMS: AsyncApiSchemaKeyword = {
  keyword: 'items',
  snippet: { lines: ['items:', '  type: string'], token: 'string' },
};

function isPlain(type: string | undefined): type is Plain {
  return type !== undefined && Object.hasOwn(VALUE, type);
}

/** What a schema of a type a text writes on one line takes, in the order the card reads it. */
function plainKeywords(type: Plain): AsyncApiSchemaKeyword[] {
  const value = VALUE[type];
  const format = FORMAT[type];
  const numeric = type === 'integer' || type === 'number';
  return [
    ...(format !== undefined ? [one('format', format)] : []),
    one('const', value),
    one('default', value),
    listed('enum', value),
    ...(numeric ? [one('minimum', '0'), one('maximum', '100')] : []),
    ...(type === 'string' ? [one('minLength', '1'), one('maxLength', '255'), one('pattern', '^.*$')] : []),
    listed('examples', value),
  ];
}

/** The type a schema that says none is first written with: the one it implies, a string otherwise. */
function impliedType({ says }: AsyncApiSchemaSaid): string {
  if (says('properties')) return 'object';
  return says('items') ? 'array' : 'string';
}

/**
 * What a schema can say of itself, the keywords it says already among
 * them, each with the text it is first written with.
 */
export function asyncApiSchemaKeywords(said: AsyncApiSchemaSaid): AsyncApiSchemaKeyword[] {
  const { type, says } = said;
  return [
    ...(COMPOSERS.some(says) ? [] : [one('type', impliedType(said))]),
    one('description', 'Schema description'),
    ...(isPlain(type) ? plainKeywords(type) : []),
    ...(type === 'array' ? [ITEMS] : []),
    one('deprecated', 'true'),
  ];
}
