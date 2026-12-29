/**
 * The changes between an old and a new text, as line ranges with a kind.
 *
 * Lines are 0-based and ranges half-open; a side that has nothing for a
 * change carries an empty range at the place its lines would go. An
 * empty text has no line. The line diff is the merge window's patience
 * diff, run on the lines as the ignore policy reads them.
 */

import { diffLinesPatience } from '@openheaders/ui/shared/merge-editor/diff/patience-diff';

export type ChangeKind = 'added' | 'deleted' | 'modified';

export type IgnorePolicy = 'none' | 'trim' | 'whitespace' | 'whitespace-and-empty-lines';

export interface Change {
  kind: ChangeKind;
  oldStart: number;
  oldEnd: number;
  newStart: number;
  newEnd: number;
}

export function splitLines(text: string): string[] {
  return text === '' ? [] : text.split(/\r\n|\r|\n/);
}

const READ: Record<IgnorePolicy, (line: string) => string> = {
  none: (line) => line,
  trim: (line) => line.trim(),
  whitespace: (line) => line.replace(/\s+/g, ''),
  'whitespace-and-empty-lines': (line) => line.replace(/\s+/g, ''),
};

const KIND = { addition: 'added', removal: 'deleted', modification: 'modified' } as const;

function diff(oldLines: readonly string[], newLines: readonly string[]): Change[] {
  if (oldLines.length === 0 && newLines.length === 0) return [];
  if (oldLines.length === 0) {
    return [{ kind: 'added', oldStart: 0, oldEnd: 0, newStart: 0, newEnd: newLines.length }];
  }
  if (newLines.length === 0) {
    return [{ kind: 'deleted', oldStart: 0, oldEnd: oldLines.length, newStart: 0, newEnd: 0 }];
  }
  return diffLinesPatience(oldLines.join('\n'), newLines.join('\n')).map((hunk) => ({
    kind: KIND[hunk.classification],
    oldStart: hunk.theirsRange.startLine - 1,
    oldEnd: hunk.theirsRange.endLine - 1,
    newStart: hunk.mineRange.startLine - 1,
    newEnd: hunk.mineRange.endLine - 1,
  }));
}

/** The lines a policy keeps, with each one's place in the text it came from. */
function kept(lines: readonly string[]): { lines: string[]; at: number[] } {
  const out: string[] = [];
  const at: number[] = [];
  lines.forEach((line, index) => {
    if (line === '') return;
    out.push(line);
    at.push(index);
  });
  return { lines: out, at };
}

function unmap(at: readonly number[], total: number, start: number, end: number): [number, number] {
  const from = start < at.length ? at[start] : total;
  return [from, end > start ? at[end - 1] + 1 : from];
}

export function computeChanges(
  oldLines: readonly string[],
  newLines: readonly string[],
  ignore: IgnorePolicy,
): Change[] {
  const read = READ[ignore];
  const oldRead = oldLines.map(read);
  const newRead = newLines.map(read);
  if (ignore !== 'whitespace-and-empty-lines') return diff(oldRead, newRead);

  const oldKept = kept(oldRead);
  const newKept = kept(newRead);
  return diff(oldKept.lines, newKept.lines).map((change) => {
    const [oldStart, oldEnd] = unmap(oldKept.at, oldLines.length, change.oldStart, change.oldEnd);
    const [newStart, newEnd] = unmap(newKept.at, newLines.length, change.newStart, change.newEnd);
    return { kind: change.kind, oldStart, oldEnd, newStart, newEnd };
  });
}

export type Sameness = 'identical' | 'line-separators' | 'ignored' | 'different';

/** Why a pair shows no change: what the notice above the panes says. */
export function sameness(oldText: string, newText: string, changes: readonly Change[]): Sameness {
  if (changes.length > 0) return 'different';
  if (oldText === newText) return 'identical';
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const sameLines = oldLines.length === newLines.length && oldLines.every((line, index) => line === newLines[index]);
  return sameLines ? 'line-separators' : 'ignored';
}
