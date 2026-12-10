/**
 * OpenAPI's schemas — the places of an OpenAPI document that hold a
 * schema, what a schema's type is one of, and what a schema can say of
 * itself. What a schema's fields read as is `schema-fields`'; what the
 * inside of a schema holds is `schema-places`'; the sets the format
 * closes for its other parts are `openapi-fields`'.
 *
 * A 3.1 text writes its schemas in JSON Schema's own dialect, and one
 * says what a JSON Schema of its type can (`schema-keywords`). A 3.0
 * text writes an older dialect that has no one value and no list of
 * examples: a schema of one is offered neither. The version is the one
 * the text says it is of, under `openapi`.
 *
 * A schema is written as a reusable one, as the schema of a parameter
 * or of a header, and as the schema of a body under a content type. The
 * way to one is the format's own, walked from the document's root by
 * what each object holds: a path or a webhook its operations and its
 * parameters; an operation its parameters, its request body, its
 * responses and its callbacks; a callback a path item under each
 * address; a response its headers and its bodies. A place reached any
 * other way holds none here — an example is data, whatever its keys
 * say.
 *
 * A place is a place of the text as written: a part named by a
 * reference is that part's to say, at its own place.
 */

import { isOpenApiOperationVerb } from './openapi-part-keys';
import { type SchemaKeyword, type SchemaSaid, schemaKeywords } from './schema-keywords';
import { JSON_SCHEMA_TYPES, leadsToSchema } from './schema-places';

/** What an object of the document is, for where a schema stands under it. */
type Held =
  | 'pathItem'
  | 'operation'
  | 'parameter'
  | 'header'
  | 'requestBody'
  | 'response'
  | 'mediaType'
  | 'callback'
  | 'schema';

/** A step of the way: how many names it takes, and what stands at its end. */
interface Step {
  takes: number;
  held: Held;
}

/** The reusable parts a schema stands in or under, by their section of `components`. */
const REUSABLE: Readonly<Record<string, Held>> = {
  schemas: 'schema',
  parameters: 'parameter',
  headers: 'header',
  responses: 'response',
  requestBodies: 'requestBody',
  callbacks: 'callback',
  pathItems: 'pathItem',
};

/** An entry of a map the object holds under a keyword: the keyword, then the entry's name. */
function entry(names: readonly string[], keyword: string, held: Held): Step | null {
  return names[0] === keyword && names[1] !== undefined ? { takes: 2, held } : null;
}

/** What the document holds at its start: a path, a webhook, a reusable part. */
function start(at: readonly string[]): Step | null {
  const [section, name, third] = at;
  if ((section === 'paths' || section === 'webhooks') && name !== undefined) return { takes: 2, held: 'pathItem' };
  if (section !== 'components' || name === undefined || third === undefined) return null;
  return Object.hasOwn(REUSABLE, name) ? { takes: 3, held: REUSABLE[name] } : null;
}

/** What stands under an object by the names that follow it; null where no schema lies that way. */
function next(held: Held, names: readonly string[]): Step | null {
  const [first] = names;
  switch (held) {
    case 'pathItem':
      return (
        entry(names, 'parameters', 'parameter') ??
        (first !== undefined && isOpenApiOperationVerb(first) ? { takes: 1, held: 'operation' } : null)
      );
    case 'operation':
      return (
        entry(names, 'parameters', 'parameter') ??
        entry(names, 'responses', 'response') ??
        entry(names, 'callbacks', 'callback') ??
        (first === 'requestBody' ? { takes: 1, held: 'requestBody' } : null)
      );
    case 'callback':
      return first !== undefined ? { takes: 1, held: 'pathItem' } : null;
    case 'parameter':
    case 'header':
      return first === 'schema' ? { takes: 1, held: 'schema' } : entry(names, 'content', 'mediaType');
    case 'requestBody':
      return entry(names, 'content', 'mediaType');
    case 'response':
      return entry(names, 'headers', 'header') ?? entry(names, 'content', 'mediaType');
    case 'mediaType':
      return first === 'schema' ? { takes: 1, held: 'schema' } : null;
    case 'schema':
      return null;
  }
}

/** How many names lead to the schema a place is written in or under; null for a place in none. */
function schemaLead(at: readonly string[]): number | null {
  let taken = 0;
  for (let step = start(at); step !== null; step = next(step.held, at.slice(taken))) {
    taken += step.takes;
    if (step.held === 'schema') return taken;
  }
  return null;
}

/** Whether a schema is written at a place: one the document holds, or one written inside it. */
export function openApiSchemaAt(at: readonly string[]): boolean {
  const lead = schemaLead(at);
  return lead !== null && leadsToSchema(at.slice(lead));
}

/** The types the value written at a place is one of, where the place is a schema's type; null for any other place. */
export function openApiSchemaTypesAt(at: readonly string[]): readonly string[] | null {
  return at[at.length - 1] === 'type' && openApiSchemaAt(at.slice(0, -1)) ? JSON_SCHEMA_TYPES : null;
}

/** Whether a place is the list by which a schema names the properties it requires. */
export function openApiSchemaRequiresAt(at: readonly string[]): boolean {
  return at[at.length - 1] === 'required' && openApiSchemaAt(at.slice(0, -1));
}

/** Whether a place is the list by which a schema names the values it allows. */
export function openApiSchemaAllowsAt(at: readonly string[]): boolean {
  return at[at.length - 1] === 'enum' && openApiSchemaAt(at.slice(0, -1));
}

/** The keywords the dialect of a 3.0 text does not have. */
const NOT_IN_3_0: ReadonlySet<string> = new Set(['const', 'examples']);

/** Whether a text is of 3.0 by the version it says: `3.0.3`, and `3.0` as a text or as the number it reads as. */
function isVersion30(version: string | undefined): boolean {
  return version !== undefined && /^3(\.0(\.|$)|$)/.test(version);
}

/**
 * What a schema of a text can say of itself, the keywords it says
 * already among them, each with the text it is first written with:
 * what a JSON Schema of its type can, less what the dialect of the
 * text's version lacks. `version` is what the text says under
 * `openapi`.
 */
export function openApiSchemaKeywords(version: string | undefined, said: SchemaSaid): SchemaKeyword[] {
  const keywords = schemaKeywords(said);
  return isVersion30(version) ? keywords.filter(({ keyword }) => !NOT_IN_3_0.has(keyword)) : keywords;
}
