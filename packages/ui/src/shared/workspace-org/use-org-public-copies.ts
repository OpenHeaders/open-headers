/**
 * useOrgServesPublicCopies — whether the server an Org is bound to
 * serves a workspace's published copy to anyone with its link. Joins
 * the Org → backend bindings (identity snapshot) with what each
 * backend's WELCOME said (`OH.backendPublicCopies`).
 *
 * `null` where nothing was said: no Org, an Org of the device's own, or
 * a server that predates the word.
 */

import { getOrgBackendBindings } from '@openheaders/core/identity';
import { useBackendPublicCopies } from '../hooks/useBackendPublicCopies';
import { useIdentitySnapshot } from '../hooks/useIdentitySnapshot';

export function useOrgServesPublicCopies(orgId: string | null): boolean | null {
  // Subscribes to identity re-installs — the bindings mirror updates
  // together with the snapshot.
  useIdentitySnapshot();
  const kept = useBackendPublicCopies();
  if (orgId === null) return null;
  const backendId = getOrgBackendBindings().get(orgId);
  return backendId === undefined ? null : (kept[backendId] ?? null);
}
