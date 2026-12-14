/**
 * useSpec — one spec of the workspace a surface shows.
 *
 * Reads the per-workspace spec sync mirror for that spec alone, so a
 * surface that draws many specs one by one re-renders one of them when
 * one spec changes. Null where the spec is not known or not asked, or
 * no workspace is shown.
 */

import type { Spec } from '@openheaders/core/types';
import { useCallback, useSyncExternalStore } from 'react';
import { getSpecSyncMirrorForWorkspace } from '../../../context/mirrors/spec-sync-mirror';

const NOT_SUBSCRIBED = () => {};

export function useSpec(workspaceId: string | null, specUid: string | undefined): Spec | null {
  const mirror = workspaceId && specUid !== undefined ? getSpecSyncMirrorForWorkspace(workspaceId) : null;
  const subscribe = useCallback(
    (onChange: () => void) =>
      mirror && specUid !== undefined ? mirror.subscribeSpecMirror(specUid, onChange) : NOT_SUBSCRIBED,
    [mirror, specUid],
  );
  return useSyncExternalStore(subscribe, () =>
    mirror && specUid !== undefined ? (mirror.getSpecMirror(specUid)?.spec ?? null) : null,
  );
}
