/**
 * What else in a spec's text refers to a part — asked before the part
 * is taken out, since a reference to it would then lead nowhere, and
 * not every host has rules that say so. This is the door: it hands the
 * part to its format.
 *
 * An AsyncAPI part is asked of its reader (`asyncapi-reading`): what
 * refers to the part, and to anything written under it — and, of a tag
 * the document lists as its own, the parts that say it by its name
 * (`asyncapi-tags`). An OpenAPI part
 * is asked of its format (`openapi-relations`), which names some parts
 * by their names too. A text no reader reads names none.
 */

import { asyncApiTagUsers } from './asyncapi-tags';
import { openApiPartUsers } from './openapi-relations';
import type { SpecCardSource } from './spec-card';

/** The names of what refers to the part with this outline key, as the text writes them. */
export function specPartUsers(source: SpecCardSource, outlineKey: string): string[] {
  const { document } = source;
  if (document === null) return [];
  if (document.format === 'openapi') return openApiPartUsers(document.reading, outlineKey);
  const { reading } = document;
  const part = reading.partOf(outlineKey);
  if (part === undefined) return [];
  const referred = reading.usesUnder(part).map((use) => use.name);
  const named = reading.tags.includes(part) ? asyncApiTagUsers(reading, part.name).map((user) => user.name) : [];
  return [...new Set([...referred, ...named])];
}
