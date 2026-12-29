/**
 * What "Add rule" writes into the rules' text — one of the start page's
 * three examples (`rules-file-starter`), under `rules`, for the text as
 * it stands. A choice is there only where its example would read: a
 * built-in rule is switched or graded by a name a set the text extends
 * holds, no name is written under `rules` twice, and a text written as
 * JSON, or one that does not parse, takes no added text.
 *
 * A rule of the workspace's own goes by a name no rule has yet, so it is
 * there for every text that takes one.
 */

import { isMap, isScalar, isSeq, parseDocument, YAMLMap } from 'yaml';
import type { SpecInsertion, SpecSnippet } from '../spec-insertion';
import { uniqueName } from '../spec-insertion';
import { findPair, keysAt, placeYamlSnippet, type YamlSection } from '../yaml-insert';
import { gradeExample, offExample, ownRuleExample, RULES_FILE_EXAMPLE_RULES } from './rules-file-starter';

export type RulesFileAdd = 'off' | 'grade' | 'own-rule';

export const RULES_FILE_ADDS: readonly RulesFileAdd[] = ['off', 'grade', 'own-rule'];

/** The rule each built-in example names, by the set that holds it; the first set a text extends gives its own. */
const SET_EXAMPLES: ReadonlyArray<{ set: string; off: string; grade: string }> = [
  { set: 'spectral:oas', off: RULES_FILE_EXAMPLE_RULES.off, grade: RULES_FILE_EXAMPLE_RULES.grade },
  { set: 'spectral:asyncapi', off: 'asyncapi-info-contact', grade: 'asyncapi-operation-description' },
];

const RULES: YamlSection = { path: ['rules'], seq: false };

/** The root a text is added to: its block mapping, or an empty one for a text that says nothing yet. */
function rootOf(text: string): YAMLMap | null {
  const doc = parseDocument(text);
  if (doc.errors.length > 0) return null;
  if (doc.contents === null) return new YAMLMap();
  return isMap(doc.contents) && !doc.contents.flow ? doc.contents : null;
}

/** The sets a text extends, by the names it writes: one name, or a list of names, each alone or paired with its mode. */
function extendedSets(root: YAMLMap): Set<string> {
  const written = findPair(root, 'extends')?.value;
  const names = new Set<string>();
  for (const entry of isSeq(written) ? written.items : [written]) {
    const name = isSeq(entry) ? entry.items[0] : entry;
    if (isScalar(name) && typeof name.value === 'string') names.add(name.value);
  }
  return names;
}

const named = (lines: string[], token: string): SpecSnippet => ({ lines, token });

/** Each choice the text takes as it stands, with the edit that writes it; in the order the press lists them. */
export function planRulesFileAdds(text: string): ReadonlyMap<RulesFileAdd, SpecInsertion> {
  const plans = new Map<RulesFileAdd, SpecInsertion>();
  const root = rootOf(text);
  if (root === null) return plans;
  const taken = keysAt(root, RULES.path);
  const extended = extendedSets(root);
  const builtIn = SET_EXAMPLES.find(({ set }) => extended.has(set));
  const ownName = uniqueName(RULES_FILE_EXAMPLE_RULES.own, taken, '-');
  const snippets: Record<RulesFileAdd, SpecSnippet | null> = {
    off: builtIn && !taken.has(builtIn.off) ? named(offExample(builtIn.off), builtIn.off) : null,
    grade: builtIn && !taken.has(builtIn.grade) ? named(gradeExample(builtIn.grade), builtIn.grade) : null,
    'own-rule': named(ownRuleExample(ownName), ownName),
  };
  for (const add of RULES_FILE_ADDS) {
    const snippet = snippets[add];
    const plan = snippet === null ? null : placeYamlSnippet(text, root, { snippet, section: RULES });
    if (plan !== null) plans.set(add, plan);
  }
  return plans;
}
