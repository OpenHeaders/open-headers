/**
 * What else in an OpenAPI text names a part — asked before the part is
 * taken out, since what names it would then lead nowhere.
 *
 * A reference to the part, or to anything written under it, is the
 * reader's to find (`spec-reading`). Two kinds of part are named by
 * their names and never by a reference: a tag by the operations that
 * list it, a security scheme by the requirements that ask for it — the
 * document's own, said as its `security` section, and an operation's.
 *
 * What names the part is said as the page says a part: an operation by
 * its method and the path or the webhook it is listed under, any other
 * part by its name.
 */

import { openApiOperations, openApiOperationsTagged } from './openapi-links';
import type { OpenApiPart, OpenApiReading } from './openapi-reading';
import { isRecord, list, own } from './spec-doc-values';

/** What a part goes by where another is said to name it. */
function called(part: OpenApiPart): string {
  return part.kind === 'operations' && part.under !== undefined
    ? `${part.name.toUpperCase()} ${part.under.name}`
    : part.name;
}

/** Whether a list of security requirements asks for a scheme. */
function asksFor(security: unknown, scheme: string): boolean {
  return list(security).some((requirement) => isRecord(requirement) && Object.hasOwn(requirement, scheme));
}

/** What asks for a security scheme by its name: the document's own requirements, then each operation that writes one. */
function schemeUsers(reading: OpenApiReading, scheme: string): string[] {
  return [
    ...(asksFor(reading.root.security, scheme) ? ['security'] : []),
    ...openApiOperations(reading)
      .filter((operation) => asksFor(own(reading.read(operation).value, 'security'), scheme))
      .map(called),
  ];
}

/** What names a part by its name and by no reference; none for a part of a kind that only a reference names. */
export function openApiNamedBy(reading: OpenApiReading, part: OpenApiPart): string[] {
  if (part.kind === 'tags') return openApiOperationsTagged(reading, part.name).map(called);
  return part.kind === 'securitySchemes' ? schemeUsers(reading, part.name) : [];
}

/** The names of what names the part with this outline key, each once: by a reference, then by its name. */
export function openApiPartUsers(reading: OpenApiReading, outlineKey: string): string[] {
  const part = reading.partOf(outlineKey);
  if (part === undefined) return [];
  const referred = reading.usesUnder(part).map((use) => (use.part !== undefined ? called(use.part) : use.name));
  return [...new Set([...referred, ...openApiNamedBy(reading, part)])];
}
