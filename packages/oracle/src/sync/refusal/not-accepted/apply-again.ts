/**
 * "Not accepted" entries applied again (the Permissions plan, section
 * 5) — a person's Apply again, for one entry or for every entry a list
 * offers it on.
 *
 * A named entry is read from the workspace's own record, never from the
 * caller: a page names an item and the host holds its writes. An entry
 * is one batch — its writes minted fresh, then its own discard — applied
 * as the person's, so the door judges it by what each write asks. The
 * oldest change goes first. An entry that is not applied stays in the
 * record, and its outcome says why.
 */

import {
  applyNotAcceptedAgain,
  compareHlc,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedApplyOutcome,
  type NotAcceptedEntry,
  type NotAcceptedItem,
  type NotAcceptedNotAppliedReason,
  notAcceptedEntriesOf,
  notAcceptedEntryAppliesAgain,
  notAcceptedEntryKey,
} from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import { acquireScopeEngine, type ScopeEngineHandle } from '../../scope-engine-accessor';
import type { PersonWriteSource } from '../../write-source';

const TAG = 'NotAcceptedApplyAgain';

/**
 * Apply the entries of `workspaceId` that `items` names, each once. An
 * item the record holds no entry of is answered first, then the entries
 * in the order applied.
 */
export async function applyNotAcceptedEntriesAgain(
  workspaceId: string,
  items: readonly NotAcceptedItem[],
  by: PersonWriteSource,
): Promise<NotAcceptedApplyOutcome[]> {
  const scope = acquireScopeEngine(workspaceId);
  try {
    await scope.hydrated;
    const held = entriesHeld(scope);
    const outcomes: NotAcceptedApplyOutcome[] = [];
    const listed: NotAcceptedEntry[] = [];
    for (const [key, item] of namedOnce(items)) {
      const entry = held.get(key);
      if (entry) listed.push(entry);
      else outcomes.push(notApplied(item, 'not-listed'));
    }
    for (const entry of listed.sort(oldestChangeFirst)) {
      const reason = await applyAgain(workspaceId, scope, entry, by);
      outcomes.push(reason === null ? applied(entry) : notApplied(entry, reason));
    }
    return outcomes;
  } finally {
    scope.release();
  }
}

/** `null` where the entry's writes went in and the entry left the record. */
async function applyAgain(
  workspaceId: string,
  scope: ScopeEngineHandle,
  entry: NotAcceptedEntry,
  by: PersonWriteSource,
): Promise<NotAcceptedNotAppliedReason | null> {
  if (!notAcceptedEntryAppliesAgain(entry)) return 'no-apply-again';
  if (scope.oracle.isTombstoned(entry.itemType, entry.itemId)) return 'deleted-since';

  const { batch } = applyNotAcceptedAgain(scope.mintContext(), { entry });
  const result = await scope.oracle.apply(batch, by);
  if (result.ok) return null;
  logger.info(
    TAG,
    `entry ${notAcceptedEntryKey(entry)} not applied again (ws=${workspaceId}): ${result.failure?.status} — ${result.failure?.detail ?? 'no detail'}`,
  );
  return result.failure?.status === 'permission-denied' ? 'permission-denied' : 'not-applied';
}

function entriesHeld(scope: ScopeEngineHandle): Map<string, NotAcceptedEntry> {
  const live = scope.oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH);
  return new Map(notAcceptedEntriesOf(live).map((entry) => [notAcceptedEntryKey(entry), entry]));
}

function namedOnce(items: readonly NotAcceptedItem[]): Map<string, NotAcceptedItem> {
  return new Map(items.map((item) => [notAcceptedEntryKey(item), item]));
}

/** An entry holds at least one write; its first is the oldest. */
function oldestChangeFirst(a: NotAcceptedEntry, b: NotAcceptedEntry): number {
  return compareHlc(a.writes[0].hlc, b.writes[0].hlc);
}

function applied({ itemType, itemId }: NotAcceptedItem): NotAcceptedApplyOutcome {
  return { itemType, itemId, applied: true };
}

function notApplied(
  { itemType, itemId }: NotAcceptedItem,
  reason: NotAcceptedNotAppliedReason,
): NotAcceptedApplyOutcome {
  return { itemType, itemId, applied: false, reason };
}
