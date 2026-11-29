/**
 * Per-row connection status for the Back-end connections list, read
 * from the per-backend `sync` slot feed (`useBackendSyncStatus` — the
 * aggregate's slots mirrored over the `backendSyncStatusUpdated`
 * broadcast), so each row attributes state exactly even with several
 * backends enabled. The list reads the feed once and hands each row its
 * slot: a row drawn again — given back by a row in progress that was
 * ended — reads its state at once, with no wait for the feed.
 */

import type { ProvidingBackendKind } from '@openheaders/core/identity';
import type { BackendConnection, BackendSyncStatus } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';

export type BackendRowStatus = 'connected' | 'connecting' | 'auth-required' | 'error' | 'off';

/** The state word beside a row's place — one vocabulary for every row. */
export const BACKEND_ROW_STATUS_LABEL: Record<BackendRowStatus, MessageKey> = {
  connected: 'workbench.settings.backendPane.connections.status.connected',
  connecting: 'workbench.settings.backendPane.connections.status.connecting',
  'auth-required': 'workbench.settings.backendPane.connections.status.authRequired',
  error: 'workbench.settings.backendPane.connections.status.error',
  off: 'workbench.settings.backendPane.connections.status.off',
};

/**
 * The state word of a listed connection, by the place it reads as. A
 * credential the place no longer takes is said as what brings it back:
 * a sign-in at a server, a pairing with the desktop app.
 */
export function backendRowStatusLabel(status: BackendRowStatus, kind: ProvidingBackendKind): MessageKey {
  if (status !== 'auth-required') return BACKEND_ROW_STATUS_LABEL[status];
  return kind === 'server'
    ? 'workbench.settings.backendPane.signInRow.repair.signInNeeded'
    : 'workbench.settings.backendPane.signInRow.repair.pairingNeeded';
}

export interface BackendRowStatusApi {
  status: BackendRowStatus;
  /** The slot's live message (e.g. an Org-conflict notice) for the dot
   *  tooltip; null before the wire has spoken or while disabled. */
  detail: string | null;
}

/** A listed connection's status from its record and its wire's slot; `entry` is absent until the wire has spoken. */
export function backendRowStatus(record: BackendConnection, entry: BackendSyncStatus | undefined): BackendRowStatusApi {
  if (!record.enabled) return { status: 'off', detail: null };
  return { status: slotStatus(entry), detail: entry?.message ?? null };
}

/** The state of one live slot — no slot yet means the wire hasn't spoken. */
export function slotStatus(entry: BackendSyncStatus | undefined): BackendRowStatus {
  if (!entry) return 'connecting';
  if (entry.state === 'green') return 'connected';
  if (entry.state === 'red') {
    return entry.context?.reason === 'auth-required' ? 'auth-required' : 'error';
  }
  return 'connecting';
}
