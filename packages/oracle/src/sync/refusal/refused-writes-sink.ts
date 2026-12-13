/**
 * A host's refusal sink (the Permissions plan, section 5): the one taker
 * of the writes a gate on the person refused, whichever place said so —
 * the outbound plane's leave gate at a forward or at a flush, or a back
 * end's reply.
 *
 * One refusal at a time, in the order handed, on the sink's own tail:
 * none of the three hand-offs waits for another. Inside one hand the
 * workspace list's refusals go first, so a refused create is kept as the
 * person's own copy and a refused removal is undone ahead of the writes
 * of the workspace each names.
 *
 * A refusal of the list waits for the list's coordination runner to end
 * the passes it has started. A purge a removal left has then run, and
 * the undo of that removal brings back what it cleared; one still
 * running would clear a workspace the list holds again.
 *
 * Dropped, with nothing built: a back end's refusal of writes whose Org
 * is bound to another, and a refusal of a workspace the list does not
 * hold — building that one would write its stored data back.
 *
 * Rejects where a step does. The rest of the hand is then not taken, and
 * the plane hands a queued write again at its next flush.
 */

import { getOrgBackendBindings } from '@openheaders/core/identity';
import {
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  extensionWorkspaceNamedBy,
  type MutationEnvelope,
} from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import { getWorkspace } from '../../workspace/extension-workspace-store';
import { whenGlobalWorkspaceCoordRunnerAtRest } from '../global-service';
import { acquireScopeEngine } from '../scope-engine-accessor';
import { keepAndUndoRefusedWrites, type RefusalReason } from './keep-and-undo';
import { keepRefusedWorkspaceCreate } from './keep-workspace-create';
import type { RefusedWrites, RefusedWritesSink } from './refused-writes';
import { workspaceListHolds } from './workspace-list-holds';
import type { QueuedWritesDrop } from './workspace-off-host';

const TAG = 'RefusedWritesSink';

export interface RefusedWritesSinkDeps {
  /** Takes a workspace's queued writes off the host's outbound plane; absent on a host with no queue. */
  readonly dropQueued?: QueuedWritesDrop;
}

/** The refused writes of the list a host takes, and the workspaces whose create is among them. */
interface ListWritesTaken {
  /** In the log's stored order. */
  readonly mutationIds: readonly string[];
  readonly creates: readonly string[];
}

export function createRefusedWritesSink({ dropQueued }: RefusedWritesSinkDeps = {}): RefusedWritesSink {
  let tail: Promise<void> = Promise.resolve();
  return (refused) => {
    const taken = tail.then(() => takeInOrder(refused, dropQueued));
    tail = taken.catch(() => undefined);
    return taken;
  };
}

async function takeInOrder(refused: readonly RefusedWrites[], dropQueued: QueuedWritesDrop | undefined): Promise<void> {
  for (const refusal of refused) {
    if (refusal.scopeId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) await takeListRefusal(refusal, dropQueued);
  }
  for (const refusal of refused) {
    if (refusal.scopeId !== EXTENSION_WORKSPACE_GLOBAL_SCOPE) await takeWorkspaceRefusal(refusal);
  }
}

async function takeListRefusal(refusal: RefusedWrites, dropQueued: QueuedWritesDrop | undefined): Promise<void> {
  await whenGlobalWorkspaceCoordRunnerAtRest();
  const { mutationIds, creates } = await listWritesTaken(refusal);
  if (mutationIds.length === 0) return;

  const reason = reasonOf(refusal);
  for (const workspaceId of creates) await keepRefusedWorkspaceCreate(workspaceId, reason, { dropQueued });
  // The writes a kept copy's road took are out of the log by now, and the undo leaves an id it does not hold alone.
  await keepAndUndoRefusedWrites(EXTENSION_WORKSPACE_GLOBAL_SCOPE, mutationIds, reason);
}

async function takeWorkspaceRefusal(refusal: RefusedWrites): Promise<void> {
  const workspace = getWorkspace(refusal.scopeId);
  if (workspace === null) {
    logger.debug(TAG, `refused writes of ${refusal.scopeId}, which the list does not hold, dropped`);
    return;
  }
  if (!speaksFor(refusal.backendId, workspace.orgId)) {
    logger.warn(TAG, `back end ${refusal.backendId} refused writes of ${refusal.scopeId}, bound to another — dropped`);
    return;
  }
  await keepAndUndoRefusedWrites(refusal.scopeId, refusal.mutationIds, reasonOf(refusal));
}

async function listWritesTaken(refusal: RefusedWrites): Promise<ListWritesTaken> {
  const list = acquireScopeEngine(EXTENSION_WORKSPACE_GLOBAL_SCOPE);
  try {
    await list.hydrated;
    const stored: MutationEnvelope[] = [];
    for await (const env of list.log.readAll()) stored.push(env);

    const named = new Set(refusal.mutationIds);
    const taken = new Set<string>();
    let boundToAnother = 0;
    for (const { mutationId, orgId } of stored) {
      if (!named.has(mutationId)) continue;
      if (speaksFor(refusal.backendId, orgId)) taken.add(mutationId);
      else boundToAnother += 1;
    }
    if (boundToAnother > 0) {
      logger.warn(
        TAG,
        `back end ${refusal.backendId} refused ${boundToAnother} write(s) of the list bound to another — dropped`,
      );
    }

    const holds = workspaceListHolds(stored, taken);
    const creates: string[] = [];
    for (const { mutationId, body } of stored) {
      const workspaceId = holds.has(mutationId) ? extensionWorkspaceNamedBy(body) : undefined;
      if (workspaceId !== undefined) creates.push(workspaceId);
    }
    return { mutationIds: [...taken], creates };
  } finally {
    list.release();
  }
}

/** The host's own gate speaks for every Org; a back end for the Orgs bound to it. */
function speaksFor(backendId: string | undefined, orgId: string): boolean {
  return backendId === undefined || getOrgBackendBindings().get(orgId) === backendId;
}

function reasonOf({ act }: RefusedWrites): RefusalReason {
  return act === undefined ? {} : { act };
}
