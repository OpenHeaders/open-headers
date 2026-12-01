/**
 * The `workspace-server` role's live state for one workspace: its Org's
 * binding names the providing backend record, the record reads as a
 * place by the place law (`backendPlace` — the desktop app's loopback
 * port from a browser host is the desktop app, never a server), and the
 * record's sync slot says whether the wire is up. The home Org has no
 * binding and no server; a bound Org whose record is gone has none
 * either — unless the id is one the host holds by construction (the
 * served tab's serving daemon: no record by design, its slot the
 * wire's), which reads as the server named by the Org it provides. The
 * backend id rides along for the send's explicit target (never the
 * default wire).
 */

import { backendPlace } from '../backends/backend-place';
import type { Host } from '../backends/viewer-host';
import type { IdentitySnapshot } from '../identity';
import type { BackendConnection, BackendSyncStatusSnapshot } from '../types';

export interface WorkspaceServer {
  backendId: string;
  /** The place's name — null when the record is nameless. */
  name: string | null;
  connected: boolean;
}

export function deriveWorkspaceServer(
  host: Host,
  orgId: string | null,
  snapshot: IdentitySnapshot | null,
  bindings: ReadonlyMap<string, string>,
  backends: readonly BackendConnection[],
  slots: BackendSyncStatusSnapshot,
  pinned: (backendId: string) => boolean,
): WorkspaceServer | null {
  if (orgId === null) return null;
  const backendId = bindings.get(orgId);
  if (backendId === undefined) return null;
  const record = backends.find((b) => b.id === backendId) ?? null;
  if (record === null && !pinned(backendId)) return null;
  const orgName = snapshot?.orgs.get(orgId)?.name;
  const place = backendPlace(host, record, orgName !== undefined ? [orgName] : []);
  if (place.kind !== 'server') return null;
  const enabled = record === null || record.enabled;
  return { backendId, name: place.name, connected: enabled && slots[backendId]?.state === 'green' };
}
