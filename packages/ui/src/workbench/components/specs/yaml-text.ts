/**
 * A text of a YAML text written anew — a string a key says, however the
 * text writes it: on its key's line, over lines, or as a block under
 * its key. A description is one. A value of one line and of any kind is
 * `yaml-value`'s. This module knows nothing of any format.
 *
 * The text is the one written at a place: the names, and a sequence's
 * indices, from the root down to its key. It is one only where the
 * mapping its key is written in is in block style and the key says a
 * string that is more than space. A number, true or false, nothing, a
 * mapping, a list and an alias are none here.
 *
 * What is typed is read with the space around it left out and a line of
 * space alone as an empty one, and written as the string it is — one
 * line as one scalar, quoted only where the text needs it, lines as a
 * literal block — over the text's own stretch alone:
 *
 * - A block that stands stays one, whatever it is given. The line of
 *   its mark stays as it is, its chomping mark and a comment after it
 *   with it; so do the margin of its lines and the empty lines after
 *   its last. A folded block given lines is marked literal, since a
 *   folded one would join them; a mark that says its margin in a number
 *   is written without it, the lines two spaces in from the key.
 * - A text written with no block takes one where it is given lines:
 *   `|-` where it started, so what is read back is what was typed, a
 *   comment that ended its line kept on the mark's, the lines two
 *   spaces in from the key.
 *
 * A typed text starts at its first line's first character, which is
 * what tells a block's margin: no mark needs a number.
 */

import type { Scalar } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import type { SpecReplacement } from './spec-insertion';
import { findPair, lineStart, nodeRange, yamlScalar } from './yaml-insert';

export interface YamlText {
  /** Where the text is written: from its first character — a block's mark — up to its end, a block's last line break with it. */
  start: number;
  end: number;
  /** What it says: the space around it left out, a line of space alone an empty one. */
  text: string;
}

interface Found extends YamlText {
  /** Whether the text writes it as a block under its key. */
  block: boolean;
  /** How far in its key starts on its line. */
  keyColumn: number;
}

/** A text as lines: the space around it left out, a line of space alone an empty one. */
function linesOf(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .trim()
    .split('\n')
    .map((line) => (line.trim() === '' ? '' : line));
}

function isBlock(node: Scalar): boolean {
  return node.type === 'BLOCK_LITERAL' || node.type === 'BLOCK_FOLDED';
}

function find(root: unknown, content: string, path: readonly string[]): Found | null {
  let node: unknown = root;
  for (const segment of path.slice(0, -1)) {
    if (isMap(node)) node = findPair(node, segment)?.value;
    else if (isSeq(node)) node = node.items[Number(segment)];
    else return null;
  }
  const keyword = path[path.length - 1];
  // Whatever stands under a mapping in flow style is in flow style too: the last mapping says it for them all.
  if (keyword === undefined || !isMap(node) || node.flow) return null;
  const pair = findPair(node, keyword);
  const key = nodeRange(pair?.key)?.[0];
  const value = pair?.value;
  if (key === undefined || !isScalar(value) || typeof value.value !== 'string' || !value.range) return null;
  const text = linesOf(value.value).join('\n');
  if (text === '') return null;
  const [start, end] = value.range;
  return { start, end, text, block: isBlock(value), keyColumn: key - lineStart(content, key) };
}

/** The text written at `path` under `root`, in the text `content`; null where the text writes none there. */
export function yamlTextAt(root: unknown, content: string, path: readonly string[]): YamlText | null {
  const found = find(root, content, path);
  return found === null ? null : { start: found.start, end: found.end, text: found.text };
}

/** Where the line a place is on ends: before its line break, the text's end where it has none. */
function lineEnd(content: string, offset: number): number {
  const lineBreak = content.indexOf('\n', offset);
  if (lineBreak === -1) return content.length;
  return content[lineBreak - 1] === '\r' ? lineBreak - 1 : lineBreak;
}

/**
 * The text at `path` saying `text`. No plan for a place that holds no
 * text, a text that is space alone, and the text the place says
 * already.
 */
export function planYamlText(
  root: unknown,
  content: string,
  path: readonly string[],
  text: string,
): SpecReplacement | null {
  const found = find(root, content, path);
  const lines = linesOf(text);
  const next = lines.join('\n');
  if (found === null || next === '' || next === found.text) return null;
  const { start, end } = found;
  const lineBreak = content.includes('\r\n') ? '\r\n' : '\n';
  const under = (margin: string) => lines.map((line) => (line === '' ? '' : `${margin}${line}`)).join(lineBreak);
  const fromKey = ' '.repeat(found.keyColumn + 2);
  if (!found.block) {
    if (lines.length === 1) return { offset: start, end, text: yamlScalar(next) };
    const ends = lineEnd(content, end);
    const after = content.slice(end, ends).trimEnd();
    return { offset: start, end: ends, text: `|-${after}${lineBreak}${under(fromKey)}` };
  }
  const written = content.slice(start, end);
  const markEnd = written.search(/[^|>+\-\d]/);
  const mark = written.slice(0, markEnd);
  const bodyStart = written.indexOf('\n') + 1;
  const body = written.slice(bodyStart);
  const numbered = /\d/.test(mark);
  const anew = numbered || (mark.startsWith('>') && lines.length > 1);
  // The margin of the lines that stand is that of the first that holds any text.
  const lead = body.slice(0, body.search(/\S/));
  const margin = numbered ? fromKey : lead.slice(lead.lastIndexOf('\n') + 1);
  // The last line's break, and the empty lines a block that keeps them holds after it.
  const tail = body.slice(body.search(/(?:\r?\n[ \t]*)*$/));
  return {
    offset: start,
    end,
    text: `${anew ? `|${mark.replace(/[^+-]/g, '')}` : mark}${written.slice(markEnd, bodyStart)}${under(margin)}${tail}`,
  };
}
