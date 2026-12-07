import { useMemo } from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { useArrivalTrust } from '../../hooks/useArrivalTrust';
import { heldTargetOf, type TrustTarget } from './trust-target';

/**
 * What a person trusts to free a leaf of the workspace the page shows,
 * read live off this device's record — never the host's active
 * workspace in its place. `collectionUid` is the collection the leaf is
 * or lives in, `undefined` for a scratch draft.
 *
 * `undefined` = not known (no workspace shown, or the record's first
 * read has not landed); `null` = the leaf is not held.
 */
export function useHeldTarget(collectionUid: string | undefined): TrustTarget | null | undefined {
  const shownWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  const record = useArrivalTrust(shownWorkspaceId);
  return useMemo(
    () =>
      record === undefined || shownWorkspaceId === null
        ? undefined
        : heldTargetOf(record, shownWorkspaceId, collectionUid),
    [record, shownWorkspaceId, collectionUid],
  );
}
