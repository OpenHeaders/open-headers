/**
 * git-diff-place — where a file's diff shows: an editor tab, or its
 * separate window. One setting says which (`diffViewer.separateWindow`);
 * the shell offers how a diff's tab is opened and closed, and shows the
 * window of a diff that left its tab. Module state, like the entity
 * opener beside it: the dock unmounts the git panes, and the place a
 * diff went to must survive that.
 */

import { get as getSetting, set as setSetting } from '../../../../settings/store';
import type { GitDiffSource } from '../../../../types';
import { readGitDiffPairAhead } from './use-git-diff-pair';

/** The shell's acts on a diff's tab. */
export interface GitDiffTabs {
  /** Whether a tab holds the pair already. */
  shows: (source: GitDiffSource) => boolean;
  open: (source: GitDiffSource) => void;
  close: (source: GitDiffSource) => void;
  /** The tab strip's label for the pair's tab. */
  name: (source: GitDiffSource, label: string) => void;
  /** One pair's tab becomes another's, where it stands in the strip. */
  step: (from: GitDiffSource, to: GitDiffSource) => void;
}

const registered = new Map<symbol, () => GitDiffTabs>();

/**
 * The shell offers its tabs as a getter (its closures change per
 * render; the registration does not); the returned function withdraws
 * them.
 */
export function registerGitDiffTabs(getTabs: () => GitDiffTabs): () => void {
  const key = Symbol('git-diff-tabs');
  registered.set(key, getTabs);
  return () => {
    registered.delete(key);
  };
}

function tabs(): GitDiffTabs | null {
  const getTabs = registered.values().next().value;
  return getTabs === undefined ? null : getTabs();
}

/** Whether a diff has a tab to go to: a shell that holds tabs is mounted. */
export function gitDiffHasTabs(): boolean {
  return registered.size > 0;
}

/**
 * Show the pair in its tab. False where it shows in the window instead
 * — the setting says so, or no shell holds tabs — and the caller opens
 * its window. A pair no tab holds yet is read first and its tab opened
 * when the read lands: what was on show stays until the diff can be
 * drawn whole, and no empty tab is seen in between.
 */
export function openGitDiffInTab(source: GitDiffSource): boolean {
  const held = tabs();
  if (held === null || getSetting('diffViewer.separateWindow')) return false;
  if (held.shows(source)) held.open(source);
  else void readGitDiffPairAhead(source).then(() => tabs()?.open(source));
  return true;
}

/**
 * A diff's tab says what its file is called, as the workbench names it:
 * only what is shown reads the workspace to name a file, so the tab
 * strip is told by the tab itself.
 */
export function nameGitDiffTab(source: GitDiffSource, label: string): void {
  tabs()?.name(source, label);
}

let windowed: GitDiffSource | null = null;
const listeners = new Set<() => void>();

function setWindowed(next: GitDiffSource | null): void {
  windowed = next;
  for (const listener of listeners) listener();
}

/** The pair shown in the shell's own window: a diff that left its tab. */
export function getWindowedGitDiff(): GitDiffSource | null {
  return windowed;
}

export function subscribeWindowedGitDiff(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function closeWindowedGitDiff(): void {
  if (windowed !== null) setWindowed(null);
}

/** A step to the file beside it, in a tab: the tab becomes that file's diff. */
export function stepGitDiffTab(from: GitDiffSource, to: GitDiffSource): void {
  tabs()?.step(from, to);
}

/** A step to the file beside it, in the shell's window: the window shows that file's diff. */
export function stepWindowedGitDiff(to: GitDiffSource): void {
  if (windowed !== null) setWindowed(to);
}

/** The gear's tick, pressed in a tab: diffs open in the window from now on, this one first. */
export function moveGitDiffToWindow(source: GitDiffSource): void {
  setSetting('diffViewer.separateWindow', true);
  tabs()?.close(source);
  setWindowed(source);
}

/** The gear's tick, pressed in a window: diffs open in a tab from now on, this one first. */
export function moveGitDiffToTab(source: GitDiffSource): void {
  setSetting('diffViewer.separateWindow', false);
  tabs()?.open(source);
}
