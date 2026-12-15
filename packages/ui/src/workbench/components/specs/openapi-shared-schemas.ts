/**
 * OpenAPI's shared schemas — a schema a part writes in place, written
 * from now on as a reference to a reusable one: which places hold such
 * a schema, where a text keeps its reusable schemas, what one of them
 * can go by, and what the text writes for each. Where the lines land is
 * the syntax's (`yaml-entry-lines`, `yaml-insert`).
 *
 * The schema is a part's own: the one a parameter or a header says,
 * those a content type says its body by — the whole body's, and each
 * item's of a body that is a sequence — and the one a response says of
 * itself (`openapi-places`). A schema written inside a schema is none
 * here, nor is a reusable schema itself, nor the items a parameter or a
 * header says its type by: the format has those name no schema.
 *
 * A text keeps its reusable schemas where its declared version has it
 * (`openapi-parts`): this asks it of a text.
 *
 * A reusable schema goes by a name of the letters the format allows a
 * component: letters, digits, a dot, a hyphen and an underscore. The
 * reference to one is a pointer to where it is written. A schema made
 * reusable says under its name what it said in place, as the text wrote
 * it: its lines stand as they did, each as far in from its new key as
 * it was from its own.
 */

import { type OpenApiPartsKept, openApiPartsSection } from './openapi-parts';
import { type OpenApiHeld, openApiHeldAt } from './openapi-places';
import { pointerOf } from './spec-doc-values';
import type { SpecSnippet } from './spec-insertion';
import { yamlScalar } from './yaml-insert';

/** Where a text keeps its reusable schemas, by the names from its root, by the rules it is read by. */
export function openApiReusableSchemas(kept: OpenApiPartsKept): readonly string[] {
  return openApiPartsSection(kept, 'schemas') ?? [];
}

/** What says a schema of its own. */
const SAYS_SCHEMA: ReadonlySet<OpenApiHeld> = new Set<OpenApiHeld>(['parameter', 'header', 'mediaType', 'response']);

/** Whether a place is a part's own schema: a parameter's, a header's, one a content type says its body by, a response's own. */
export function openApiSharedSchemaAt(at: readonly string[]): boolean {
  if (at.length === 0 || at[at.length - 1] === 'items' || openApiHeldAt(at) !== 'schema') return false;
  const holder = openApiHeldAt(at.slice(0, -1));
  return holder !== null && SAYS_SCHEMA.has(holder);
}

/** Whether a text is a name a reusable schema can go by. */
export function openApiSchemaNameFits(name: string): boolean {
  return /^[A-Za-z0-9._-]+$/.test(name);
}

/** The reference to the reusable schema of a name, as a text that keeps its reusable schemas at `section` writes one. */
export function openApiSchemaReference(section: readonly string[], name: string): string {
  return pointerOf([...section, name]);
}

/**
 * A schema written as a reference to the reusable one of a name, under
 * the keyword it is said under; `section` is where the text keeps its
 * reusable schemas.
 */
export function openApiSharedSnippet(keyword: string, name: string, section: readonly string[]): SpecSnippet {
  const token = yamlScalar(openApiSchemaReference(section, name));
  return { lines: [`${keyword}:`, `  $ref: ${token}`], token };
}

/**
 * A reusable schema of a name saying what a schema said in place:
 * `said` is what followed that schema's key, the rest of the key's line
 * first. Its name is what ends up selected.
 */
export function openApiSchemaMadeSnippet(name: string, said: readonly string[]): SpecSnippet {
  const [first = ':', ...rest] = said;
  const token = yamlScalar(name);
  return { lines: [`${token}${first}`, ...rest], token };
}
