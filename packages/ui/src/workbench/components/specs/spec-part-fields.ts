/**
 * What a part of a spec's text can say and does not yet — listed at the
 * foot of the part's open row, each with the press that writes it — and
 * what a field of a part can, listed at the end of the field's line.
 * This is the door: it hands the part, or the field's place, to its
 * format.
 *
 * An AsyncAPI 3 part is asked of its format's fields (`asyncapi-fields`)
 * through its reader, and an OpenAPI part of its own format's
 * (`openapi-fields`); so is what is written at a place a card says a
 * field of its is written at. A text no reader reads lists none.
 *
 * A field that is one plain value on its keyword's line says so
 * (`specFieldSaysValue`), for a page that has the value typed before
 * the field is written; which fields are is their format's to say.
 */

import { asyncApiFieldSaysValue, asyncApiLackedFields } from './asyncapi-fields';
import { openApiLackedFields } from './openapi-fields';
import type { SpecCardSource } from './spec-card';
import type { SpecPartField } from './spec-insertion';

export type { SpecPartField } from './spec-insertion';

/** The fields what is written at a place lacks, in the order its format lists them. */
export function specFieldsAt(source: SpecCardSource, at: readonly string[]): SpecPartField[] {
  const { document } = source;
  if (document === null) return [];
  return document.format === 'openapi'
    ? openApiLackedFields(document.reading, at)
    : asyncApiLackedFields(document.reading, at);
}

/** Whether a field a part lacks is one plain value, of no set: an AsyncAPI part's, where its format says so. */
export function specFieldSaysValue(source: SpecCardSource, field: SpecPartField): boolean {
  const { document } = source;
  return document !== null && document.format === 'asyncapi' && asyncApiFieldSaysValue(document.reading, field);
}

/** The fields the part with this outline key lacks, in the order its format lists them. */
export function specPartFields(source: SpecCardSource, outlineKey: string): SpecPartField[] {
  const part = source.document?.reading.partOf(outlineKey);
  return part === undefined ? [] : specFieldsAt(source, part.path);
}
