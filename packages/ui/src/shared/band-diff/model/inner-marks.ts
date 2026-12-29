/**
 * What is marked inside one modified change.
 *
 * Its lines are first paired: two lines are partners when half their
 * words or more are shared. A line with a partner carries marks for the
 * runs that differ — changed where both sides have something, added or
 * deleted where one side has nothing. A line with no partner is wholly
 * added or deleted. A change in which no line finds a partner has
 * nothing to tell apart and is drawn as plain modified lines.
 */

import { lcsPairs } from './lcs';

export type MarkKind = 'modified' | 'added' | 'deleted';

export type Highlight = 'lines' | 'words' | 'characters';

/** Columns are 0-based UTF-16 offsets, half-open. */
export interface InlineMark {
  start: number;
  end: number;
  kind: MarkKind;
}

export interface LineMarks {
  /** The whole line is one kind of change: drawn in the full colour, no inline mark. */
  whole: MarkKind | null;
  marks: readonly InlineMark[];
}

export interface ChangeMarks {
  old: readonly LineMarks[];
  new: readonly LineMarks[];
}

const TOKEN = /[ \t]+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]|\s/gu;
const WORD = /[\p{L}\p{N}_]+/gu;

/** Past these sizes the pairing costs more than its marks are worth: the change is drawn plain. */
const MAX_LINE_CELLS = 40_000;
const MAX_TOKEN_CELLS = 250_000;

const sameToken = (x: string, y: string): boolean => x === y;

function partners(oldLine: string, newLine: string): boolean {
  const oldWords = oldLine.match(WORD) ?? [];
  const newWords = newLine.match(WORD) ?? [];
  if (oldWords.length === 0 || newWords.length === 0) {
    return oldLine.replace(/\s+/g, '') === newLine.replace(/\s+/g, '');
  }
  return (2 * lcsPairs(oldWords, newWords, sameToken).length) / (oldWords.length + newWords.length) >= 0.5;
}

function tokens(line: string, characters: boolean): string[] {
  return characters ? Array.from(line) : (line.match(TOKEN) ?? []);
}

function marksOf(line: string, parts: readonly string[], kinds: ReadonlyArray<MarkKind | null>): LineMarks {
  const marks: InlineMark[] = [];
  let column = 0;
  parts.forEach((part, index) => {
    const kind = kinds[index];
    const last = marks[marks.length - 1];
    if (kind !== null) {
      if (last !== undefined && last.end === column && last.kind === kind) last.end = column + part.length;
      else marks.push({ start: column, end: column + part.length, kind });
    }
    column += part.length;
  });
  if (marks.length === 1 && marks[0].start === 0 && marks[0].end === line.length && line.length > 0) {
    return { whole: marks[0].kind, marks: [] };
  }
  return { whole: null, marks };
}

function markPair(oldLine: string, newLine: string, characters: boolean): [LineMarks, LineMarks] {
  const oldParts = tokens(oldLine, characters);
  const newParts = tokens(newLine, characters);
  if (oldParts.length * newParts.length > MAX_TOKEN_CELLS) {
    return [
      { whole: 'modified', marks: [] },
      { whole: 'modified', marks: [] },
    ];
  }
  const oldKinds = new Array<MarkKind | null>(oldParts.length).fill(null);
  const newKinds = new Array<MarkKind | null>(newParts.length).fill(null);
  let i = 0;
  let j = 0;
  const ends: Array<[number, number]> = [
    ...lcsPairs(oldParts, newParts, sameToken),
    [oldParts.length, newParts.length],
  ];
  for (const [nextOld, nextNew] of ends) {
    for (let at = i; at < nextOld; at++) oldKinds[at] = nextNew === j ? 'deleted' : 'modified';
    for (let at = j; at < nextNew; at++) newKinds[at] = nextOld === i ? 'added' : 'modified';
    i = nextOld + 1;
    j = nextNew + 1;
  }
  return [marksOf(oldLine, oldParts, oldKinds), marksOf(newLine, newParts, newKinds)];
}

export function markChange(
  oldLines: readonly string[],
  newLines: readonly string[],
  highlight: Highlight,
): ChangeMarks | null {
  if (highlight === 'lines' || oldLines.length * newLines.length > MAX_LINE_CELLS) return null;
  const known = new Map<number, boolean>();
  const pairs = lcsPairs(oldLines, newLines, (oldLine, newLine, i, j) => {
    const key = i * newLines.length + j;
    let answer = known.get(key);
    if (answer === undefined) {
      answer = partners(oldLine, newLine);
      known.set(key, answer);
    }
    return answer;
  });
  if (pairs.length === 0) return null;

  const old: LineMarks[] = oldLines.map(() => ({ whole: 'deleted', marks: [] }));
  const next: LineMarks[] = newLines.map(() => ({ whole: 'added', marks: [] }));
  for (const [i, j] of pairs) {
    const [oldMarks, newMarks] = markPair(oldLines[i], newLines[j], highlight === 'characters');
    old[i] = oldMarks;
    next[j] = newMarks;
  }
  return { old, new: next };
}
