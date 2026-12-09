/**
 * useHeldActs — every act the person holds on a workspace, read off the
 * page's identity mirror and kept current with it. The one reader a
 * surface mounts: what it offers is worked out from the answer and
 * handed down, so no row or menu asks for itself. One card does: the
 * certificate offer under a failed send, which several surfaces mount.
 *
 * The reader follows the answers' key and hands back the same object
 * until an answer changes: a replace of the mirror that leaves every
 * answer as it was costs the surface nothing.
 */

import { getIdentitySnapshot } from '@openheaders/core/identity';
import { subscribePageIdentityMirror } from '@openheaders/ui/shared/identity-mirror/feed';
import { pageKeepsOwnIdentityRealm } from '@openheaders/ui/shared/identity-mirror/own-realm';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { type HeldActs, heldActsKey, heldActsOfKey } from './held-acts';

export function useHeldActs(workspaceId: string | null): HeldActs {
  const readKey = useCallback(
    () =>
      heldActsKey({
        snapshot: getIdentitySnapshot(),
        ownRealm: pageKeepsOwnIdentityRealm(),
        workspaceId,
      }),
    [workspaceId],
  );
  const key = useSyncExternalStore(subscribePageIdentityMirror, readKey);
  return useMemo(() => heldActsOfKey(key), [key]);
}
