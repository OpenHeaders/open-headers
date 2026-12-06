/**
 * A plain value of a YAML text written anew — the value's own stretch
 * alone, quoted only where the text needs it; its key, a comment that
 * ends its line and every other line stay as they are. This module
 * knows nothing of any format.
 *
 * The value is the one written at a place: the names, and a sequence's
 * indices, from the root down to it. It is one only where the text
 * writes a string on one line, plain or quoted. A number, true or
 * false and nothing are of another kind, which a typed text would
 * change; a block text and a value that runs over lines are written
 * another way; inside a flow collection a plain text ends where a comma
 * or a bracket stands. None of those is a value here.
 */

import { isMap, isScalar, isSeq } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { findPair, yamlScalar } from './yaml-insert';

export interface YamlValue {
  /** Where the value is written: from its first character up to its last, its quotes with it. */
  start: number;
  end: number;
  /** What it says. */
  text: string;
}

/** The value written at `path` under `root`, in the text `content`; null where the text writes none there. */
export function yamlValueAt(root: unknown, content: string, path: readonly string[]): YamlValue | null {
  let node: unknown = root;
  for (const segment of path) {
    if (isMap(node) && !node.flow) node = findPair(node, segment)?.value;
    else if (isSeq(node) && !node.flow) node = node.items[Number(segment)];
    else return null;
  }
  if (!isScalar(node) || typeof node.value !== 'string' || !node.range) return null;
  const [start, end] = node.range;
  return /[\r\n]/.test(content.slice(start, end)) ? null : { start, end, text: node.value };
}

/**
 * The value at `path` saying `text`. No plan for a place that holds no
 * such value, a text that is empty or holds a line break, and the text
 * the value says already.
 */
export function planYamlValue(
  root: unknown,
  content: string,
  path: readonly string[],
  text: string,
): SpecReplacement | null {
  const next = text.trim();
  if (next === '' || /[\r\n]/.test(next)) return null;
  const value = yamlValueAt(root, content, path);
  if (value === null || value.text === next) return null;
  return { offset: value.start, end: value.end, text: yamlScalar(next) };
}
