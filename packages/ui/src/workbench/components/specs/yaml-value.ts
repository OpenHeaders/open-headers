/**
 * A plain value of a YAML text written anew — the value's own stretch
 * alone; its key, a comment that ends its line and every other line
 * stay as they are. This module knows nothing of any format.
 *
 * The value is the one written at a place: the names, and a sequence's
 * indices, from the root down to it. It is one only where the text
 * writes a string, a number or true or false on one line. Nothing is of
 * no kind a text could be typed for; a block text and a value that runs
 * over lines are written another way; inside a flow collection a plain
 * text ends where a comma or a bracket stands. None of those is a value
 * here.
 *
 * A value written anew stays of the kind the text writes: a string is
 * quoted only where the text needs it, so whatever is typed is read
 * back as that string; a number and true or false are written plain,
 * and a text the syntax would read as another kind is none of theirs.
 */

import { isMap, isScalar, isSeq, parseDocument } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { findPair, yamlScalar } from './yaml-insert';

/** What the text writes at a place. */
export type YamlValueKind = 'string' | 'number' | 'boolean';

export interface YamlValue {
  /** Where the value is written: from its first character up to its last, its quotes with it. */
  start: number;
  end: number;
  kind: YamlValueKind;
  /** What it says: a string's own text, a number and true or false as the text writes them. */
  text: string;
}

/** What a value the text reads is, where a text could be typed for it; null for nothing and for a collection. */
export function yamlValueKind(value: unknown): YamlValueKind | null {
  if (typeof value === 'string') return 'string';
  if (typeof value === 'number') return 'number';
  return typeof value === 'boolean' ? 'boolean' : null;
}

/** The value written at `path` under `root`, in the text `content`; null where the text writes none there. */
export function yamlValueAt(root: unknown, content: string, path: readonly string[]): YamlValue | null {
  let node: unknown = root;
  for (const segment of path) {
    if (isMap(node) && !node.flow) node = findPair(node, segment)?.value;
    else if (isSeq(node) && !node.flow) node = node.items[Number(segment)];
    else return null;
  }
  if (!isScalar(node) || !node.range) return null;
  const kind = yamlValueKind(node.value);
  if (kind === null) return null;
  const [start, end] = node.range;
  const written = content.slice(start, end);
  if (/[\r\n]/.test(written)) return null;
  return { start, end, kind, text: typeof node.value === 'string' ? node.value : written };
}

/**
 * What the syntax reads a text as, where it reads all of it, on one
 * line, as one number or as true or false; undefined where it reads
 * anything else — a string, a comment after a value, a collection.
 */
function plainRead(text: string, kind: 'number' | 'boolean'): number | boolean | undefined {
  const doc = parseDocument(text);
  const node = doc.contents;
  if (doc.errors.length > 0 || !isScalar(node) || !node.range) return undefined;
  const [start, end, nodeEnd] = node.range;
  if (start !== 0 || end !== text.length || nodeEnd !== text.length) return undefined;
  const { value } = node;
  if (kind === 'number') return typeof value === 'number' ? value : undefined;
  return typeof value === 'boolean' ? value : undefined;
}

/**
 * A text as a number, or as true or false, written plain on one line:
 * the text itself where the syntax reads all of it as one of that kind,
 * null where it reads anything else.
 */
export function yamlPlain(text: string, kind: 'number' | 'boolean'): string | null {
  return plainRead(text, kind) === undefined ? null : text;
}

/**
 * What a text says as a value of a kind: a string says itself; a number
 * and true or false say what the syntax reads the whole text as.
 * Undefined for a text that is no number, or no true or false, where it
 * is to be one.
 */
export function yamlSaid(text: string, kind: YamlValueKind): string | number | boolean | undefined {
  return kind === 'string' ? text : plainRead(text, kind);
}

/**
 * The value at `path` saying `text`, as a value of the kind the text
 * writes there. No plan for a place that holds no such value, a text
 * that is empty or holds a line break, the text the value says already,
 * and a text that is no number or no true or false where the value is
 * one.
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
  const written = value.kind === 'string' ? yamlScalar(next) : yamlPlain(next, value.kind);
  return written === null ? null : { offset: value.start, end: value.end, text: written };
}
