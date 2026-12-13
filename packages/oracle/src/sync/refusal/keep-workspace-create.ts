/**
 * A refused create of a workspace kept as the person's own (the
 * Permissions plan, section 5).
 *
 * The undo leaves a create in place (`workspace-list-holds.ts`): taking
 * the slot alone would leave the workspace's content under no workspace.
 * This road takes the workspace instead, and only once its copy stands:
 *
 *   1. The workspace is copied into the person's own Org by the
 *      Duplicate pipeline, under its own name and with its secrets.
 *   2. The copy's "Not accepted" record is written: one entry of the
 *      copy itself, marked as kept and holding the person's refused
 *      writes of the list, then every entry the refused workspace's
 *      record held — an item keeps its id in a copy.
 *   3. Where the person stood in the refused workspace, this host's
 *      pointer moves to the copy.
 *   4. The refused workspace leaves this host whole
 *      (`workspace-off-host.ts`).
 *
 * Rejects where a step ahead of the workspace leaving the list does not
 * go in. The refused workspace then stands as it was and a copy already
 * made is taken off again, so a refusal handed over once more finds what
 * the first found.
 *
 * A workspace the person took off the list themselves is kept as
 * nothing: it leaves whole and nothing is said of it. That is one off
 * the list by now, and one whose record holds its own removal — refused
 * and undone ahead of its create.
 */

import { getIdentitySnapshot } from '@openheaders/core/identity';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  extensionWorkspaceNamedBy,
  joinNotAccepted,
  type MutationEnvelope,
  type NotAcceptedEntry,
  notAcceptedWorkspaceRemoval,
} from '@openheaders/core/sync';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { logger } from '@openheaders/core/utils';
import { getWorkspace, peekActiveWorkspaceId, setActiveWorkspaceById } from '../../workspace/extension-workspace-store';
import { duplicateWorkspace } from '../../workspace/workspace-coordinator';
import { acquireScopeEngine } from '../scope-engine-accessor';
import type { RefusalReason } from './keep-and-undo';
import { notAcceptedEntriesHeld } from './not-accepted/held';
import { keepNotAcceptedEntries } from './not-accepted/writer';
import { workspaceCreateIn } from './workspace-list-holds';
import {
  clearWorkspaceOffTheList,
  type QueuedWritesDrop,
  takeWorkspaceOffHost,
  takeWorkspaceOffTheList,
} from './workspace-off-host';

const TAG = 'RefusedWorkspaceCreate';

/**
 * What became of a workspace whose create was refused. `kept`: its copy
 * stands in the person's own Org with `entry` in its record, and the
 * refused one is off this host. `removed-by-the-person`: it is off this
 * host with no copy. `not-a-refused-create`: the list's log holds no
 * create of it a person made, and nothing was done.
 */
export type RefusedWorkspaceCreateKept =
  | { readonly outcome: 'kept'; readonly copy: ExtensionWorkspace; readonly entry: NotAcceptedEntry }
  | { readonly outcome: 'removed-by-the-person' }
  | { readonly outcome: 'not-a-refused-create' };

export interface KeepWorkspaceCreateDeps {
  readonly now?: () => number;
  /** Takes the refused workspace's queued writes; absent on a host with no queue. */
  readonly dropQueued?: QueuedWritesDrop;
}

/** What the list's log holds of a workspace a person made on this host. */
interface CreateOfAPerson {
  /** The Org the create was bound for. */
  readonly orgId: string;
  /** The person's writes of the list that name the workspace, in the log's stored order. */
  readonly writes: MutationEnvelope[];
}

export async function keepRefusedWorkspaceCreate(
  workspaceId: string,
  reason: RefusalReason = {},
  { now = Date.now, dropQueued }: KeepWorkspaceCreateDeps = {},
): Promise<RefusedWorkspaceCreateKept> {
  const made = await createOfAPerson(workspaceId);
  if (made === null) return { outcome: 'not-a-refused-create' };

  const source = getWorkspace(workspaceId);
  const held = source === null ? [] : await entriesHeldIn(workspaceId);
  const own = held.find((entry) => entry.itemType === EXTENSION_WORKSPACE_ENTITY_TYPE && entry.itemId === workspaceId);
  if (source === null || (own !== undefined && notAcceptedWorkspaceRemoval(own) === workspaceId)) {
    await takeWorkspaceOffHost(workspaceId, made.orgId, dropQueued);
    return { outcome: 'removed-by-the-person' };
  }

  const homeOrgId = getIdentitySnapshot()?.user.homeOrgId;
  if (homeOrgId === undefined) {
    throw new Error(`keepRefusedWorkspaceCreate: no Org of the person's own to copy workspace ${workspaceId} into`);
  }
  const copy = await duplicateWorkspace(workspaceId, {
    name: source.name,
    targetOrgId: homeOrgId,
    includeSecrets: true,
  });
  if (copy === null) throw new Error(`keepRefusedWorkspaceCreate: workspace ${workspaceId} was not copied`);

  const line: NotAcceptedEntry = {
    itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
    itemId: copy.id,
    name: copy.name,
    writes: made.writes,
    refusedAt: now(),
    ...(reason.act === undefined ? {} : { act: reason.act }),
    keptAsCopy: true,
  };
  const entry = own === undefined ? line : joinNotAccepted({ ...own, itemId: copy.id }, line);
  const stoodIn = peekActiveWorkspaceId() === workspaceId;
  try {
    await keepNotAcceptedEntries(copy.id, [entry, ...held.filter((other) => other !== own)]);
    if (stoodIn) await setActiveWorkspaceById(copy.id);
    await takeWorkspaceOffTheList(workspaceId);
  } catch (err) {
    await takeCopyBack(copy, stoodIn ? workspaceId : null);
    throw err;
  }
  await clearWorkspaceOffTheList(workspaceId, made.orgId, dropQueued);
  return { outcome: 'kept', copy, entry };
}

async function createOfAPerson(workspaceId: string): Promise<CreateOfAPerson | null> {
  const list = acquireScopeEngine(EXTENSION_WORKSPACE_GLOBAL_SCOPE);
  try {
    await list.hydrated;
    const stored: MutationEnvelope[] = [];
    for await (const env of list.log.readAll()) stored.push(env);
    const create = workspaceCreateIn(stored, workspaceId);
    if (create === undefined) return null;

    const naming = stored.filter((env) => extensionWorkspaceNamedBy(env.body) === workspaceId);
    const makers = await list.log.makersOf(naming.map((env) => env.mutationId));
    if (makers.get(create.mutationId) !== 'person') return null;
    return { orgId: create.orgId, writes: naming.filter((env) => makers.get(env.mutationId) === 'person') };
  } finally {
    list.release();
  }
}

async function entriesHeldIn(workspaceId: string): Promise<NotAcceptedEntry[]> {
  const scope = acquireScopeEngine(workspaceId);
  try {
    await scope.hydrated;
    return [...notAcceptedEntriesHeld(scope).values()];
  } finally {
    scope.release();
  }
}

/** Take a copy off again where the workspace it copies stays; the pointer first, where it moved. */
async function takeCopyBack(copy: ExtensionWorkspace, stoodIn: string | null): Promise<void> {
  try {
    if (stoodIn !== null && peekActiveWorkspaceId() === copy.id) await setActiveWorkspaceById(stoodIn);
    await takeWorkspaceOffHost(copy.id, copy.orgId);
  } catch (err) {
    logger.warn(
      TAG,
      `copy ${copy.id} of a workspace that stays was not taken off: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}
