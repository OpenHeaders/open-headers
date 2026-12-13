/**
 * What a schema a part of a spec's text writes in place can be written
 * as a reference to — asked by where the schema is written, when a page
 * draws the presses at its foot. This is the door: it hands the place
 * to the text's syntax and to its format. The shapes are
 * `spec-value-shapes`.
 *
 * The format says which places hold a part's own schema, where a text
 * keeps its reusable schemas and what one of them can go by
 * (`openapi-shared-schemas`). The text says whether a page can write the
 * schema's entry anew by itself (`spec-reading`), and which reusable
 * schemas it holds: one made of the schema takes the name of none of
 * them, and any of them can be named in its place.
 *
 * A card says where a schema is written, and no more: a view that
 * changes no text asks nothing here.
 */

import {
  OPENAPI_REUSABLE_SCHEMAS,
  OPENAPI_VERSION_KEY,
  openApiSchemaNameFits,
  openApiSharedSchemaAt,
} from './openapi-shared-schemas';
import type { SpecCardSource } from './spec-card';
import { isRecord, own, pointerOf, refOf, valueAt } from './spec-doc-values';
import type { SpecValueShared } from './spec-value-shapes';

export type { SpecValueShared } from './spec-value-shapes';

/**
 * What the schema written at `at` can be written as a reference to;
 * null for a place that is no part's own schema, a schema that is a
 * reference already, a text that keeps its reusable schemas elsewhere,
 * and an entry a page cannot write by itself.
 */
export function specValueShared(source: SpecCardSource, at: readonly string[]): SpecValueShared | null {
  const { document } = source;
  if (document === null || document.format !== 'openapi' || !openApiSharedSchemaAt(at)) return null;
  const { reading } = document;
  if (own(reading.root, OPENAPI_VERSION_KEY) === undefined || !reading.takesEntryAt(at)) return null;
  const schema = valueAt(reading.root, at);
  if (!isRecord(schema) || refOf(schema) !== undefined) return null;
  const held = valueAt(reading.root, OPENAPI_REUSABLE_SCHEMAS);
  const names = isRecord(held) ? Object.keys(held) : [];
  return {
    name: { taken: names, known: [], fits: openApiSchemaNameFits },
    offers: names.map((name) => ({ written: pointerOf([...OPENAPI_REUSABLE_SCHEMAS, name]), name })),
  };
}
