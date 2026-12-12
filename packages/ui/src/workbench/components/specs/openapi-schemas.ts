/**
 * OpenAPI's schemas — what a schema of an OpenAPI document's type is
 * one of, the lists it names things in, and what it can say of itself.
 * Which places of a document hold a schema is `openapi-places`'; what a
 * schema's fields read as is `schema-fields`'; what the inside of a
 * schema holds is `schema-places`'; the sets the format closes for its
 * other parts are `openapi-fields`'.
 *
 * A 3.1 text writes its schemas in JSON Schema's own dialect, and one
 * says what a JSON Schema of its type can (`schema-keywords`). A 3.0
 * text writes an older dialect that has no one value and no list of
 * examples: a schema of one is offered neither. The version is the one
 * the text says it is of, under `openapi`. That a schema is no longer
 * to be used is a tick's to say, in every version's text, and no
 * keyword offered here (`openapi-flags`).
 *
 * A schema is written as a reusable one, as the schema of a parameter
 * or of a header, and as the schema of a body under a content type, and
 * inside any of those.
 */

import { OPENAPI_DEPRECATED } from './openapi-flags';
import { openApiHeldAt } from './openapi-places';
import { type SchemaKeyword, type SchemaSaid, schemaKeywords } from './schema-keywords';
import { JSON_SCHEMA_TYPES } from './schema-places';

/** Whether a schema is written at a place: one the document holds, or one written inside it. */
export function openApiSchemaAt(at: readonly string[]): boolean {
  return openApiHeldAt(at) === 'schema';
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
 * what a JSON Schema of its type can, less what it says by a flag and
 * what the dialect of the text's version lacks. `version` is what the
 * text says under `openapi`.
 */
export function openApiSchemaKeywords(version: string | undefined, said: SchemaSaid): SchemaKeyword[] {
  const keywords = schemaKeywords(said).filter(({ keyword }) => keyword !== OPENAPI_DEPRECATED);
  return isVersion30(version) ? keywords.filter(({ keyword }) => !NOT_IN_3_0.has(keyword)) : keywords;
}
