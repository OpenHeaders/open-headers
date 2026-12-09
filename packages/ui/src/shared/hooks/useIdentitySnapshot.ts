/**
 * useIdentitySnapshot — live-tracked identity snapshot for renderer
 * surfaces (popup / sidepanel / workbench).
 *
 * The registry's in-memory mirror is per-context, and a page's copy is
 * kept by one feed for every reader on the page (`identity-mirror/feed`):
 * it hydrates from host storage when the first reader mounts and again
 * whenever a persisted identity slot changes. Each reader follows the
 * mirror, so it re-renders at every replace.
 *
 * Returns `null` until the first hydration completes — callers render
 * an org-agnostic fallback in that window.
 */

import { getIdentitySnapshot, type IdentitySnapshot } from '@openheaders/core/identity';
import { subscribePageIdentityMirror } from '@openheaders/ui/shared/identity-mirror/feed';
import { useSyncExternalStore } from 'react';

export function useIdentitySnapshot(): IdentitySnapshot | null {
  return useSyncExternalStore(subscribePageIdentityMirror, getIdentitySnapshot);
}
