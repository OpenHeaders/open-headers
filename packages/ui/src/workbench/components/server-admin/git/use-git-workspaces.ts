/**
 * The Git page's model: every workspace the server holds with the folder
 * it is bound to, that folder's git status and its newest commits. The
 * whole list is read when the page opens — the bindings once, then two
 * reads a bound workspace — and a line is read again after a gesture on
 * it, or when its host says the repository moved. A read that an older
 * one outlives is dropped, so a line never steps back.
 */

import { hostBridge, type WorkspaceTreeGitStatusWire } from '@openheaders/core/bridge';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GitSeat } from '../../git/gestures/seat';
import { useServerDirectory } from '../use-server-directory';
import { adminGitTransport } from './admin-git-transport';
import type { GitFolder, GitRow } from './git-row';

/** How many commits a line keeps: the ones its open row lists first. */
export const RECENT_COMMITS = 5;

type Folders = ReadonlyMap<string, GitFolder>;

export interface GitWorkspacesModel {
  /** Null until the server's workspaces, their bindings and each repository are read. */
  rows: readonly GitRow[] | null;
  /** Where a gesture on one workspace is pressed. */
  seatOf: (workspaceId: string) => GitSeat;
}

async function readRepository(workspaceId: string): Promise<Pick<GitFolder, 'status' | 'commits'>> {
  const status = await adminGitTransport('oh.workspaceTree.gitStatus', { workspaceId }).catch(() => null);
  if (status === null || !status.git.available || !status.repo) return { status, commits: null };
  const log = await adminGitTransport('oh.workspaceTree.log', { workspaceId, limit: RECENT_COMMITS }).catch(() => null);
  return { status, commits: log?.ok ? log.entries : null };
}

export function useGitWorkspaces(): GitWorkspacesModel {
  const { serverWorkspaces } = useServerDirectory(true);
  const [folders, setFolders] = useState<Folders | null>(null);
  // The last read asked of each workspace, and of the whole list: an answer to an older one is dropped.
  const asked = useRef(new Map<string, number>());
  const askedAll = useRef(0);

  const refreshOne = useCallback(async (workspaceId: string): Promise<void> => {
    const turn = (asked.current.get(workspaceId) ?? 0) + 1;
    asked.current.set(workspaceId, turn);
    const read = await readRepository(workspaceId);
    if (asked.current.get(workspaceId) !== turn) return;
    setFolders((held) => {
      const folder = held?.get(workspaceId);
      return held === null || folder === undefined ? held : new Map(held).set(workspaceId, { ...folder, ...read });
    });
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    askedAll.current += 1;
    const turn = askedAll.current;
    const listed = await adminGitTransport('oh.workspaceTree.list').catch(() => ({ bindings: [] }));
    const read = await Promise.all(
      listed.bindings.map(async ({ workspaceId, rootDir, issues }): Promise<[string, GitFolder]> => {
        asked.current.set(workspaceId, (asked.current.get(workspaceId) ?? 0) + 1);
        return [workspaceId, { rootDir, issues, ...(await readRepository(workspaceId)) }];
      }),
    );
    if (askedAll.current === turn) setFolders(new Map(read));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // The host says when a repository moved, where it says so at all: the line takes the status it is handed, and
  // reads its commits again where the head moved.
  const held = useRef<Folders | null>(null);
  held.current = folders;
  useEffect(
    () =>
      hostBridge.subscribe(
        'workspaceTreeGitStatus',
        (payload: { workspaceId: string; status: WorkspaceTreeGitStatusWire }) => {
          const folder = held.current?.get(payload.workspaceId);
          // A folder bound or let go elsewhere changes the list itself.
          if ((folder !== undefined) !== payload.status.bound) {
            void refresh();
          } else if (folder === undefined) {
            return;
          } else if (folder.status?.headSha !== payload.status.headSha) {
            void refreshOne(payload.workspaceId);
          } else {
            setFolders((now) =>
              now === null ? now : new Map(now).set(payload.workspaceId, { ...folder, status: payload.status }),
            );
          }
        },
      ),
    [refresh, refreshOne],
  );

  const rows = useMemo(
    () =>
      serverWorkspaces === null || folders === null
        ? null
        : serverWorkspaces.map((workspace): GitRow => ({ workspace, folder: folders.get(workspace.id) ?? null })),
    [serverWorkspaces, folders],
  );

  const seatOf = useCallback(
    (workspaceId: string): GitSeat => ({
      call: adminGitTransport,
      workspaceId,
      refresh,
      refreshGitStatus: () => refreshOne(workspaceId),
    }),
    [refresh, refreshOne],
  );

  return { rows, seatOf };
}
