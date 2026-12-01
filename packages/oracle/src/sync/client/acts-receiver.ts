/**
 * The host's side of the acts a server tells (the Permissions plan,
 * section 2: the server tells each connected host what the person may
 * do, and the host keeps it).
 *
 * Claims `oh.sync.acts` frames and folds each into the entry of the
 * wire that delivered it, so a connection can only ever write its own
 * backend's entry. Also holds the WELCOME's rule: a server that does not
 * say it tells acts leaves nothing kept, so its silence reads as it did
 * before any server told acts.
 */

import { applyBackendActsMessage, clearBackendActs } from '@openheaders/core/backends';
import { SYNC_ACTS_TYPE, SyncActsMessageSchema } from '@openheaders/core/protocol';
import { logger } from '@openheaders/core/utils';
import * as v from 'valibot';
import type { MutationWirePort } from './mutation-receiver';

const SCOPE = 'ActsReceiver';

/**
 * Attempt to handle one parsed WS message from `wire`. Returns `true`
 * if the message is an `oh.sync.acts` frame (kept, or dropped by a
 * parse failure), `false` otherwise so the caller can route to other
 * handlers.
 */
export async function handleIncomingActsFrame(raw: unknown, wire: MutationWirePort): Promise<boolean> {
  if (typeof raw !== 'object' || raw === null || !('type' in raw) || raw.type !== SYNC_ACTS_TYPE) return false;

  const result = v.safeParse(SyncActsMessageSchema, raw);
  if (!result.success) {
    logger.warn(SCOPE, 'dropping malformed oh.sync.acts frame', result.issues);
    return true;
  }
  await applyBackendActsMessage(wire.backendId, result.output);
  return true;
}

/** Heed an accepted WELCOME: a backend that does not tell acts keeps no entry. */
export function heedWelcomeTellsActs(backendId: string, tells: boolean): void {
  if (tells) return;
  void clearBackendActs(backendId).catch((err: unknown) => logger.warn(SCOPE, 'backendActs clear failed', err));
}
