/**
 * usePersonName — the name a user id reads as, in the workspace a
 * surface shows.
 *
 * Reads the per-workspace people sync mirror directly (the
 * `useTrustedRoots` shape — no context provider stack). Undefined where
 * no id is asked, the workspace's people record holds no row for it —
 * a workspace no server speaks for holds none — or no workspace is
 * shown.
 */

import { useCallback, useSyncExternalStore } from 'react';
import { getPeopleSyncMirrorForWorkspace } from '../../../context/mirrors/people-sync-mirror';

const NOT_SUBSCRIBED = () => {};

export function usePersonName(workspaceId: string | null | undefined, userId: string | undefined): string | undefined {
  const mirror = workspaceId && userId !== undefined ? getPeopleSyncMirrorForWorkspace(workspaceId) : null;
  const subscribe = useCallback(
    (onChange: () => void) => mirror?.subscribeMirror(onChange) ?? NOT_SUBSCRIBED,
    [mirror],
  );
  return useSyncExternalStore(subscribe, () =>
    mirror && userId !== undefined ? mirror.person(userId)?.name : undefined,
  );
}
