/**
 * `workspaces_list` — the one read tool that names no workspace. Its
 * gate admits every caller; its answer holds a workspace's row, and the
 * active pointer, only for who reads that workspace.
 */

import {
  clearIdentitySnapshot,
  createDaemonUser,
  ensureSyntheticIdentity,
  grantWorkspaceRole,
  refreshIdentitySnapshotFromHostStorage,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import { parseEntityArray } from '@openheaders/core/schemas';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import type { ExtensionWorkspace, WorkspaceRole } from '@openheaders/core/types';
import {
  bootstrap as bootstrapWorkspaces,
  getActiveWorkspaceId,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { McpToolCallContext } from '../../src/mcp/registry';
import { createReadToolDefinitions } from '../../src/mcp/tools/read-tools';
import { createHostStorageFake } from './_host-storage-fake';

const BOOTED_AT = '2026-12-23T00:00:00.000Z';
const PAYMENTS = 'ws-payments';
const PAYROLL = 'ws-payroll';

interface Listed {
  activeWorkspaceId: string | null;
  workspaces: Array<{ id: string; name: string; active: boolean }>;
}

let operator: McpToolCallContext;
/** The workspace the host has active, and the one it does not. */
let active: string;
let background: string;

function workspace(id: string, name: string, sortIndex: number, orgId: string): ExtensionWorkspace {
  return { schemaVersion: 5, id, kind: 'team', name, sortIndex, createdAt: BOOTED_AT, updatedAt: BOOTED_AT, orgId };
}

async function aTokenOf(displayName: string, grants: Record<string, WorkspaceRole>): Promise<McpToolCallContext> {
  const created = await createDaemonUser({ displayName });
  if (!created.ok) throw new Error(`no directory user for ${displayName}: ${created.reason}`);
  for (const [workspaceId, role] of Object.entries(grants)) {
    await grantWorkspaceRole({ principalId: created.record.principal.id, workspaceId, role });
  }
  return { tokenId: `token-${created.record.user.id}`, userId: created.record.user.id, offDevice: false };
}

function list(caller: McpToolCallContext): Promise<Listed> {
  const tool = createReadToolDefinitions().find((candidate) => candidate.name === 'workspaces_list');
  if (!tool) throw new Error('the server defines no workspaces_list');
  return tool.handler({}, caller) as Promise<Listed>;
}

beforeEach(async () => {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  const fake = createHostStorageFake();
  setHostStorage({
    ...fake,
    async getValidatedArray(spec, schema, options) {
      const raw = await fake.get(spec);
      return raw === undefined ? [] : parseEntityArray(schema, raw, options);
    },
  });
  const identity = await ensureSyntheticIdentity({ hostKind: 'daemon', now: BOOTED_AT });
  await hostStorage.set(OH.workspaces, [
    workspace(PAYMENTS, 'Payments', 0, identity.org.id),
    workspace(PAYROLL, 'Payroll', 1, identity.org.id),
  ]);
  await bootstrapWorkspaces({ seedOnEmpty: false });
  await refreshIdentitySnapshotFromHostStorage();
  operator = { tokenId: 'token-operator', userId: identity.user.id, offDevice: false };
  const activeId = getActiveWorkspaceId();
  if (activeId !== PAYMENTS && activeId !== PAYROLL) throw new Error('the host has neither workspace active');
  active = activeId;
  background = activeId === PAYMENTS ? PAYROLL : PAYMENTS;
});

afterEach(() => {
  resetWorkspaceStore();
  clearIdentitySnapshot();
});

describe('workspaces_list', () => {
  it('lists every workspace to the operator, and names the active one', async () => {
    const listed = await list(operator);
    expect(listed.workspaces.map((row) => row.id).sort()).toEqual([PAYMENTS, PAYROLL]);
    expect(listed.activeWorkspaceId).toBe(active);
  });

  it('lists a person the one workspace they read, and no other', async () => {
    const john = await aTokenOf('John Doe', { [active]: 'viewer' });
    const listed = await list(john);
    expect(listed.workspaces.map((row) => row.id)).toEqual([active]);
    expect(listed.activeWorkspaceId).toBe(active);
  });

  it('names the active workspace only to a person who reads it', async () => {
    const john = await aTokenOf('John Doe', { [background]: 'editor' });
    const listed = await list(john);
    expect(listed.workspaces).toEqual([expect.objectContaining({ id: background, active: false })]);
    expect(listed.activeWorkspaceId).toBeNull();
  });

  it('lists nothing to a person who reads no workspace', async () => {
    const john = await aTokenOf('John Doe', {});
    const listed = await list(john);
    expect(listed.workspaces).toEqual([]);
    expect(listed.activeWorkspaceId).toBeNull();
  });
});
