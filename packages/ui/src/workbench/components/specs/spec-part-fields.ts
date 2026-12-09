/**
 * What a part of a spec's text can say and does not yet — listed at the
 * foot of the part's open row, each with the press that writes it — and
 * what a field of a part can, listed at the end of the field's line.
 * This is the door: it hands the part, or the field's place, to its
 * format.
 *
 * An AsyncAPI 3 part is asked of its format's fields (`asyncapi-fields`)
 * through its reader, and so is what is written at a place a card says
 * a field of its is written at. An OpenAPI part is asked of its own
 * format's (`openapi-fields`); a field of one is asked nothing yet. A
 * text no reader reads lists none.
 */

import { asyncApiLackedFields } from './asyncapi-fields';
import { openApiLackedFields } from './openapi-fields';
import type { SpecCardSource } from './spec-card';
import type { SpecPartField } from './spec-insertion';

export type { SpecPartField } from './spec-insertion';

/** The fields what is written at a place lacks, in the order its format lists them. */
export function specFieldsAt(source: SpecCardSource, at: readonly string[]): SpecPartField[] {
  const { document } = source;
  return document?.format === 'asyncapi' ? asyncApiLackedFields(document.reading, at) : [];
}

/** The fields the part with this outline key lacks, in the order its format lists them. */
export function specPartFields(source: SpecCardSource, outlineKey: string): SpecPartField[] {
  const { document } = source;
  if (document === null) return [];
  if (document.format === 'openapi') {
    const part = document.reading.partOf(outlineKey);
    return part === undefined ? [] : openApiLackedFields(document.reading, part.path);
  }
  const part = document.reading.partOf(outlineKey);
  return part === undefined ? [] : asyncApiLackedFields(document.reading, part.path);
}
