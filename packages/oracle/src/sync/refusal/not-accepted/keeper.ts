/**
 * The "Not accepted" record's member in a workspace's service (the
 * Permissions plan, section 5).
 *
 * The record's entries live in the workspace's log and nowhere else:
 * this member holds no stored copy of them. Its pass at each load,
 * behind the service's `hydrated` gate, discards every entry kept past
 * its time — a write the host makes on its own.
 */

import {
  discardNotAccepted,
  isNotAcceptedEntryKept,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  notAcceptedEntriesOf,
  notAcceptedEntryKey,
} from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import type { EntityCacheLike } from '../../entity-registry';
import type { EntityOracle } from '../../oracle';
import type { SwMutatorContextFactory } from '../../sw-context';

const TAG = 'NotAcceptedKeeper';

export function createNotAcceptedKeeper(
  workspaceId: string,
  oracle: EntityOracle,
  contextFactory: SwMutatorContextFactory,
  now: () => number = Date.now,
): EntityCacheLike {
  return {
    async hydrateFromStorage(): Promise<void> {
      const live = oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH);
      const at = now();
      for (const entry of notAcceptedEntriesOf(live)) {
        if (isNotAcceptedEntryKept(entry, at)) continue;
        const result = await oracle.apply(discardNotAccepted(contextFactory(), entry).batch, 'host');
        if (result.ok) continue;
        logger.info(
          TAG,
          `entry ${notAcceptedEntryKey(entry)} past its time not discarded (ws=${workspaceId}): ${result.failure?.status} — ${result.failure?.detail ?? 'no detail'}`,
        );
      }
    },
    dispose(): void {},
  };
}
