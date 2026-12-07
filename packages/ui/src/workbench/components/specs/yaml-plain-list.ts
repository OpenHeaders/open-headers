/**
 * A list of plain values of a YAML text — the names a schema requires,
 * the values it allows — found by where it is written, however the text
 * writes it, with a value it holds from now on, or holds no longer.
 * This module knows nothing of any format.
 *
 * The list is the one written at a place: the names, and a sequence's
 * indices, from the root down to its key. The text writes it as lines,
 * each item on the line of its own `- ` (`yaml-list`), or in flow style
 * on one line (`yaml-flow-list`); a mapping in block style that holds
 * no such key yet, and a key with nothing after it, are a list of no
 * item. It is one only where every item is a plain value, and where its
 * key starts its line: the key's own lines go with the list's last
 * item, and a key written on a sequence's `- ` shares its line.
 *
 * A value is given as a text and a kind: a word, or — where its caller
 * says so — a number, or true or false, as the syntax reads the text. A
 * list whose every item is of one kind says what its items say
 * (`yamlPlainItemsAt`), so a page asks for one of that kind.
 *
 * A value is written as the list's last item, in the style the list
 * stands in; a list the text writes none of yet is written as lines,
 * its key with its first item as its mapping's last lines. A value
 * taken out is the first item that says it — its own line, or its
 * stretch with its comma — and the list's key goes with the last
 * (`yaml-remove`). A word is quoted only where the text needs it, so a
 * name the syntax would read as a number stays a name; a number and
 * true or false are written plain.
 */

import type { YAMLMap } from 'yaml';
import { isScalar } from 'yaml';
import type { SpecInsertion, SpecReplacement } from './spec-insertion';
import {
  planYamlFlowItem,
  planYamlFlowItemRemoval,
  type YamlFlowList,
  yamlFlowListAt,
  yamlFlowWord,
} from './yaml-flow-list';
import { lineStart, nodeRange, placeYamlSnippet, yamlScalar } from './yaml-insert';
import { type YamlList, yamlListAt } from './yaml-list';
import { planYamlItemRemoval } from './yaml-remove';
import { type YamlValueKind, yamlSaid, yamlValueKind } from './yaml-value';

export type YamlPlainList = { style: 'lines'; list: YamlList } | { style: 'flow'; list: YamlFlowList };

/** The items of a list of plain values that are all of one kind. */
export interface YamlPlainItems {
  /** What every item is: a word, a number, true or false. */
  kind: YamlValueKind;
  /**
   * What each item says, in the list's order: a word its own text, a
   * number and true or false as the text writes them.
   */
  said: readonly string[];
}

export type YamlPlainItemPlan =
  | { kind: 'add'; plan: SpecInsertion }
  /**
   * `caret`: a place of the text as it was and of the text left, in the
   * entry the list is written under — the stretch's own start where it
   * stays on the list's line, else the key of the nearest entry above.
   */
  | { kind: 'take'; plan: SpecReplacement; caret: number };

/** The list of plain values written at `path` under `root`, in the text `content`; null where a page can change none there. */
export function yamlPlainListAt(root: unknown, content: string, path: readonly string[]): YamlPlainList | null {
  const flow = yamlFlowListAt(root, content, path);
  const lines = flow === null ? yamlListAt(root, content, path) : null;
  const found: YamlPlainList | null =
    flow !== null ? { style: 'flow', list: flow } : lines !== null ? { style: 'lines', list: lines } : null;
  if (found === null) return null;
  const { key } = found.list;
  const items: readonly unknown[] = found.list.items;
  if (!items.every((item) => isScalar(item))) return null;
  return key === null || content.slice(lineStart(content, key), key).trim() === '' ? found : null;
}

/**
 * What the items of the list written at `path` say, where the list
 * holds one at least and every item is of one kind; null for a list of
 * no item, for items of more than one kind, for one that is nothing,
 * and where a page can change no list there.
 */
export function yamlPlainItemsAt(root: unknown, content: string, path: readonly string[]): YamlPlainItems | null {
  const items: readonly unknown[] = yamlPlainListAt(root, content, path)?.list.items ?? [];
  const said: string[] = [];
  let kind: YamlValueKind | null = null;
  for (const item of items) {
    const value: unknown = isScalar(item) ? item.value : undefined;
    const of = yamlValueKind(value);
    const range = nodeRange(item);
    if (of === null || range === null || (kind !== null && of !== kind)) return null;
    kind = of;
    said.push(typeof value === 'string' ? value : content.slice(range[0], range[1]));
  }
  return kind === null ? null : { kind, said };
}

/**
 * The list at `path` holding the value `text` says from now on, or no
 * longer: a word, or a value of the `kind` said. No plan for a place
 * that holds no such list, a text that is no value of that kind, a
 * value the list holds already, and one it does not hold.
 */
export function planYamlPlainItem(
  root: YAMLMap,
  content: string,
  path: readonly string[],
  text: string,
  held: boolean,
  kind: YamlValueKind = 'string',
): YamlPlainItemPlan | null {
  const found = yamlPlainListAt(root, content, path);
  const value = yamlSaid(text, kind);
  if (found === null || value === undefined) return null;
  const items: readonly unknown[] = found.list.items;
  const index = items.findIndex((item) => isScalar(item) && Object.is(item.value, value));
  if (held) {
    if (index !== -1) return null;
    if (found.style === 'flow') {
      return { kind: 'add', plan: planYamlFlowItem(found.list, kind === 'string' ? yamlFlowWord(text) : text) };
    }
    const token = kind === 'string' ? yamlScalar(text) : text;
    const plan = placeYamlSnippet(content, root, {
      snippet: { lines: [token], token },
      section: { path: [...path], seq: true },
    });
    return plan === null ? null : { kind: 'add', plan };
  }
  // A value the list does not hold is an item neither planner finds.
  if (found.style === 'flow' && items.length > 1) {
    const plan = planYamlFlowItemRemoval(found.list, index);
    return plan === null ? null : { kind: 'take', plan, caret: plan.offset };
  }
  const plan = planYamlItemRemoval(content, root, found.list, index);
  return plan === null ? null : { kind: 'take', plan, caret: found.list.holder ?? 0 };
}
