/**
 * Commit tool window — pure model over the `changes` verb's rows: the
 * three display groups (Changes / Unversioned Files / Ignored Files),
 * the checked-set algebra (tracked rows default checked, unversioned
 * default unchecked — the reference convention; a tracked file may be
 * taken in part, by the changes its diff ticks), and the counter's
 * parts for the rows a commit would take. No React, no bridge.
 */

import type {
  WorkspaceTreeEntityRefWire,
  WorkspaceTreeLogEntryWire,
  WorkspaceTreeWorkingChangeWire,
} from '@openheaders/core/bridge';

export interface ChangeGroups {
  /** Tracked changes vs HEAD — checked by default. */
  changes: WorkspaceTreeWorkingChangeWire[];
  /** Porcelain `??` — unchecked by default. */
  unversioned: WorkspaceTreeWorkingChangeWire[];
  /** Porcelain `!!` — read-only rows (never checkable; `git add` respects `.gitignore`). */
  ignored: WorkspaceTreeWorkingChangeWire[];
}

export function splitChangeGroups(rows: readonly WorkspaceTreeWorkingChangeWire[]): ChangeGroups {
  const groups: ChangeGroups = { changes: [], unversioned: [], ignored: [] };
  for (const row of rows) {
    if (row.ignored) groups.ignored.push(row);
    else if (row.unversioned) groups.unversioned.push(row);
    else groups.changes.push(row);
  }
  return groups;
}

/**
 * The checked set is stored as EXCEPTIONS so rows appearing between
 * refetches keep the reference defaults: a tracked row is checked unless the
 * user unchecked it; an unversioned row is unchecked unless the user
 * checked it. Vanished paths in the exception sets are harmless — the
 * resolver only ever consults rows that exist.
 */
export interface CheckedState {
  uncheckedTracked: ReadonlySet<string>;
  checkedUnversioned: ReadonlySet<string>;
  /** The checked tracked files taken in part, by path; absent where every checked file is taken whole. */
  partial?: ReadonlyMap<string, PartialFile>;
}

/**
 * A file the commit takes in part: the keys of the changes taken
 * (`changeKey`), and how many changes the file had when its diff last
 * read them. Never none of them and never all — a file is then
 * unchecked, or checked whole.
 */
export interface PartialFile {
  taken: ReadonlySet<string>;
  total: number;
}

export const EMPTY_CHECKED_STATE: CheckedState = {
  uncheckedTracked: new Set<string>(),
  checkedUnversioned: new Set<string>(),
};

export function isRowChecked(row: WorkspaceTreeWorkingChangeWire, state: CheckedState): boolean {
  if (row.ignored) return false;
  if (row.unversioned) return state.checkedUnversioned.has(row.path);
  return !state.uncheckedTracked.has(row.path);
}

/**
 * Every checked path across both checkable groups — the commit verb's
 * `paths`. A staged rename rides as BOTH its paths: the new one adds,
 * the origin deletes — the commit's pathspec stages deletions, so the
 * old path must be named or it survives in HEAD.
 */
export function checkedPaths(rows: readonly WorkspaceTreeWorkingChangeWire[], state: CheckedState): string[] {
  return rows
    .filter((row) => isRowChecked(row, state))
    .flatMap((row) => (row.renamedFrom !== undefined ? [row.path, row.renamedFrom] : [row.path]));
}

/** Flip a set of paths (a file row, a directory's descendants, or a whole group) to `checked`. */
export function setPathsChecked(
  rows: readonly WorkspaceTreeWorkingChangeWire[],
  state: CheckedState,
  paths: readonly string[],
  checked: boolean,
): CheckedState {
  const target = new Set(paths);
  const uncheckedTracked = new Set(state.uncheckedTracked);
  const checkedUnversioned = new Set(state.checkedUnversioned);
  // A file flipped as a whole is taken whole, or not at all.
  const partial = new Map(state.partial);
  for (const row of rows) {
    if (!target.has(row.path) || row.ignored) continue;
    partial.delete(row.path);
    if (row.unversioned) {
      if (checked) checkedUnversioned.add(row.path);
      else checkedUnversioned.delete(row.path);
    } else {
      if (checked) uncheckedTracked.delete(row.path);
      else uncheckedTracked.add(row.path);
    }
  }
  return { uncheckedTracked, checkedUnversioned, ...(partial.size > 0 ? { partial } : {}) };
}

/** The part a checked row is taken in; undefined where it is taken whole, or not checked. */
export function rowPartial(row: WorkspaceTreeWorkingChangeWire, state: CheckedState): PartialFile | undefined {
  return isRowChecked(row, state) ? state.partial?.get(row.path) : undefined;
}

/** What the commit takes of one tracked file's changes: none, all, or those named. */
export type FileTaken = 'none' | 'all' | PartialFile;

export function trackedFileTaken(state: CheckedState, filePath: string): FileTaken {
  if (state.uncheckedTracked.has(filePath)) return 'none';
  return state.partial?.get(filePath) ?? 'all';
}

/** One tracked file set to: not taken, taken whole, or taken in the part given. */
function withTrackedFile(state: CheckedState, filePath: string, taken: FileTaken): CheckedState {
  const uncheckedTracked = new Set(state.uncheckedTracked);
  const partial = new Map(state.partial);
  partial.delete(filePath);
  if (taken === 'none') uncheckedTracked.add(filePath);
  else {
    uncheckedTracked.delete(filePath);
    if (taken !== 'all') partial.set(filePath, taken);
  }
  return {
    uncheckedTracked,
    checkedUnversioned: state.checkedUnversioned,
    ...(partial.size > 0 ? { partial } : {}),
  };
}

/** What `taken` of a file's `keys` come to: none, all, or that part. */
function partOf(keys: readonly string[], taken: ReadonlySet<string>): FileTaken {
  if (taken.size === 0) return 'none';
  return taken.size === keys.length ? 'all' : { taken, total: keys.length };
}

/** The keys among `keys` — a tracked file's changes as its diff reads them now — that the commit takes. */
export function takenChangeKeys(state: CheckedState, filePath: string, keys: readonly string[]): ReadonlySet<string> {
  const taken = trackedFileTaken(state, filePath);
  if (taken === 'none') return new Set();
  return new Set(taken === 'all' ? keys : keys.filter((key) => taken.taken.has(key)));
}

/** Flip one change of a tracked file: with the last one left the file is unchecked, with every one taken it is checked whole. */
export function toggleFileChange(
  state: CheckedState,
  filePath: string,
  keys: readonly string[],
  key: string,
): CheckedState {
  const taken = new Set(takenChangeKeys(state, filePath, keys));
  if (taken.has(key)) taken.delete(key);
  else taken.add(key);
  return withTrackedFile(state, filePath, partOf(keys, taken));
}

/** Take a tracked file whole, or not at all — the tick over its diff. */
export function setTrackedFileTaken(state: CheckedState, filePath: string, taken: boolean): CheckedState {
  return withTrackedFile(state, filePath, taken ? 'all' : 'none');
}

/**
 * A file taken in part, read again: the changes that are gone leave the
 * part and its count follows the file. The state itself where nothing
 * moved — a diff settles on every read.
 */
export function settleFileChanges(state: CheckedState, filePath: string, keys: readonly string[]): CheckedState {
  const held = state.partial?.get(filePath);
  if (held === undefined || state.uncheckedTracked.has(filePath)) return state;
  const taken = takenChangeKeys(state, filePath, keys);
  if (taken.size === held.taken.size && keys.length === held.total) return state;
  return withTrackedFile(state, filePath, partOf(keys, taken));
}

/**
 * The Commit File… / Commit Directory… / Commit… gesture: a checked
 * state where ONLY the given paths are checked — every other tracked
 * row lands in the unchecked exceptions, the targets join the checked
 * set for their own group.
 */
export function checkedOnly(rows: readonly WorkspaceTreeWorkingChangeWire[], paths: readonly string[]): CheckedState {
  const targets = new Set(paths);
  const uncheckedTracked = new Set<string>();
  const checkedUnversioned = new Set<string>();
  for (const row of rows) {
    if (row.ignored) continue;
    if (targets.has(row.path)) {
      if (row.unversioned) checkedUnversioned.add(row.path);
    } else if (!row.unversioned) {
      uncheckedTracked.add(row.path);
    }
  }
  return { uncheckedTracked, checkedUnversioned };
}

export type ChangeGroupKey = keyof ChangeGroups;

/**
 * What a right-click in the changes tree lands on: a file row, a
 * directory node (its subtree's paths), a group header / the
 * content-root node (the whole group's paths), a multi-row selection
 * (the union of its file rows — Commit Files…), or — the files listed
 * by what they belong to — a named row that holds several (an entity
 * and its parts, a collection, a folder: the files under it). The
 * menu's verbs apply to the target's paths; a directory names its own
 * path for the ignore verbs. `entity` is the one a named row is, or is
 * a part of — what Jump to Source opens.
 */
export type CommitMenuTarget =
  | { kind: 'file'; row: WorkspaceTreeWorkingChangeWire; entity?: WorkspaceTreeEntityRefWire }
  | { kind: 'dir'; group: ChangeGroupKey; path: string; paths: readonly string[] }
  | { kind: 'group'; group: ChangeGroupKey; paths: readonly string[] }
  | { kind: 'files'; rows: readonly WorkspaceTreeWorkingChangeWire[] }
  | {
      kind: 'named';
      group: ChangeGroupKey;
      rows: readonly WorkspaceTreeWorkingChangeWire[];
      entity?: WorkspaceTreeEntityRefWire;
    };

/**
 * Rollback…'s paths: the target's rows that are changes git tracks —
 * changed, deleted, renamed or added. An unversioned or an ignored row
 * has nothing to roll back and is left out; a target with no tracked
 * change holds the verb.
 */
export function rollbackPaths(rows: readonly WorkspaceTreeWorkingChangeWire[]): string[] {
  return rows.filter((row) => !row.unversioned && !row.ignored).map((row) => row.path);
}

export type CheckAggregate = 'none' | 'some' | 'all';

/** Tri-state for a directory node / group header checkbox. */
export function aggregateChecked(
  rows: readonly WorkspaceTreeWorkingChangeWire[],
  state: CheckedState,
  paths: readonly string[],
): CheckAggregate {
  const target = new Set(paths);
  let checked = 0;
  let total = 0;
  let inPart = false;
  for (const row of rows) {
    if (!target.has(row.path) || row.ignored) continue;
    total += 1;
    if (isRowChecked(row, state)) checked += 1;
    if (rowPartial(row, state) !== undefined) inPart = true;
  }
  if (total === 0 || checked === 0) return 'none';
  return checked === total && !inPart ? 'all' : 'some';
}

/**
 * The tri-state of each row that holds others, by the row's key — read
 * from the files under it, once: a tree asks for the rows it draws, on
 * every draw, and a set of files is counted the first time only. Made
 * anew when the rows, the checked set or the keys change.
 */
export function checkAggregates(
  rowsByPath: ReadonlyMap<string, WorkspaceTreeWorkingChangeWire>,
  state: CheckedState,
  pathsByKey: ReadonlyMap<string, readonly string[]>,
): (key: string) => CheckAggregate {
  const known = new Map<string, CheckAggregate>();
  return (key) => {
    const held = known.get(key);
    if (held !== undefined) return held;
    let checked = 0;
    let total = 0;
    let inPart = false;
    for (const path of pathsByKey.get(key) ?? []) {
      const row = rowsByPath.get(path);
      if (row === undefined || row.ignored) continue;
      total += 1;
      if (isRowChecked(row, state)) checked += 1;
      if (rowPartial(row, state) !== undefined) inPart = true;
    }
    const whole = checked === total && !inPart;
    const aggregate: CheckAggregate = total === 0 || checked === 0 ? 'none' : whole ? 'all' : 'some';
    known.set(key, aggregate);
    return aggregate;
  };
}

/**
 * A set of rows by kind. Tracked letters fold as the reference does: A
 * added, D deleted, everything else (M/T/R/C) modified; unversioned
 * rows count apart.
 */
export interface ChangeCounter {
  modified: number;
  added: number;
  deleted: number;
  unversioned: number;
}

export function countChanges(rows: readonly WorkspaceTreeWorkingChangeWire[]): ChangeCounter {
  const counter: ChangeCounter = { modified: 0, added: 0, deleted: 0, unversioned: 0 };
  for (const row of rows) {
    if (row.ignored) continue;
    if (row.unversioned) counter.unversioned += 1;
    else if (row.status === 'A') counter.added += 1;
    else if (row.status === 'D') counter.deleted += 1;
    else counter.modified += 1;
  }
  return counter;
}

export type ChangeCounterKind = 'added' | 'modified' | 'deleted';

/** One part of the Amend row's counter: its number as it reads in words (`2 modified`) and as a mark (`*2`). */
export interface ChangeCounterPart {
  kind: ChangeCounterKind;
  /** The part's number — `1+2` where the commit adds one file git tracks and two it does not yet. */
  count: string;
  /** The narrow form: the kind's mark ahead of the number. */
  mark: string;
}

const COUNTER_MARKS: Readonly<Record<ChangeCounterKind, string>> = { added: '+', modified: '*', deleted: '-' };

/**
 * The counter's parts for the rows a commit would take (the
 * reference's reading), in its order — added, modified, deleted — a
 * kind with nothing left out. An unversioned file the commit takes is
 * one it adds: it joins the added part after a plus (`1+2`), and alone
 * it is that part's number.
 */
export function changeCounterParts(counter: ChangeCounter): ChangeCounterPart[] {
  const added =
    counter.added > 0 && counter.unversioned > 0
      ? `${counter.added}+${counter.unversioned}`
      : String(counter.added + counter.unversioned);
  const counted: ReadonlyArray<readonly [ChangeCounterKind, number, string]> = [
    ['added', counter.added + counter.unversioned, added],
    ['modified', counter.modified, String(counter.modified)],
    ['deleted', counter.deleted, String(counter.deleted)],
  ];
  return counted.flatMap(([kind, total, count]) =>
    total > 0 ? [{ kind, count, mark: `${COUNTER_MARKS[kind]}${count}` }] : [],
  );
}

/**
 * The author of the commit an Amend rewrites. `--amend` keeps the
 * original author, so the form's "By" row names whose commit is being
 * rewritten — read-only; git config stays the identity authority.
 */
export interface CommitAuthor {
  name: string;
  email: string;
}

/** The amended commit's author off its log entry; null when the entry carries no name. */
export function commitAuthorOf(
  entry: Pick<WorkspaceTreeLogEntryWire, 'authorName' | 'authorEmail'>,
): CommitAuthor | null {
  const name = entry.authorName.trim();
  if (name.length === 0) return null;
  return { name, email: entry.authorEmail.trim() };
}

/** The row's hover identity — `Name <email>`, the name alone without an email. */
export function formatCommitAuthor(author: CommitAuthor): string {
  return author.email.length === 0 ? author.name : `${author.name} <${author.email}>`;
}
