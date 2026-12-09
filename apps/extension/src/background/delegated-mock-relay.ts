/**
 * Delegated mock relay — what a place tells the peers that hand it
 * mocks (the mocks plan — who is told), passed on to this worker's
 * pages. The place sends two frames down the backend wire: what runs
 * there changed, carrying nothing, and a mock took calls, by its latest
 * number. This relay claims both and re-broadcasts them on the names a
 * surface already listens to for an engine that runs mocks itself, so a
 * page reads the list or the calls again from the place it picked.
 */

import {
  DELEGATED_MOCK_CALLS_CHANGED_FRAME,
  DELEGATED_MOCKS_CHANGED_FRAME,
  parseDelegatedMockCallsChanged,
} from '@openheaders/core/protocol';
import { registerInboundFrameHandler } from '@openheaders/oracle/sync/client/backend-connection-manager';
import { broadcast } from '@utils/bridge';

/** Claim one inbound backend frame; a malformed calls frame is ours to
 *  drop, anything else goes to the next handler. */
export function handleIncomingDelegatedMockFrame(frame: unknown): boolean {
  if (!frame || typeof frame !== 'object') return false;
  const { type, payload } = frame as { type?: unknown; payload?: unknown };
  if (type === DELEGATED_MOCKS_CHANGED_FRAME) {
    broadcast('runningMocksChanged');
    return true;
  }
  if (type !== DELEGATED_MOCK_CALLS_CHANGED_FRAME) return false;
  const tick = parseDelegatedMockCallsChanged(payload);
  if (tick !== null) broadcast('mockCallsChanged', tick);
  return true;
}

let installed = false;

/** Idempotent — wired once from the SW boot spine. */
export function installDelegatedMockRelay(): void {
  if (installed) return;
  installed = true;
  registerInboundFrameHandler(handleIncomingDelegatedMockFrame);
}
