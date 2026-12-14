/**
 * useServerSpeaksFor — whether a back end speaks for a workspace: it
 * told this host what the person holds there, so its word is their
 * whole standing. Read off the page's identity mirror and kept current
 * with it. A workspace of the device's own reads `false`, and so does
 * every workspace until the page knows.
 */

import { getIdentitySnapshot } from '@openheaders/core/identity';
import { subscribePageIdentityMirror } from '@openheaders/ui/shared/identity-mirror/feed';
import { useCallback, useSyncExternalStore } from 'react';

export function useServerSpeaksFor(workspaceId: string | null): boolean {
  const read = useCallback(
    () => workspaceId !== null && (getIdentitySnapshot()?.saidActsByWorkspaceId?.has(workspaceId) ?? false),
    [workspaceId],
  );
  return useSyncExternalStore(subscribePageIdentityMirror, read);
}
