/**
 * The entries a workspace's "Not accepted" record holds, as the engine
 * reads them now, by the item each is of.
 */

import {
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  notAcceptedEntriesOf,
  notAcceptedEntryKey,
} from '@openheaders/core/sync';
import type { ScopeEngineHandle } from '../../scope-engine-accessor';

export function notAcceptedEntriesHeld(scope: Pick<ScopeEngineHandle, 'oracle'>): Map<string, NotAcceptedEntry> {
  const live = scope.oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH);
  return new Map(notAcceptedEntriesOf(live).map((entry) => [notAcceptedEntryKey(entry), entry]));
}
