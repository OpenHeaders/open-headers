/**
 * What a part of a spec's text can say and does not yet — listed at the
 * foot of the part's open row, each with the press that writes it. This
 * is the door: it hands the part to its format.
 *
 * An AsyncAPI 3 part is asked of its format's fields (`asyncapi-fields`)
 * through its reader. A text no reader reads lists none.
 */

import { asyncApiLackedFields } from './asyncapi-fields';
import type { SpecCardSource } from './spec-card';
import type { SpecPartField } from './spec-insertion';

export type { SpecPartField } from './spec-insertion';

/** The fields the part with this outline key lacks, in the order its format lists them. */
export function specPartFields(source: SpecCardSource, outlineKey: string): SpecPartField[] {
  const { document } = source;
  if (document?.format !== 'asyncapi') return [];
  const part = document.reading.partOf(outlineKey);
  return part === undefined ? [] : asyncApiLackedFields(document.reading, part);
}
