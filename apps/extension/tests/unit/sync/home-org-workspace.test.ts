/**
 * `isHomeOrgWorkspace` — whether this host speaks for a workspace: one
 * it holds, in its own home Org. A workspace of a server this host
 * joined is that server's; a question asked with no identity, or of a
 * workspace this host does not hold, answers no.
 */

import {
  bootstrap as bootstrapWorkspaces,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { isHomeOrgWorkspace } from '@openheaders/oracle/workspace/home-org';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage, installHostStorage, seedStorageMany } from '../../helpers/chrome-storage-backing';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const HOME_ORG_ID = '01900000-0000-7000-8000-0000000000aa';
const JOINED_ORG = {
  id: '01900000-0000-7000-8000-0000000000bb',
  name: 'Team Server',
  hostKind: 'daemon',
  isPrivate: false,
} as const;

function workspace(id: string, orgId: string, sortIndex: number) {
  return {
    schemaVersion: 5,
    version: 1,
    id,
    kind: 'personal',
    name: id,
    sortIndex,
    createdAt: '2026-10-04T00:00:00.000Z',
    updatedAt: '2026-10-04T00:00:00.000Z',
    orgId,
  };
}

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  resetWorkspaceStore();
  installTestIdentitySnapshot(HOME_ORG_ID, [JOINED_ORG]);
  seedStorageMany({
    'oh.workspaces': [workspace('ws-home', HOME_ORG_ID, 0), workspace('ws-joined', JOINED_ORG.id, 1)],
    'oh.runtimeActive.active': 'ws-home',
  });
  await bootstrapWorkspaces({ seedOnEmpty: true });
});

afterEach(() => {
  resetWorkspaceStore();
  clearTestIdentitySnapshot();
});

describe('isHomeOrgWorkspace', () => {
  it("answers yes for a workspace in the host's own home Org", () => {
    expect(isHomeOrgWorkspace('ws-home')).toBe(true);
  });

  it('answers no for a workspace of a server this host joined', () => {
    expect(isHomeOrgWorkspace('ws-joined')).toBe(false);
  });

  it('answers no for a workspace this host does not hold', () => {
    expect(isHomeOrgWorkspace('ws-unknown')).toBe(false);
  });

  it('answers no while the host has no identity', () => {
    clearTestIdentitySnapshot();
    expect(isHomeOrgWorkspace('ws-home')).toBe(false);
  });
});
