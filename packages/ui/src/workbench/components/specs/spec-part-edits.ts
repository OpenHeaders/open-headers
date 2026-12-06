/**
 * What a spec's page changes of a part that is in the text already —
 * the door to planning it. An Add is `spec-outline-insert`'s.
 *
 * `planSpecRename` answers which stretch of the text another name for a
 * part is written over. A part is named by where its outline row says
 * it starts, in the same text; how a name is written is the text's
 * syntax's to say (`yaml-rename`). The caller applies the plan to the
 * MONACO BUFFER as one undoable edit, never to the mirror.
 *
 * Only a format written in YAML or JSON, on a text written in YAML, has
 * a plan: the other formats have no page that asks, and JSON is written
 * by neither door. Null too while the text does not parse.
 */

import type { SpecFormat } from '@openheaders/core/types';
import type { SpecReplacement } from './spec-insertion';
import { type SpecTextSyntax, specFormatHasTextSyntax } from './spec-text-syntax';
import { parseYamlRoot } from './yaml-insert';
import { planYamlRename } from './yaml-rename';

export type { SpecReplacement } from './spec-insertion';

/** Another name for the part that starts at `offset` of `content`. */
export function planSpecRename(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  offset: number,
  name: string,
): SpecReplacement | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const root = parseYamlRoot(content);
  return root === null ? null : planYamlRename(root, offset, name);
}
