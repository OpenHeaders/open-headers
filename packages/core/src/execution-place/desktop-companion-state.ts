/**
 * The desktop app on this device as one state. Its record on this host
 * (`desktopAppRecord`, the place rule) is the whole answer when one
 * exists — its sync slot is live wire truth; only a registry without one
 * consults the presence probe (`true` / `false` / `null` = unresolved).
 * Pure over the host's word, so a page, a worker and a main process
 * derive it by the same rule.
 */

import { desktopAppRecord } from '../backends/backend-place';
import type { Host } from '../backends/viewer-host';
import type { BackendConnection, BackendSyncStatus } from '../types';
import type { DesktopCompanionState } from './resolve-execution-place';

export function deriveDesktopCompanionState(
  host: Host,
  backends: readonly BackendConnection[],
  syncSlots: Readonly<Record<string, BackendSyncStatus | undefined>>,
  presence: boolean | null,
): DesktopCompanionState {
  const desktopApp = desktopAppRecord(host, backends);
  if (desktopApp) {
    if (!desktopApp.enabled) return 'off';
    const slot = syncSlots[desktopApp.id];
    if (!slot) return 'connecting';
    return slot.state === 'green' ? 'connected' : 'not-connected';
  }
  if (presence === true) return 'installed-not-connected';
  if (presence === false) return 'not-installed';
  return 'unknown';
}
