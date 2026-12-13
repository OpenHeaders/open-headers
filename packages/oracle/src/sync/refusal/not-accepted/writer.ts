/**
 * The "Not accepted" record's writer (the Permissions plan, section 5).
 *
 * Each part of what an undo is about to take becomes its item's entry in
 * the record of the workspace the part names — a write the host makes on
 * its own. A part of an item already listed joins that entry. A scope
 * that is not resident is built for the write and released after it.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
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
import { type RefusedPart, workspaceNameIn } from './parts';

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
 * Keep whole entries in `workspaceId`'s record, in the order given: what
 * a workspace kept as a copy holds of the one it is a copy of. An entry
 * of an item already listed joins that entry. Rejects at the first entry
 * that is not written, naming it; the entries written before it stay.
 */
export async function keepNotAcceptedEntries(workspaceId: string, entries: readonly NotAcceptedEntry[]): Promise<void> {
  const scope = acquireScopeEngine(workspaceId);
  try {
    await scope.hydrated;
    for (const entry of entries) {
      await write(workspaceId, scope, joinNotAccepted(entryHeld(scope, entry), entry));
    }
  } finally {
    scope.release();
  }
}

/**
 * Give each entry kept with no name the one its item reads by now in
 * `scopeId`, the scope the undo ran in. An undo calls it once the
 * refused writes are out: an item a person deleted, and a workspace a
 * person removed from the list, did not read while its entry was
 * written. An entry whose name is not written stays without, and is
 * logged.
 */
export async function nameKeptEntries(scopeId: string, kept: readonly NotAcceptedKept[]): Promise<NotAcceptedKept[]> {
  const nameless = kept.filter((one) => one.entry.name === undefined);
  if (nameless.length === 0) return [...kept];

  const names = await namesReadIn(scopeId, nameless);
  const named = new Map<NotAcceptedEntry, NotAcceptedEntry>();
  for (const [workspaceId, ofWorkspace] of byWorkspace(nameless)) {
    const scope = acquireScopeEngine(workspaceId);
    try {
      await scope.hydrated;
      for (const { entry } of ofWorkspace) {
        const name = names.get(entry);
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
  }
  return kept.map((one) => ({ workspaceId: one.workspaceId, entry: named.get(one.entry) ?? one.entry }));
}

/**
 * The name each entry's item reads by in `scopeId`: an item of a
 * workspace by its own data, a workspace by its slot in the list. An
 * item that reads by none is left out.
 */
async function namesReadIn(scopeId: string, kept: readonly NotAcceptedKept[]): Promise<Map<NotAcceptedEntry, string>> {
  const names = new Map<NotAcceptedEntry, string>();
  const scope = acquireScopeEngine(scopeId);
  try {
    await scope.hydrated;
    const ofTheList = scopeId === EXTENSION_WORKSPACE_GLOBAL_SCOPE;
    const list = ofTheList
      ? scope.oracle.materializeOne(EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACE_ID)
      : null;
    for (const { entry } of kept) {
      const name = ofTheList
        ? workspaceNameIn(list, entry.itemId)
        : nameInItemData(scope.oracle.materializeOne(entry.itemType, entry.itemId)?.data);
      if (name !== undefined) names.set(entry, name);
    }
  } finally {
    scope.release();
  }
  return names;
}

function byWorkspace<T extends { readonly workspaceId: string }>(held: readonly T[]): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const one of held) {
    const ofWorkspace = grouped.get(one.workspaceId);
    if (ofWorkspace) ofWorkspace.push(one);
    else grouped.set(one.workspaceId, [one]);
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
