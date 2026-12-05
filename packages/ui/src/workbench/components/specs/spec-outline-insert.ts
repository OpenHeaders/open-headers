/**
 * Spec outline Add affordances — the door to insertion planning.
 *
 * `planSpecInsertion` answers WHERE a scaffolded part lands and WHAT
 * text to insert. Each format owns its parts and their text
 * (`openapi-insert`, `asyncapi-insert`); `yaml-insert` owns where text
 * lands in a YAML document; this module hands a target to the format
 * it belongs to. Which part of a text takes an Add is the outline's to
 * say (`SpecOutlineNode.insert`), read by each format off its own text.
 * The caller applies the plan to the MONACO BUFFER (undoable edit;
 * dirty derives) — never to the mirror; the verbatim save law is
 * untouched.
 *
 * YAML-only by design (S6 ratification): a text written in JSON hides
 * the affordances — JSON emission lands with the import legs if demand
 * shows. Returns null when the buffer does not currently parse to a
 * mapping (the validation strip is already telling the user why), and
 * wherever the target's format has nothing to write there.
 */

import type { SpecFormat } from '@openheaders/core/types';
import type { YAMLMap } from 'yaml';
import { type AsyncApiInsertTarget, asyncApiInsertPlan } from './asyncapi-insert';
import { type OpenApiInsertTarget, openApiInsertPlan } from './openapi-insert';
import type { SpecInsertion } from './spec-insertion';
import { type SpecTextSyntax, specFormatHasTextSyntax } from './spec-text-syntax';
import { parseYamlRoot, placeYamlSnippet, type YamlInsertPlan } from './yaml-insert';

export type { SpecInsertion } from './spec-insertion';

export type SpecInsertTarget = OpenApiInsertTarget | AsyncApiInsertTarget;

/**
 * Whether a spec's text takes a scaffolded part: the snippets are
 * YAML, so a text written in JSON offers no Add, and neither does a
 * format with a syntax of its own. `syntax` is what the text is
 * written in, whatever its file is named.
 */
export function specAcceptsInserts(format: SpecFormat, syntax: SpecTextSyntax): boolean {
  return specFormatHasTextSyntax(format) && syntax === 'yaml';
}

function yamlInsertPlan(root: YAMLMap, target: SpecInsertTarget): YamlInsertPlan | null {
  switch (target.kind) {
    case 'asyncServer':
    case 'asyncChannel':
    case 'asyncOperation':
    case 'asyncSchema':
    case 'asyncMessage':
      return asyncApiInsertPlan(root, target);
    default:
      return openApiInsertPlan(root, target);
  }
}

export function planSpecInsertion(content: string, target: SpecInsertTarget): SpecInsertion | null {
  const root = parseYamlRoot(content);
  if (root === null) return null;
  const plan = yamlInsertPlan(root, target);
  return plan === null ? null : placeYamlSnippet(content, root, plan);
}
