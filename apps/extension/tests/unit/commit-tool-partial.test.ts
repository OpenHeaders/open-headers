/**
 * A file the commit takes in part — the flip of one change of a tracked
 * file (unchecked with the last one left, checked whole with every one
 * taken), the tick of the whole file, the part read again as the file is
 * worked on, the three-state boxes over such a file, the text the commit
 * records for it, and the store the Commit window and a diff share.
 */

import type { WorkspaceTreeWorkingChangeWire } from '@openheaders/core/bridge';
import {
  __resetCommitInclusionForTests,
  getCommitInclusion,
  updateCommitInclusion,
} from '@openheaders/ui/workbench/components/panels/git/commit/commit-inclusion-store';
import {
  aggregateChecked,
  type CheckedState,
  checkAggregates,
  checkedOnly,
  checkedPaths,
  EMPTY_CHECKED_STATE,
  isRowChecked,
  rowPartial,
  setPathsChecked,
  setTrackedFileTaken,
  settleFileChanges,
  takenChangeKeys,
  toggleFileChange,
  trackedFileTaken,
} from '@openheaders/ui/workbench/components/panels/git/commit/commit-model';
import { keyedChanges, partialFileText } from '@openheaders/ui/workbench/components/panels/git/commit/partial-contents';
import { afterEach, describe, expect, it, vi } from 'vitest';

const FILE = 'requests/openheaders-io.yaml';
const OTHER = 'requests/john-doe.yaml';
const KEYS = ['first', 'second', 'third'];

function makeRow(overrides: Partial<WorkspaceTreeWorkingChangeWire> = {}): WorkspaceTreeWorkingChangeWire {
  return { path: FILE, status: 'M', unversioned: false, ignored: false, ...overrides };
}
const ROWS = [makeRow(), makeRow({ path: OTHER })];

const partOf = (state: CheckedState, path = FILE): string[] => [...(state.partial?.get(path)?.taken ?? [])].sort();

afterEach(__resetCommitInclusionForTests);

describe('the flip of one change of a tracked file', () => {
  it('takes every change of a checked file but the one flipped', () => {
    const state = toggleFileChange(EMPTY_CHECKED_STATE, FILE, KEYS, 'second');
    expect(trackedFileTaken(state, FILE)).toEqual({ taken: new Set(['first', 'third']), total: 3 });
    expect([...takenChangeKeys(state, FILE, KEYS)].sort()).toEqual(['first', 'third']);
    expect(isRowChecked(makeRow(), state)).toBe(true);
    expect(checkedPaths(ROWS, state)).toEqual([FILE, OTHER]);
  });

  it('takes the one flipped of a file that was not checked', () => {
    const unchecked = setTrackedFileTaken(EMPTY_CHECKED_STATE, FILE, false);
    expect(trackedFileTaken(unchecked, FILE)).toBe('none');
    const state = toggleFileChange(unchecked, FILE, KEYS, 'third');
    expect(partOf(state)).toEqual(['third']);
    expect(state.uncheckedTracked.has(FILE)).toBe(false);
  });

  it('leaves the file unchecked when its last taken change is flipped off', () => {
    const one = toggleFileChange(setTrackedFileTaken(EMPTY_CHECKED_STATE, FILE, false), FILE, KEYS, 'first');
    const none = toggleFileChange(one, FILE, KEYS, 'first');
    expect(trackedFileTaken(none, FILE)).toBe('none');
    expect(none.partial).toBeUndefined();
  });

  it('checks the file whole when its last change left out is flipped on', () => {
    const two = toggleFileChange(EMPTY_CHECKED_STATE, FILE, KEYS, 'second');
    const all = toggleFileChange(two, FILE, KEYS, 'second');
    expect(trackedFileTaken(all, FILE)).toBe('all');
    expect(all.partial).toBeUndefined();
  });

  it('touches no other file', () => {
    const state = toggleFileChange(setTrackedFileTaken(EMPTY_CHECKED_STATE, OTHER, false), FILE, KEYS, 'first');
    expect(trackedFileTaken(state, OTHER)).toBe('none');
    expect(partOf(state)).toEqual(['second', 'third']);
  });
});

describe('a file flipped as a whole', () => {
  const inPart = toggleFileChange(EMPTY_CHECKED_STATE, FILE, KEYS, 'first');

  it('is taken whole by the tick over its diff, and not at all by the tick taken off', () => {
    expect(trackedFileTaken(setTrackedFileTaken(inPart, FILE, true), FILE)).toBe('all');
    expect(trackedFileTaken(setTrackedFileTaken(inPart, FILE, false), FILE)).toBe('none');
  });

  it('is taken whole by its row’s box in the Commit window, and its part is forgotten', () => {
    const checked = setPathsChecked(ROWS, inPart, [FILE], true);
    expect(checked.partial).toBeUndefined();
    expect(trackedFileTaken(checked, FILE)).toBe('all');
    const unchecked = setPathsChecked(ROWS, inPart, [FILE], false);
    expect(unchecked.partial).toBeUndefined();
    expect(trackedFileTaken(unchecked, FILE)).toBe('none');
  });

  it('keeps the part of a file the flip does not name, and Commit File… forgets every part', () => {
    expect(partOf(setPathsChecked(ROWS, inPart, [OTHER], false))).toEqual(['second', 'third']);
    expect(checkedOnly(ROWS, [OTHER]).partial).toBeUndefined();
  });
});

describe('a part read again', () => {
  const inPart = toggleFileChange(EMPTY_CHECKED_STATE, FILE, KEYS, 'first');

  it('is the same state where the file’s changes are the ones it was read with', () => {
    expect(settleFileChanges(inPart, FILE, KEYS)).toBe(inPart);
    expect(settleFileChanges(EMPTY_CHECKED_STATE, FILE, KEYS)).toBe(EMPTY_CHECKED_STATE);
  });

  it('follows the count of the file’s changes', () => {
    const grown = settleFileChanges(inPart, FILE, [...KEYS, 'fourth']);
    expect(grown.partial?.get(FILE)?.total).toBe(4);
    expect(partOf(grown)).toEqual(['second', 'third']);
  });

  it('drops a change that is gone, and checks the file whole when only taken ones are left', () => {
    const fewer = settleFileChanges(inPart, FILE, ['first', 'second']);
    expect(partOf(fewer)).toEqual(['second']);
    expect(fewer.partial?.get(FILE)?.total).toBe(2);
    expect(trackedFileTaken(settleFileChanges(inPart, FILE, ['second', 'third']), FILE)).toBe('all');
  });

  it('unchecks the file when every change it took is gone', () => {
    const one = toggleFileChange(setTrackedFileTaken(EMPTY_CHECKED_STATE, FILE, false), FILE, KEYS, 'first');
    expect(trackedFileTaken(settleFileChanges(one, FILE, ['second', 'third']), FILE)).toBe('none');
  });
});

describe('the boxes over a file taken in part', () => {
  const inPart = toggleFileChange(EMPTY_CHECKED_STATE, FILE, KEYS, 'first');

  it('says the part of the row, and none for a row taken whole or not checked', () => {
    expect(rowPartial(makeRow(), inPart)?.taken.size).toBe(2);
    expect(rowPartial(makeRow({ path: OTHER }), inPart)).toBeUndefined();
    expect(rowPartial(makeRow(), EMPTY_CHECKED_STATE)).toBeUndefined();
  });

  it('reads some for a group that holds it, even with every file checked', () => {
    expect(aggregateChecked(ROWS, inPart, [FILE, OTHER])).toBe('some');
    expect(aggregateChecked(ROWS, inPart, [OTHER])).toBe('all');
    const byPath = new Map(ROWS.map((row) => [row.path, row]));
    const aggregateOf = checkAggregates(byPath, inPart, new Map([['group', [FILE, OTHER]]]));
    expect(aggregateOf('group')).toBe('some');
  });
});

describe('the text a commit records for a file taken in part', () => {
  const oldText = 'name: John Doe\nhost: openheaders.io\nport: 443\ntls: true\nretries: 2\n';
  const newText = 'name: John Doe\nhost: api.openheaders.io\nport: 443\ntls: true\nretries: 5\n';
  const { keys } = keyedChanges(oldText, newText);

  it('reads the pair’s changes with a key each', () => {
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
  });

  it('is the old text with the taken change applied', () => {
    expect(partialFileText(oldText, newText, { taken: new Set([keys[0]]), total: 2 })).toBe(
      'name: John Doe\nhost: api.openheaders.io\nport: 443\ntls: true\nretries: 2\n',
    );
    expect(partialFileText(oldText, newText, { taken: new Set([keys[1]]), total: 2 })).toBe(
      'name: John Doe\nhost: openheaders.io\nport: 443\ntls: true\nretries: 5\n',
    );
  });

  it('is no text of its own where the part is every change the file has now', () => {
    expect(partialFileText(oldText, newText, { taken: new Set(keys), total: 3 })).toBeNull();
  });

  it('is the old text where no change the part names is left', () => {
    expect(partialFileText(oldText, newText, { taken: new Set(['gone']), total: 2 })).toBe(oldText);
  });
});

describe('the store the Commit window and a diff share', () => {
  it('holds one set for each workspace and tells its readers of a change', () => {
    expect(getCommitInclusion('ws-john-doe')).toBe(EMPTY_CHECKED_STATE);
    updateCommitInclusion('ws-john-doe', (was) => toggleFileChange(was, FILE, KEYS, 'first'));
    expect(partOf(getCommitInclusion('ws-john-doe'))).toEqual(['second', 'third']);
    expect(getCommitInclusion('ws-other')).toBe(EMPTY_CHECKED_STATE);
  });

  it('keeps the state an update hands back unchanged', () => {
    const update = vi.fn((was: CheckedState) => was);
    updateCommitInclusion('ws-john-doe', update);
    expect(update).toHaveBeenCalledTimes(1);
    expect(getCommitInclusion('ws-john-doe')).toBe(EMPTY_CHECKED_STATE);
  });
});
