/**
 * useSaveStanding — whether the person may save a draft of a kind into a
 * workspace, read off the page's identity mirror and kept current with
 * it. The reader re-renders only when its own answer changes.
 */

import { getIdentitySnapshot } from '@openheaders/core/identity';
import { subscribePageIdentityMirror } from '@openheaders/ui/shared/identity-mirror/feed';
import { pageKeepsOwnIdentityRealm } from '@openheaders/ui/shared/identity-mirror/own-realm';
import { useCallback, useSyncExternalStore } from 'react';
import { saveStanding } from './save-standing';
import type { ActStanding } from './standing';

export function useSaveStanding(kind: string, exists: boolean, workspaceId: string | null): ActStanding {
  const read = useCallback(
    () =>
      saveStanding({
        snapshot: getIdentitySnapshot(),
        ownRealm: pageKeepsOwnIdentityRealm(),
        kind,
        exists,
        workspaceId,
      }),
    [kind, exists, workspaceId],
  );
  return useSyncExternalStore(subscribePageIdentityMirror, read);
}
