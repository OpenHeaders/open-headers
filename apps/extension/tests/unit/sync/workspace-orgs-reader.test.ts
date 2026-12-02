/**
 * `listWorkspaceOrgs` — every workspace the host holds with its Org, as
 * the list stands: what a host hands the identity layer at boot so the
 * registry knows where a back end it joined speaks for a workspace.
 */

import {
  bootstrap as bootstrapWorkspaces,
  listWorkspaceOrgs,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage, installHostStorage, seedStorageMany } from '../../helpers/chrome-storage-backing';

const HOME_ORG_ID = '01900000-0000-7000-8000-0000000000aa';
const TEAM_ORG_ID = '01900000-0000-7000-8000-0000000000bb';

function workspace(id: string, orgId: string, sortIndex: number) {
  return {
    schemaVersion: 5,
    version: 1,
    id,
    kind: 'personal',
    name: id,
    sortIndex,
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
    orgId,
  };
}

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  resetWorkspaceStore();
});

afterEach(() => {
  resetWorkspaceStore();
});

describe('listWorkspaceOrgs', () => {
  it('names every workspace the host holds with its Org', async () => {
    seedStorageMany({
      'oh.workspaces': [workspace('ws-home', HOME_ORG_ID, 0), workspace('ws-team', TEAM_ORG_ID, 1)],
      'oh.runtimeActive.active': 'ws-home',
    });
    await bootstrapWorkspaces({ seedOnEmpty: false });

    expect([...listWorkspaceOrgs()]).toEqual([
      ['ws-home', HOME_ORG_ID],
      ['ws-team', TEAM_ORG_ID],
    ]);
  });

  it('is empty on a host that holds no workspace', async () => {
    await bootstrapWorkspaces({ seedOnEmpty: false });

    expect(listWorkspaceOrgs().size).toBe(0);
  });

  it('answers as the list stands at each ask, never a kept copy', async () => {
    seedStorageMany({ 'oh.workspaces': [workspace('ws-home', HOME_ORG_ID, 0)], 'oh.runtimeActive.active': 'ws-home' });
    await bootstrapWorkspaces({ seedOnEmpty: false });
    const before = listWorkspaceOrgs();

    resetWorkspaceStore();

    expect(before.size).toBe(1);
    expect(listWorkspaceOrgs().size).toBe(0);
  });
});
