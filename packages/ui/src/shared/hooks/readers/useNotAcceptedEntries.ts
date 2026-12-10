/**
 * useNotAcceptedEntries — a workspace's "Not accepted" entries as its
 * host last told them, the latest refusal first.
 *
 * Reads the per-workspace mirror, which hands back the same array until
 * the host tells the entries again.
 */

import type { NotAcceptedEntry } from '@openheaders/core/sync';
import { useCallback, useSyncExternalStore } from 'react';
import { getNotAcceptedSyncMirrorForWorkspace } from '../../../context/mirrors/not-accepted-sync-mirror';

const NO_ENTRIES: readonly NotAcceptedEntry[] = [];

const nothingToLeave = (): void => undefined;

export function useNotAcceptedEntries(workspaceId: string | null): readonly NotAcceptedEntry[] {
  const subscribe = useCallback(
    (listener: () => void) =>
      workspaceId === null
        ? nothingToLeave
        : getNotAcceptedSyncMirrorForWorkspace(workspaceId).subscribeMirror(listener),
    [workspaceId],
  );
  const read = useCallback(
    () => (workspaceId === null ? NO_ENTRIES : getNotAcceptedSyncMirrorForWorkspace(workspaceId).entries()),
    [workspaceId],
  );
  return useSyncExternalStore(subscribe, read);
}
