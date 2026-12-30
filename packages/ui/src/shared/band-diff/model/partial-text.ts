/**
 * The text a pair makes when only some of its changes are taken: the
 * old text with each taken change's new lines in the place of its old
 * ones, and every other line as the old text has it. With every change
 * taken it is the new text's lines; with none, the old text.
 *
 * A change is known across two reads of the pair by where it sits in
 * the old text and what its new lines are (`changeKey`): the old side
 * of a pair against a commit does not move while the new side is
 * worked on, so a change that is still there keeps its key.
 */

import type { Change } from './changes';

interface EndedLine {
  line: string;
  /** The separator that ends the line; the text's last line has none. */
  end: string;
}

/** A text's lines, each with the separator that ends it — one for each line `splitLines` gives. */
function splitEndedLines(text: string): EndedLine[] {
  if (text === '') return [];
  const lines: EndedLine[] = [];
  let at = 0;
  for (const found of text.matchAll(/\r\n|\r|\n/g)) {
    lines.push({ line: text.slice(at, found.index), end: found[0] });
    at = found.index + found[0].length;
  }
  lines.push({ line: text.slice(at), end: '' });
  return lines;
}

/** FNV-1a over a string's UTF-16 units, as eight hex digits. */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return (value >>> 0).toString(16).padStart(8, '0');
}

/** What one change goes by across two reads of its pair. */
export function changeKey(change: Change, newLines: readonly string[]): string {
  return `${change.oldStart}:${change.oldEnd}:${hash(newLines.slice(change.newStart, change.newEnd).join('\n'))}`;
}

/**
 * The old text with the changes `taken` says applied. `changes` are the
 * pair's, read with nothing ignored. A line that lost its separator by
 * coming to stand before another takes the separator the new text uses
 * (the old text's, where the new has none; a line feed where neither).
 */
export function partialText(
  oldText: string,
  newText: string,
  changes: readonly Change[],
  taken: (index: number) => boolean,
): string {
  const oldLines = splitEndedLines(oldText);
  const newLines = splitEndedLines(newText);
  const lines: EndedLine[] = [];
  let oldAt = 0;
  changes.forEach((change, index) => {
    lines.push(...oldLines.slice(oldAt, change.oldStart));
    lines.push(
      ...(taken(index)
        ? newLines.slice(change.newStart, change.newEnd)
        : oldLines.slice(change.oldStart, change.oldEnd)),
    );
    oldAt = change.oldEnd;
  });
  lines.push(...oldLines.slice(oldAt));
  return joined(lines, [...newLines, ...oldLines]);
}

/** Lines as one text; a line that lost its separator by coming to stand before another takes the first `from` has. */
function joined(lines: readonly EndedLine[], from: readonly EndedLine[]): string {
  const between = from.find((line) => line.end !== '')?.end ?? '\n';
  return lines
    .map((entry, index) => entry.line + (index === lines.length - 1 ? '' : entry.end === '' ? between : entry.end))
    .join('');
}

/**
 * The new text with one change given up: the change's old lines back in
 * the place of its new ones, and every other line as the new text has it
 * — its other changes, and its own line separators. `changes` are the
 * pair's, read with nothing ignored.
 */
export function revertedText(oldText: string, newText: string, changes: readonly Change[], reverted: number): string {
  const change = changes[reverted];
  if (change === undefined) return newText;
  const oldLines = splitEndedLines(oldText);
  const newLines = splitEndedLines(newText);
  const lines = [
    ...newLines.slice(0, change.newStart),
    ...oldLines.slice(change.oldStart, change.oldEnd),
    ...newLines.slice(change.newEnd),
  ];
  return joined(lines, [...newLines, ...oldLines]);
}
