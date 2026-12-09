/**
 * useHeldActsByWorkspace — the acts the person holds on each of several
 * workspaces, read off the page's identity mirror and kept current with
 * it. What a list of workspaces mounts once, in place of one reader a
 * row: a picker that offers only the workspaces a press can land in.
 *
 * The reader follows the answers' key and hands back the same object
 * until an answer changes, as `useHeldActs` does. The ids are followed
 * by identity: a caller hands in the same array until its list changes.
 */

import { getIdentitySnapshot } from '@openheaders/core/identity';
import { subscribePageIdentityMirror } from '@openheaders/ui/shared/identity-mirror/feed';
import { pageKeepsOwnIdentityRealm } from '@openheaders/ui/shared/identity-mirror/own-realm';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { type HeldActsByWorkspace, heldActsByWorkspaceKey, heldActsByWorkspaceOfKey } from './held-acts-by-workspace';

export function useHeldActsByWorkspace(workspaceIds: readonly string[]): HeldActsByWorkspace {
  const readKey = useCallback(
    () =>
      heldActsByWorkspaceKey({
        snapshot: getIdentitySnapshot(),
        ownRealm: pageKeepsOwnIdentityRealm(),
        workspaceIds,
      }),
    [workspaceIds],
  );
  const key = useSyncExternalStore(subscribePageIdentityMirror, readKey);
  return useMemo(() => heldActsByWorkspaceOfKey(key), [key]);
}
