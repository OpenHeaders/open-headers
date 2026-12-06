/**
 * What a spec's page changes of a part that is in the text already —
 * the door to planning it. An Add is `spec-outline-insert`'s.
 *
 * `planSpecRename` answers which stretch of the text another name for a
 * part is written over; `planSpecRemoval` which lines go for a part to
 * be gone, and where the caret stands after. A part is named by where
 * its outline row says it starts, in the same text; how a name is
 * written and which lines are an entry's is the text's syntax's to say
 * (`yaml-rename`, `yaml-remove`). `planSpecField` answers what a part
 * that lacks a field is given to say it, and where: which fields a part
 * has and what each is first written with is its format's to say
 * (`asyncapi-insert`), where the lines land the syntax's
 * (`yaml-insert`). `planSpecValue` answers which stretch a plain value
 * a part says is written over to say another text; which values are
 * plain, and how one is written — as a value of the kind the text
 * writes there — is the syntax's to say (`yaml-value`).
 * The caller applies the plan to the MONACO BUFFER as one undoable
 * edit, never to the mirror.
 *
 * Only a format written in YAML or JSON, on a text written in YAML, has
 * a plan: the other formats have no page that asks, and JSON is written
 * by neither door. Null too while the text does not parse.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { asyncApiFieldPlan } from './asyncapi-insert';
import { findOutlineChain, walkOutlineChain } from './outline-card';
import type { SpecInsertion, SpecPartField, SpecPartValue, SpecReplacement } from './spec-insertion';
import type { SpecOutlineNode } from './spec-outline';
import { type SpecTextSyntax, specFormatHasTextSyntax } from './spec-text-syntax';
import { parseYamlRoot, placeYamlSnippet } from './yaml-insert';
import { planYamlRemoval } from './yaml-remove';
import { planYamlRename } from './yaml-rename';
import { planYamlValue } from './yaml-value';

export type { SpecInsertion, SpecPartField, SpecPartValue, SpecReplacement } from './spec-insertion';

/** The lines of a part taken out of a spec's text. */
export interface SpecRemoval extends SpecReplacement {
  /**
   * Where the caret stands once they are gone: on the nearest group
   * above the part that still stands, so it is in no other part; the
   * text's start where every group above went with it. A place of the
   * text as it was, and of the text left.
   */
  caret: number;
}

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

/**
 * A field a part of `content` does not say yet, written as the part's
 * last lines with its first value selected. The part is named by where
 * it is written, so the plan is of the text as it stands.
 */
export function planSpecField(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  field: SpecPartField,
): SpecInsertion | null {
  if (format !== 'asyncapi' || syntax !== 'yaml') return null;
  const root = parseYamlRoot(content);
  const plan = root === null ? null : asyncApiFieldPlan(root, field);
  return root === null || plan === null ? null : placeYamlSnippet(content, root, plan);
}

/**
 * A plain value of `content` saying another text. The value is named by
 * where it is written, so the plan is of the text as it stands, and of
 * the kind the text writes there: no plan for a text that is no number
 * where it writes a number.
 */
export function planSpecValue(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  value: SpecPartValue,
): SpecReplacement | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const root = parseYamlRoot(content);
  return root === null ? null : planYamlValue(root, content, value.path, value.text);
}

/** The part with this outline key taken out of `content`, the text `groups` were read from; a group is no part. */
export function planSpecRemoval(
  content: string,
  format: SpecFormat,
  syntax: SpecTextSyntax,
  groups: readonly SpecOutlineNode[],
  outlineKey: string,
): SpecRemoval | null {
  if (!specFormatHasTextSyntax(format) || syntax !== 'yaml') return null;
  const steps = walkOutlineChain(groups, findOutlineChain(groups, outlineKey));
  const part = steps[steps.length - 1]?.node;
  if (part === undefined || part.kind === 'group' || part.offset === null) return null;
  const root = parseYamlRoot(content);
  const plan = root === null ? null : planYamlRemoval(content, root, part.offset);
  if (plan === null) return null;
  const above = steps
    .slice(0, -1)
    .reverse()
    .find(({ node }) => node.offset !== null && node.offset < plan.offset);
  return { ...plan, caret: above?.node.offset ?? 0 };
}
