/**
 * A synced write from a peer that keeps its own copy — the hub's receive
 * gate. Its verdict is read off the audit row.
 */

import { SYNC_MUTATION_BATCH_TYPE } from '@openheaders/core/protocol';
import { resolveWorkspaceVisibility } from '@openheaders/core/schemas';
import {
  EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationBatch,
  type MutationBody,
  RULE_ENTITY_TYPE,
  VAULT_ENTITY_TYPE,
  VAULT_ID,
  VAULT_PATH,
} from '@openheaders/core/sync';
import { getWorkspace } from '@openheaders/oracle/workspace/extension-workspace-store';
import type { Gate } from '../gate';
import type { Rig } from '../rig';
import { type Verdict, verdictOf } from '../verdict';
import { dispatchAsPeer } from './sync-dispatch';

function batchOf(rig: Rig, scope: string, body: MutationBody): MutationBatch {
  return {
    batchId: 'batch-matrix',
    mutations: [
      {
        mutationId: 'mutation-matrix',
        // Later than the rig's own boot writes, so an allowed write wins its field.
        hlc: { physicalMs: Date.now() + 60_000, logical: 0, nodeId: 'node-matrix' },
        origin: { surfaceId: 'workbench', deviceId: 'device-matrix' },
        workspaceId: scope,
        orgId: rig.orgId,
        mutatorVersion: 1,
        body,
      },
    ],
  };
}

async function send(rig: Rig, scope: string, body: MutationBody): Promise<Verdict> {
  const batch = batchOf(rig, scope, body);
  return verdictOf(
    await rig.judged(() => dispatchAsPeer(rig, { type: SYNC_MUTATION_BATCH_TYPE, workspaceId: scope, batch })),
  );
}

const LIST = { type: EXTENSION_WORKSPACE_ENTITY_TYPE, id: EXTENSION_WORKSPACE_ID } as const;
const LIST_ROW = { ...LIST, path: EXTENSION_WORKSPACES_SET_PATH } as const;

function listRow(rig: Rig, id: string, visibility: string | undefined): MutationBody {
  return {
    kind: 'addToSet',
    ...LIST_ROW,
    itemId: id,
    item: {
      id,
      kind: 'team',
      name: 'Written by the matrix',
      orgId: rig.orgId,
      ...(visibility !== undefined ? { visibility } : {}),
    },
  };
}

export const writeToAWorkspace: Gate = (rig) =>
  send(rig, rig.workspaceId, {
    kind: 'setField',
    type: RULE_ENTITY_TYPE,
    id: 'rule0001',
    path: 'name',
    value: 'Written by the matrix',
  });

/** A write the table judges by no act: sent to a server, it is a write to the workspace like any other. */
export const writeAVaultSecretToAWorkspace: Gate = (rig) =>
  send(rig, rig.workspaceId, {
    kind: 'addToSet',
    type: VAULT_ENTITY_TYPE,
    id: VAULT_ID,
    path: VAULT_PATH,
    itemId: 'secret0001',
    item: { id: 'secret0001', name: 'Written by the matrix' },
  });

export const createAWorkspace: Gate = (rig) =>
  send(rig, EXTENSION_WORKSPACE_GLOBAL_SCOPE, listRow(rig, 'ws-created-by-the-matrix', undefined));

export const renameAWorkspace: Gate = (rig) =>
  send(rig, EXTENSION_WORKSPACE_GLOBAL_SCOPE, listRow(rig, rig.workspaceId, getWorkspace(rig.workspaceId)?.visibility));

export const changeWhoCanSeeAWorkspace: Gate = (rig) => {
  const stored = resolveWorkspaceVisibility(getWorkspace(rig.workspaceId)?.visibility);
  return send(
    rig,
    EXTENSION_WORKSPACE_GLOBAL_SCOPE,
    listRow(rig, rig.workspaceId, stored === 'internal' ? 'private' : 'internal'),
  );
};

export const deleteAWorkspace: Gate = (rig) =>
  send(rig, EXTENSION_WORKSPACE_GLOBAL_SCOPE, { kind: 'removeFromSet', ...LIST_ROW, itemId: rig.workspaceId });

export const reorderTheWorkspaceList: Gate = (rig) =>
  send(rig, EXTENSION_WORKSPACE_GLOBAL_SCOPE, {
    kind: 'moveBefore',
    ...LIST_ROW,
    itemId: rig.workspaceId,
    orderKey: 'a0',
  });

export const writeTheListNamingNoWorkspace: Gate = (rig) =>
  send(rig, EXTENSION_WORKSPACE_GLOBAL_SCOPE, {
    kind: 'setField',
    ...LIST,
    path: EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
    value: rig.workspaceId,
  });

/** The batch a surface sends whole to be applied here — refused in band, by the dispatcher's own gate. */
export const applyABatchSentWhole: Gate = async (rig) => {
  const batch = batchOf(rig, rig.workspaceId, {
    kind: 'setField',
    type: RULE_ENTITY_TYPE,
    id: 'rule0001',
    path: 'name',
    value: 'Written by the matrix',
  });
  return verdictOf(await rig.judged(() => dispatchAsPeer(rig, { type: 'oh.sync.apply', batch })));
};
