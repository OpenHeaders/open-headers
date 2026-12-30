/**
 * The mapping from a git call to its act (the Permissions plan, section
 * 5). Git on a server is four names of the workspace's own; each call
 * of the workspace-tree surface asks one of them, or is declared to
 * carry none. Total by type: a call added to the protocol without a row
 * here does not compile.
 */

import type { WorkspaceRpc } from '../../protocol/channels/workspace';
import type { WorkspaceAct } from './names';

export type GitAct = Extract<WorkspaceAct, `git:${string}`>;
export type GitCall = Extract<keyof WorkspaceRpc, `oh.workspaceTree.${string}`>;

/** A signal from the host's own shell, or a picker of the machine's own: nothing a role holds or lacks. */
const NONE = null;

const ACT_BY_GIT_CALL: Readonly<Record<GitCall, GitAct | null>> = {
  // Names no workspace: it answers every binding of the host, so a gate judges each row.
  'oh.workspaceTree.list': 'git:read',
  'oh.workspaceTree.gitStatus': 'git:read',
  'oh.workspaceTree.log': 'git:read',
  'oh.workspaceTree.logRows': 'git:read',
  'oh.workspaceTree.locateLogRow': 'git:read',
  'oh.workspaceTree.listRefs': 'git:read',
  'oh.workspaceTree.compareRefs': 'git:read',
  'oh.workspaceTree.fileDiff': 'git:read',
  'oh.workspaceTree.fileLog': 'git:read',
  'oh.workspaceTree.commitPatch': 'git:read',
  'oh.workspaceTree.commitParentChanges': 'git:read',
  'oh.workspaceTree.commitSignatures': 'git:read',
  'oh.workspaceTree.treeFiles': 'git:read',
  'oh.workspaceTree.changes': 'git:read',
  'oh.workspaceTree.workingFileDiff': 'git:read',
  'oh.workspaceTree.listRemotes': 'git:read',
  'oh.workspaceTree.entityAtPath': 'git:read',
  'oh.workspaceTree.entitiesAtCommit': 'git:read',
  // A read-only feed of the commands the engine ran; the surface takes none.
  'oh.workspaceTree.gitConsole': 'git:read',

  'oh.workspaceTree.commit': 'git:commit',
  'oh.workspaceTree.userCommit': 'git:commit',
  'oh.workspaceTree.addToVcs': 'git:commit',
  'oh.workspaceTree.ignorePath': 'git:commit',
  'oh.workspaceTree.unignorePath': 'git:commit',
  'oh.workspaceTree.rollbackPaths': 'git:commit',
  'oh.workspaceTree.replaceFileText': 'git:commit',
  'oh.workspaceTree.deletePaths': 'git:commit',
  'oh.workspaceTree.createTag': 'git:commit',
  'oh.workspaceTree.deleteTag': 'git:commit',

  'oh.workspaceTree.fetch': 'git:sync',
  'oh.workspaceTree.pull': 'git:sync',
  'oh.workspaceTree.push': 'git:sync',
  'oh.workspaceTree.pushNewBranch': 'git:sync',
  'oh.workspaceTree.pushTag': 'git:sync',
  'oh.workspaceTree.resolveForcePush': 'git:sync',
  'oh.workspaceTree.switchBranch': 'git:sync',
  'oh.workspaceTree.createBranch': 'git:sync',
  'oh.workspaceTree.deleteBranch': 'git:sync',
  'oh.workspaceTree.updateBranch': 'git:sync',
  'oh.workspaceTree.mergeBranch': 'git:sync',
  'oh.workspaceTree.applyCommit': 'git:sync',
  'oh.workspaceTree.abortOperation': 'git:sync',

  'oh.workspaceTree.bind': 'git:configure',
  'oh.workspaceTree.unbind': 'git:configure',
  // Name a folder of the host and no workspace. An adopt also makes a workspace, which is `workspace:create`'s.
  'oh.workspaceTree.adopt': 'git:configure',
  'oh.workspaceTree.probe': 'git:configure',
  'oh.workspaceTree.setCommitCadence': 'git:configure',
  'oh.workspaceTree.setBypassHooks': 'git:configure',
  'oh.workspaceTree.setAutoPushOnCommit': 'git:configure',
  'oh.workspaceTree.checkRemoteUrl': 'git:configure',
  'oh.workspaceTree.addRemote': 'git:configure',
  'oh.workspaceTree.updateRemote': 'git:configure',
  'oh.workspaceTree.removeRemote': 'git:configure',

  'oh.workspaceTree.appBlur': NONE,
  'oh.workspaceTree.appFocus': NONE,
  'oh.workspaceTree.pickFolder': NONE,
};

const ROW_BY_NAME: ReadonlyMap<string, GitAct | null> = new Map(Object.entries(ACT_BY_GIT_CALL));

/** A name off the wire is a git call only if this build holds a row for it. */
export function isGitCall(name: string): name is GitCall {
  return ROW_BY_NAME.has(name);
}

/** The act a git call asks; `null` for a call declared to carry none. */
export function actOfGitCall(call: GitCall): GitAct | null {
  return ACT_BY_GIT_CALL[call];
}

/** Every git call the table holds a row for. */
export function gitCallsWithARow(): readonly string[] {
  return [...ROW_BY_NAME.keys()];
}
