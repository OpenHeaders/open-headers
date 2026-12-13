/**
 * The undo of refused writes (the Permissions plan, section 5).
 *
 * Log surgery, the eviction law's way: the refused writes a person made
 * leave the scope's log, the engine is re-made from what is left and
 * says so on its bus, and the wire's seen set forgets them. Nothing is
 * minted and nothing is sent — each item then reads as the back end has
 * it. Only a write the log says a person made is undone: one the host
 * made on its own, one a back end sent and one nobody is known to have
 * made stay, and so does the workspace list's create
 * (`workspace-list-holds.ts`).
 *
 * The pending-out queue is left as it is: a refused write has left the
 * queue by the road that refused it. So are the pending intents, which
 * name no write and are run against the state they find — all but the
 * purge a workspace's removal left, spent with the removal
 * (`workspace-removal-purge.ts`).
 *
 * A caller that keeps what is undone is handed it before anything leaves
 * the log (`beforeTaking`): a write is never taken out ahead of the
 * record that holds it.
 */

import {
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  type MaterializedEntity,
  type MutationEnvelope,
} from '@openheaders/core/sync';
import { forgetRecentlyApplied } from '../mutation-stream-bridge';
import type { EntityOracle } from '../oracle';
import { acquireScopeEngine, type ScopeEngineHandle } from '../scope-engine-accessor';
import { type WorkspaceListHold, workspaceListHolds } from './workspace-list-holds';
import { spendPurgesOfRemovalsUndone } from './workspace-removal-purge';

/** Why a named write stayed: the log does not say a person made it, or the workspace list keeps it. */
export type WriteLeftAlone = 'not-a-persons' | WorkspaceListHold;

export interface UndoneItem {
  readonly type: string;
  readonly id: string;
  /** The item as it read with the refused writes still in; `null` where it did not read. */
  readonly asLeft: MaterializedEntity | null;
}

export interface RefusedWritesUndo {
  /** The writes taken out, in the log's stored order. */
  readonly removed: readonly MutationEnvelope[];
  /** Each item a removed write touched, once, in the order first touched. */
  readonly items: readonly UndoneItem[];
  /** The named writes that stayed, each with why. */
  readonly leftAlone: ReadonlyMap<string, WriteLeftAlone>;
}

/** What of a scope's engine says which kind holds an id, and how the item reads. */
export type ItemReads = Pick<EntityOracle, 'materializeOne' | 'isTombstoned'>;

/** What an undo is about to take, read before anything leaves the log. */
export interface RefusedWritesTaking {
  /** The writes about to be taken out, in the log's stored order. */
  readonly writes: readonly MutationEnvelope[];
  /** Each item they touch, once, in the order first touched, as it reads with them in. */
  readonly items: readonly UndoneItem[];
  /** The scope's own reads, with the writes still in. */
  readonly reads: ItemReads;
}

/**
 * Undo the writes of `scopeId` named by `mutationIds` — a workspace's
 * scope or the `__global__` workspace list. A scope that is not resident
 * is built for the undo and released after it. With nothing to undo the
 * engine is not re-made and no surface is told. Rejects, with the store
 * as it was, where the log's removal does.
 *
 * `beforeTaking`, when given, is handed what is about to leave and runs
 * ahead of the engine's hold, so it may apply to this scope. Where it
 * rejects, nothing is undone and the call rejects with it.
 */
export async function undoRefusedWrites(
  scopeId: string,
  mutationIds: readonly string[],
  beforeTaking?: (taking: RefusedWritesTaking) => Promise<void>,
): Promise<RefusedWritesUndo> {
  const scope = acquireScopeEngine(scopeId);
  try {
    await scope.hydrated;
    const named = [...new Set(mutationIds)];
    const leftAlone = await writesLeftAlone(scopeId, scope, named);
    const undone = named.filter((id) => !leftAlone.has(id));
    if (undone.length === 0) return { removed: [], items: [], leftAlone };

    if (beforeTaking) {
      const writes = await writesHeld(scope, new Set(undone));
      await beforeTaking({ writes, items: itemsAsRead(scope, writes), reads: scope.oracle });
    }

    let removed: MutationEnvelope[] = [];
    let items: UndoneItem[] = [];
    await scope.oracle.remakeFromLog(async () => {
      removed = await scope.log.removeMutations(undone);
      // The store still folds the removed writes here: the replay follows this step.
      items = itemsAsRead(scope, removed);
      await spendPurgesOfRemovalsUndone(scope, removed);
    });
    forgetRecentlyApplied(removed.map((env) => env.mutationId));
    return { removed, items, leftAlone };
  } finally {
    scope.release();
  }
}

async function writesHeld(scope: ScopeEngineHandle, ids: ReadonlySet<string>): Promise<MutationEnvelope[]> {
  const held: MutationEnvelope[] = [];
  for await (const env of scope.log.readAll()) {
    if (ids.has(env.mutationId)) held.push(env);
  }
  return held;
}

function itemsAsRead(scope: ScopeEngineHandle, writes: readonly MutationEnvelope[]): UndoneItem[] {
  return itemsTouched(writes).map(({ type, id }) => ({ type, id, asLeft: scope.oracle.materializeOne(type, id) }));
}

async function writesLeftAlone(
  scopeId: string,
  scope: ScopeEngineHandle,
  named: readonly string[],
): Promise<Map<string, WriteLeftAlone>> {
  const makers = await scope.log.makersOf(named);
  const leftAlone = new Map<string, WriteLeftAlone>();
  const aPersons = new Set<string>();
  for (const id of named) {
    if (makers.get(id) === 'person') aPersons.add(id);
    else leftAlone.set(id, 'not-a-persons');
  }
  if (scopeId !== EXTENSION_WORKSPACE_GLOBAL_SCOPE || aPersons.size === 0) return leftAlone;

  const stored: MutationEnvelope[] = [];
  for await (const env of scope.log.readAll()) stored.push(env);
  for (const [id, hold] of workspaceListHolds(stored, aPersons)) leftAlone.set(id, hold);
  return leftAlone;
}

function itemsTouched(envelopes: readonly MutationEnvelope[]): Array<{ type: string; id: string }> {
  const seen = new Set<string>();
  const touched: Array<{ type: string; id: string }> = [];
  for (const { body } of envelopes) {
    const key = `${body.type}:${body.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    touched.push({ type: body.type, id: body.id });
  }
  return touched;
}
