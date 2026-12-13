/**
 * What a spec's page changes of a schema a part writes in place, to
 * have it written as a reference to a reusable one — the door to
 * planning it, beside the door for a part's other edits
 * (`spec-part-edits`).
 *
 * `planSpecShared` answers which stretches of the text are written for
 * the schema to stand as a reference. Named after a reusable schema the
 * text holds, the schema's own lines are written over by the reference
 * and what they said is gone. Named after one the text holds none by
 * yet, what the schema said is written under that name first, as the
 * last of the text's reusable schemas — their section's key with it
 * where the text writes none yet — and the reference stands in its
 * place: the two are one edit.
 *
 * Which places hold such a schema, where a text keeps its reusable
 * ones, what one can go by and what the text writes for each is the
 * format's to say (`openapi-shared-schemas`); which lines are the
 * schema's own, what they say and where the new ones land the syntax's
 * (`yaml-entry-lines`, `yaml-insert`). The caller applies the plan to
 * the MONACO BUFFER as one undoable edit, never to the mirror.
 *
 * No plan for a format with no such schema, a text that is no YAML or
 * does not parse, a place that is no part's own schema, a text that
 * keeps its reusable schemas elsewhere, a schema that is no mapping or
 * is a reference already, a name the text holds no reusable schema by —
 * or, for one made, a text that is no name or one taken — an entry a
 * page cannot write by itself, and a text that would no longer read.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { isMap } from 'yaml';
import {
  OPENAPI_REUSABLE_SCHEMAS,
  OPENAPI_VERSION_KEY,
  openApiSchemaMadeSnippet,
  openApiSchemaNameFits,
  openApiSharedSchemaAt,
  openApiSharedSnippet,
} from './openapi-shared-schemas';
import type { SpecPartShared, SpecReplacement } from './spec-insertion';
import { type SpecTextSyntax, specFormatHasTextSyntax } from './spec-text-syntax';
import { planYamlEntryLines, yamlEntrySaidAt } from './yaml-entry-lines';
import { findPair, keysAt, parseYamlRoot, placeYamlSnippet } from './yaml-insert';
import { yamlNodeAt } from './yaml-node';
import { yamlWrittenWhole } from './yaml-reads';

export type { SpecPartShared } from './spec-insertion';

/**
 * A schema of a spec's text written as a reference: the stretches
 * written, in the order the text writes them, no two sharing a place.
 */
export interface SpecSharing {
  stretches: SpecReplacement[];
  /**
   * Where the caret stands, on the key of what holds the schema: `from`
   * in the text as it was, `to` in the text written — the reusable
   * schemas may stand above it, and are then longer than they were.
   */
  caret: { from: number; to: number };
}

/** A text with a stretch of it written anew. */
function written(content: string, { offset, end, text }: SpecReplacement): string {
  return content.slice(0, offset) + text + content.slice(end);
}

/**
 * Two stretches of one text as the one edit they are, in the text's
 * order; null where one starts inside the other, and where the text
 * left would no longer read.
 */
function together(content: string, first: SpecReplacement, second: SpecReplacement): SpecReplacement[] | null {
  const [above, below] = first.offset <= second.offset ? [first, second] : [second, first];
  if (below.offset < above.end) return null;
  // The one below is written first: the one above then stands where it stood.
  return yamlWrittenWhole(written(content, below), above) === null ? null : [above, below];
}

/**
 * The schema `shared` names, of `content`, written as a reference to
 * the reusable schema of its name. The schema is named by where it is
 * written, so the plan is of the text as it stands.
 */
export function planSpecShared(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  shared: SpecPartShared,
): SpecSharing | null {
  if (!specFormatHasTextSyntax(format) || format === 'asyncapi' || syntax !== 'yaml') return null;
  const { path, name, made } = shared;
  const keyword = path[path.length - 1];
  if (keyword === undefined || !openApiSharedSchemaAt(path)) return null;
  const root = parseYamlRoot(content);
  if (root === null || findPair(root, OPENAPI_VERSION_KEY) === null) return null;
  const schema = yamlNodeAt(root, path);
  if (!isMap(schema) || findPair(schema, '$ref') !== null) return null;
  const held = keysAt(root, [...OPENAPI_REUSABLE_SCHEMAS]).has(name);
  if (made ? held || !openApiSchemaNameFits(name) : !held) return null;
  // What the schema says is read before its lines are written over.
  const said = made ? yamlEntrySaidAt(root, content, path) : null;
  const over = planYamlEntryLines(root, content, path, openApiSharedSnippet(keyword, name));
  if (over === null || over.kind !== 'over') return null;
  if (said === null) return made ? null : { stretches: [over.plan], caret: { from: over.caret, to: over.caret } };
  const placed = placeYamlSnippet(content, root, {
    snippet: openApiSchemaMadeSnippet(name, said),
    section: { path: [...OPENAPI_REUSABLE_SCHEMAS], seq: false },
  });
  if (placed === null) return null;
  const stretches = together(content, over.plan, { offset: placed.offset, end: placed.offset, text: placed.text });
  if (stretches === null) return null;
  const above = placed.offset <= over.caret ? placed.text.length : 0;
  return { stretches, caret: { from: over.caret, to: over.caret + above } };
}
