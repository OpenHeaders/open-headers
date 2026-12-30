import { describe, expect, it } from 'vitest';
import { actOfGitCall, gitCallsWithARow, isGitCall } from '../../../src/identity';
import { WORKSPACE_ACTS_BY_ROLE } from '../../../src/identity/acts/table';

/** The calls of the workspace-tree surface as the wire spells them, by the act each asks. */
const CALLS_BY_ACT: ReadonlyArray<readonly [act: string, calls: string]> = [
  [
    'git:read',
    'list gitStatus log logRows locateLogRow listRefs compareRefs fileDiff fileLog commitPatch commitParentChanges ' +
      'commitSignatures treeFiles changes workingFileDiff listRemotes entityAtPath entitiesAtCommit gitConsole',
  ],
  [
    'git:commit',
    'commit userCommit addToVcs ignorePath unignorePath rollbackPaths replaceFileText deletePaths createTag deleteTag',
  ],
  [
    'git:sync',
    'fetch pull push pushNewBranch pushTag resolveForcePush switchBranch createBranch deleteBranch updateBranch ' +
      'mergeBranch applyCommit abortOperation',
  ],
  [
    'git:configure',
    'bind unbind adopt probe setCommitCadence setBypassHooks setAutoPushOnCommit checkRemoteUrl addRemote ' +
      'updateRemote removeRemote',
  ],
];

const CARRY_NO_ACT = 'appBlur appFocus pickFolder';

const named = (calls: string) => calls.split(' ').map((call) => `oh.workspaceTree.${call}`);

function actOf(name: string): string | null {
  if (!isGitCall(name)) throw new Error(`${name} has no row`);
  return actOfGitCall(name);
}

describe('the act a git call asks', () => {
  it.each(CALLS_BY_ACT)('%s is asked by each of its calls', (act, calls) => {
    for (const name of named(calls)) expect(actOf(name), name).toBe(act);
  });

  it("is none for the shell's two focus signals and the machine's own folder picker", () => {
    for (const name of named(CARRY_NO_ACT)) expect(actOf(name), name).toBeNull();
  });

  it('is told here for every row: 19 reads, 10 commits, 13 syncs, 11 configures, 3 that carry none', () => {
    expect(CALLS_BY_ACT.map(([, calls]) => named(calls).length)).toEqual([19, 10, 13, 11]);
    const told = [...CALLS_BY_ACT.flatMap(([, calls]) => named(calls)), ...named(CARRY_NO_ACT)];
    expect(new Set(told).size).toBe(told.length);
    expect([...gitCallsWithARow()].sort()).toEqual(told.sort());
  });

  it('knows no other name', () => {
    expect(isGitCall('oh.workspaceTree.rebase')).toBe(false);
    expect(isGitCall('oh.sync.apply')).toBe(false);
    expect(isGitCall('gitStatus')).toBe(false);
  });
});

describe("who holds git's four acts on day one", () => {
  const viewer: ReadonlySet<string> = WORKSPACE_ACTS_BY_ROLE.viewer;
  const editor: ReadonlySet<string> = WORKSPACE_ACTS_BY_ROLE.editor;
  const owner: ReadonlySet<string> = WORKSPACE_ACTS_BY_ROLE.owner;

  it('a viewer reads, an editor also commits and syncs, the owner alone configures', () => {
    expect(viewer.has('git:read')).toBe(true);
    for (const act of ['git:commit', 'git:sync']) {
      expect(viewer.has(act)).toBe(false);
      expect(editor.has(act)).toBe(true);
    }
    expect(editor.has('git:configure')).toBe(false);
    expect(owner.has('git:configure')).toBe(true);
  });
});
