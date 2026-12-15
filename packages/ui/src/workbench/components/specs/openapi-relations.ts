/**
 * OpenAPI's relations — which parts of an OpenAPI text a reference can
 * name, and what else in the text names a part.
 *
 * A reference stands where an object of the document would
 * (`openapi-places`), and names a reusable part of that object's kind:
 * a schema a reusable schema, a response a reusable response, and so a
 * parameter, a header, a request body, an example, a link, a callback
 * and a path item — and a content type a reusable content type, in a
 * text that keeps them (`openapi-bodies`). An operation is written in
 * place and names none. A part is named by a pointer to where it is
 * written, and a part written as a reference names another, never
 * itself.
 *
 * What names a part is asked before the part is taken out, since what
 * names it would then lead nowhere.
 *
 * A reference to the part, or to anything written under it, is the
 * reader's to find (`spec-reading`). Two kinds of part are named by
 * their names and never by a reference: a tag by the operations that
 * list it and by the tags that say it as their parent (`openapi-tags`),
 * a security scheme by the requirements that ask for it — the
 * document's own, said as its `security` section, and an operation's
 * (`openapi-security`).
 *
 * What names the part is said as the page says a part: an operation by
 * its method and the path or the webhook it is listed under, any other
 * part by its name.
 */

import { openApiOperations, openApiOperationsTagged } from './openapi-links';
import type { OpenApiComponentKind } from './openapi-part-keys';
import { openApiPartsSection } from './openapi-parts';
import { type OpenApiHeld, openApiHeldAt } from './openapi-places';
import type { OpenApiPart, OpenApiReading } from './openapi-reading';
import { openApiSecurityAsksFor } from './openapi-security';
import { openApiTagsOf } from './openapi-tags';
import { isLocalRef, own, pointerOf, pointerSegments, text, valueAt } from './spec-doc-values';
import type { SpecValuePart } from './spec-value-shapes';

/** The kind of reusable part a reference names, by what would stand in its place. */
const NAMED: Readonly<Partial<Record<OpenApiHeld, OpenApiComponentKind>>> = {
  schema: 'schemas',
  parameter: 'parameters',
  header: 'headers',
  requestBody: 'requestBodies',
  response: 'responses',
  example: 'examples',
  link: 'links',
  callback: 'callbacks',
  pathItem: 'pathItems',
  mediaType: 'mediaTypes',
};

/**
 * The kind of reusable part the reference written at a place names, by
 * the way of every version's text at once (`openapi-places`); null for
 * a place that is no reference, and for one where the format takes
 * none.
 */
export function openApiNamesAt(at: readonly string[]): OpenApiComponentKind | null {
  if (at[at.length - 1] !== '$ref') return null;
  const held = openApiHeldAt(at.slice(0, -1));
  return held === null ? null : (NAMED[held] ?? null);
}

/**
 * The kind of reusable part the reference written at a place of a text
 * names: a kind the text keeps, by the version it declares; null for
 * any other place.
 */
export function openApiNamesIn(reading: OpenApiReading, at: readonly string[]): OpenApiComponentKind | null {
  const kind = openApiNamesAt(at);
  return kind !== null && openApiPartsSection(reading, kind) !== null ? kind : null;
}

/**
 * The parts the reference written at a place can name, the one it names
 * marked; null for a place that is no such reference.
 */
export function openApiNamedAt(reading: OpenApiReading, at: readonly string[]): readonly SpecValuePart[] | null {
  const kind = openApiNamesIn(reading, at);
  if (kind === null) return null;
  const holder = pointerOf(at.slice(0, -1));
  const written = text(valueAt(reading.root, at));
  const named = written !== undefined && isLocalRef(written) ? reading.partAt(pointerSegments(written)) : undefined;
  return reading
    .componentsOf(kind)
    .map((part) => ({ written: pointerOf(part.path), name: part.name, said: part === named }))
    .filter((part) => part.written !== holder);
}

/** What a part goes by where another is said to name it. */
function called(part: OpenApiPart): string {
  return part.method !== undefined && part.under !== undefined ? `${part.method} ${part.under.name}` : part.name;
}

/** What asks for a security scheme by its name: the document's own requirements, then each operation that writes one. */
function schemeUsers(reading: OpenApiReading, scheme: string): string[] {
  return [
    ...(openApiSecurityAsksFor(reading.root.security, scheme) ? ['security'] : []),
    ...openApiOperations(reading)
      .filter((operation) => openApiSecurityAsksFor(own(reading.read(operation).value, 'security'), scheme))
      .map(called),
  ];
}

/** What names a tag by its name: the operations that list it, then the tags that stand under it. */
function tagUsers(reading: OpenApiReading, tag: string): string[] {
  return [
    ...openApiOperationsTagged(reading, tag).map(called),
    ...(openApiTagsOf(reading).byName.get(tag)?.holds ?? []),
  ];
}

/** What names a part by its name and by no reference; none for a part of a kind that only a reference names. */
export function openApiNamedBy(reading: OpenApiReading, part: OpenApiPart): string[] {
  if (part.kind === 'tags') return tagUsers(reading, part.name);
  return part.kind === 'securitySchemes' ? schemeUsers(reading, part.name) : [];
}

/** The names of what names the part with this outline key, each once: by a reference, then by its name. */
export function openApiPartUsers(reading: OpenApiReading, outlineKey: string): string[] {
  const part = reading.partOf(outlineKey);
  if (part === undefined) return [];
  const referred = reading.usesUnder(part).map((use) => (use.part !== undefined ? called(use.part) : use.name));
  return [...new Set([...referred, ...openApiNamedBy(reading, part)])];
}
