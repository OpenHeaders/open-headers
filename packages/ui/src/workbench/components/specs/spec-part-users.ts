/**
 * What else in a spec's text refers to a part — asked before the part
 * is taken out, since a reference to it would then lead nowhere, and
 * not every host has rules that say so. This is the door: it hands the
 * part to its format's reader.
 *
 * An AsyncAPI 3 part is asked of its reader (`asyncapi-reading`): what
 * refers to the part, and to anything written under it. A text no
 * reader reads names none.
 */

import type { SpecCardSource } from './spec-card';

/** The names of what refers to the part with this outline key, as the text writes them. */
export function specPartUsers(source: SpecCardSource, outlineKey: string): string[] {
  const { document } = source;
  if (document?.format !== 'asyncapi') return [];
  const part = document.reading.partOf(outlineKey);
  return part === undefined ? [] : document.reading.usesUnder(part).map((use) => use.name);
}
