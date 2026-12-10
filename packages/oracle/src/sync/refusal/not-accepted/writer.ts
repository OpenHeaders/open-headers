/**
 * The "Not accepted" record's writer (the Permissions plan, section 5).
 *
 * Each part of what an undo is about to take becomes its item's entry in
 * the record of the workspace the part names — a write the host makes on
 * its own. A part of an item already listed joins that entry. A scope
 * that is not resident is built for the write and released after it.
 */

import {
  joinNotAccepted,
  keepNotAccepted,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  nameInItemData,
  notAcceptedEntriesOf,
  notAcceptedEntryKey,
} from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import { acquireScopeEngine, type ScopeEngineHandle } from '../../scope-engine-accessor';
import type { RefusedPart } from './parts';

const TAG = 'NotAcceptedWriter';

/** What a refusal says of every part it refused. */
export interface RefusalTold {
  /** When it was refused, in wall-clock milliseconds. */
  readonly refusedAt: number;
  /** The act the refusal named; absent where it named none. */
  readonly act?: string;
}

/** An entry as written, with the workspace whose record holds it. */
export interface NotAcceptedKept {
  readonly workspaceId: string;
  readonly entry: NotAcceptedEntry;
}

/**
 * Keep every part, in the order given. Rejects at the first entry that
 * is not written, naming it; the entries written before it stay.
 */
export async function keepRefusedParts(parts: readonly RefusedPart[], told: RefusalTold): Promise<NotAcceptedKept[]> {
  const kept: NotAcceptedKept[] = [];
  for (const [workspaceId, ofWorkspace] of byWorkspace(parts)) {
    const scope = acquireScopeEngine(workspaceId);
    try {
      await scope.hydrated;
      for (const part of ofWorkspace) {
        const refused = entryOf(part, told);
        const entry = joinNotAccepted(entryHeld(scope, refused), refused);
        await write(workspaceId, scope, entry);
        kept.push({ workspaceId, entry });
      }
    } finally {
      scope.release();
    }
  }
  return kept;
}

/**
 * Give each entry of `workspaceId` kept with no name the one its item
 * reads by now. An undo calls it once the refused writes are out: an
 * item a person deleted did not read while its entry was written. An
 * entry whose name is not written stays without, and is logged.
 */
export async function nameKeptEntries(
  workspaceId: string,
  kept: readonly NotAcceptedKept[],
): Promise<NotAcceptedKept[]> {
  const nameless = kept.filter((one) => one.workspaceId === workspaceId && one.entry.name === undefined);
  if (nameless.length === 0) return [...kept];

  const named = new Map<NotAcceptedEntry, NotAcceptedEntry>();
  const scope = acquireScopeEngine(workspaceId);
  try {
    await scope.hydrated;
    for (const { entry } of nameless) {
      const name = nameInItemData(scope.oracle.materializeOne(entry.itemType, entry.itemId)?.data);
      const held = entryHeld(scope, entry);
      if (name === undefined || held === undefined || held.name !== undefined) continue;
      try {
        const withName = { ...held, name };
        await write(workspaceId, scope, withName);
        named.set(entry, withName);
      } catch (err) {
        logger.info(TAG, err instanceof Error ? err.message : String(err));
      }
    }
  } finally {
    scope.release();
  }
  return kept.map((one) => ({ workspaceId: one.workspaceId, entry: named.get(one.entry) ?? one.entry }));
}

function byWorkspace(parts: readonly RefusedPart[]): Map<string, RefusedPart[]> {
  const grouped = new Map<string, RefusedPart[]>();
  for (const part of parts) {
    const held = grouped.get(part.workspaceId);
    if (held) held.push(part);
    else grouped.set(part.workspaceId, [part]);
  }
  return grouped;
}

function entryOf(part: RefusedPart, told: RefusalTold): NotAcceptedEntry {
  return {
    itemType: part.itemType,
    itemId: part.itemId,
    ...(part.name === undefined ? {} : { name: part.name }),
    writes: [...part.writes],
    refusedAt: told.refusedAt,
    ...(told.act === undefined ? {} : { act: told.act }),
  };
}

function entryHeld(
  scope: ScopeEngineHandle,
  item: Pick<NotAcceptedEntry, 'itemType' | 'itemId'>,
): NotAcceptedEntry | undefined {
  const live = scope.oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH);
  const key = notAcceptedEntryKey(item);
  return notAcceptedEntriesOf(live).find((entry) => notAcceptedEntryKey(entry) === key);
}

async function write(workspaceId: string, scope: ScopeEngineHandle, entry: NotAcceptedEntry): Promise<void> {
  const result = await scope.oracle.apply(keepNotAccepted(scope.mintContext(), { entry }).batch, 'host');
  if (result.ok) return;
  throw new Error(
    `entry ${notAcceptedEntryKey(entry)} not written (ws=${workspaceId}): ${result.failure?.status} — ${result.failure?.detail ?? 'no detail'}`,
  );
}
