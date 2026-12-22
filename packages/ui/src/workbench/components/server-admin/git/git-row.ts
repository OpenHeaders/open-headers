/**
 * A line of the Administration Git list: a workspace the server holds,
 * the folder it is bound to where it is bound, and what the host said
 * of that folder's repository — its status and its newest commits.
 */

import type {
  WorkspaceTreeGitStatusWire,
  WorkspaceTreeIssueWire,
  WorkspaceTreeLogEntryWire,
} from '@openheaders/core/bridge';
import type { ServerWorkspace } from '../use-server-directory';

export interface GitFolder {
  rootDir: string;
  /** The files the last sweep did not take in. */
  issues: readonly WorkspaceTreeIssueWire[];
  /** Null where the host did not answer. */
  status: WorkspaceTreeGitStatusWire | null;
  /** The newest commits, newest first; null where there is no repository to read them from. */
  commits: readonly WorkspaceTreeLogEntryWire[] | null;
}

export interface GitRow {
  workspace: ServerWorkspace;
  /** Null for a workspace bound to no folder. */
  folder: GitFolder | null;
}

export const rowIdOf = (row: GitRow): string => row.workspace.id;

/** The status of a folder whose repository can be worked on: git was found, and a repository is there. */
export function repoOf(row: GitRow): WorkspaceTreeGitStatusWire | null {
  const status = row.folder?.status ?? null;
  return status?.git.available && status.repo ? status : null;
}

/** How a branch stands against the remote branch it tracks. */
export type RemoteState = 'none' | 'sync' | 'ahead' | 'behind' | 'diverged';

export function remoteStateOf(status: WorkspaceTreeGitStatusWire): RemoteState {
  if (status.upstream === null) return 'none';
  const ahead = (status.ahead ?? 0) > 0;
  const behind = (status.behind ?? 0) > 0;
  if (ahead && behind) return 'diverged';
  return ahead ? 'ahead' : behind ? 'behind' : 'sync';
}

/**
 * When the row's newest commit was made. Undefined where there is no
 * repository to ask; null where it holds no commit yet.
 */
export function lastCommitAt(row: GitRow): number | null | undefined {
  const commits = repoOf(row) === null ? null : (row.folder?.commits ?? null);
  if (commits === null) return undefined;
  return commits.length === 0 ? null : Date.parse(commits[0].authoredAt);
}
