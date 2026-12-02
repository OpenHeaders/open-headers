/**
 * useHoldsAct — whether the person holds an act on a workspace, read off
 * the page's identity mirror and kept current with it.
 *
 * The reader follows the page's one feed and re-renders only when its
 * own answer changes: a replace of the mirror that leaves the answer as
 * it was costs it nothing.
 */

import { getIdentitySnapshot, type WorkspaceAct } from '@openheaders/core/identity';
import { subscribePageIdentityMirror } from '@openheaders/ui/shared/identity-mirror/feed';
import { pageKeepsOwnIdentityRealm } from '@openheaders/ui/shared/identity-mirror/own-realm';
import { useCallback, useSyncExternalStore } from 'react';
import { type ActStanding, actStanding } from './standing';

export function useHoldsAct(act: WorkspaceAct, workspaceId: string | null): ActStanding {
  const read = useCallback(
    () =>
      actStanding({
        snapshot: getIdentitySnapshot(),
        ownRealm: pageKeepsOwnIdentityRealm(),
        act,
        workspaceId,
      }),
    [act, workspaceId],
  );
  return useSyncExternalStore(subscribePageIdentityMirror, read);
}
