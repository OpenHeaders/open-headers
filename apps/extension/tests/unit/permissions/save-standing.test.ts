/**
 * May the person save a draft of a kind into a workspace — the three
 * answers of `saveStanding`, over snapshots as a page's mirror carries
 * them.
 *
 * Pins:
 *   - a draft of a thing that exists is held by the thing's update, one
 *     of a thing that does not exist yet by its create — the one never
 *     standing in for the other;
 *   - a record that is part of a thing is held by its one act;
 *   - not known before the mirror is filled, and while no workspace is
 *     shown;
 *   - the device's own state (the vault) is held whoever the person is,
 *     before the mirror is filled and with no workspace shown;
 *   - the server's own record is held by no person, an owner included.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  type IdentitySnapshot,
  installIdentitySnapshot,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { saveStanding } from '@openheaders/ui/shared/permissions/save-standing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import { A_READERS, OWN_WORKSPACE, SAID_ACTS_NOW, TEAM_WORKSPACE } from '../../helpers/said-acts';

let record: SyntheticIdentityRecord;

/** The mirror with the list in: the team's workspace judged by what its server said. */
function withTheTeamsServerSaying(acts: readonly WorkspaceAct[]): IdentitySnapshot {
  return installIdentitySnapshot({
    record,
    wras: [],
    saidActsByWorkspaceId: new Map([[TEAM_WORKSPACE, new Set(acts)]]),
  });
}

const inTheTeam = (snapshot: IdentitySnapshot | null, kind: string, exists: boolean) =>
  saveStanding({ snapshot, ownRealm: true, kind, exists, workspaceId: TEAM_WORKSPACE });

beforeEach(async () => {
  installBackingStorage();
  record = await ensureSyntheticIdentity({ hostKind: 'browser', now: SAID_ACTS_NOW });
});

afterEach(clearIdentitySnapshot);

describe('whether the person may save a draft into a workspace', () => {
  it("holds a draft of a thing that exists by the thing's update, and not one of a thing that does not exist yet", () => {
    const snapshot = withTheTeamsServerSaying(['workspace:read', 'rule:update']);

    expect(inTheTeam(snapshot, 'rule', true)).toBe('held');
    expect(inTheTeam(snapshot, 'rule', false)).toBe('not-held');
  });

  it("holds a draft of a thing that does not exist yet by the thing's create, and not one of a thing that exists", () => {
    const snapshot = withTheTeamsServerSaying(['workspace:read', 'request:create']);

    expect(inTheTeam(snapshot, 'request', false)).toBe('held');
    expect(inTheTeam(snapshot, 'request', true)).toBe('not-held');
  });

  it('holds a record that is part of a thing by its one act', () => {
    const snapshot = withTheTeamsServerSaying(['workspace:read', 'environment:update']);

    expect(inTheTeam(snapshot, 'workspace-variables', false)).toBe('held');
    expect(inTheTeam(snapshot, 'workspace-variables', true)).toBe('held');
    expect(inTheTeam(snapshot, 'rule', true)).toBe('not-held');
  });

  it('holds nothing a member who may only read would save', () => {
    const snapshot = withTheTeamsServerSaying(A_READERS);

    for (const kind of ['rule', 'request', 'template', 'environment', 'live-workflow', 'mock', 'spec']) {
      expect(inTheTeam(snapshot, kind, true)).toBe('not-held');
      expect(inTheTeam(snapshot, kind, false)).toBe('not-held');
    }
  });

  it('holds every save where no back end speaks for the workspace', () => {
    const snapshot = withTheTeamsServerSaying(A_READERS);

    expect(saveStanding({ snapshot, ownRealm: true, kind: 'rule', exists: true, workspaceId: OWN_WORKSPACE })).toBe(
      'held',
    );
  });

  it('is not known before the mirror is filled, and while no workspace is shown', () => {
    expect(inTheTeam(null, 'rule', true)).toBe('unknown');

    const snapshot = withTheTeamsServerSaying(['workspace:read', 'rule:update']);
    expect(saveStanding({ snapshot, ownRealm: true, kind: 'rule', exists: true, workspaceId: null })).toBe('unknown');
  });
});

describe('a save the table does not judge', () => {
  it("holds the vault's whoever the person is, before the mirror is filled and with no workspace shown", () => {
    expect(inTheTeam(withTheTeamsServerSaying(A_READERS), 'vault', true)).toBe('held');
    expect(saveStanding({ snapshot: null, ownRealm: true, kind: 'vault', exists: true, workspaceId: null })).toBe(
      'held',
    );
  });

  it("holds the server's own record for no person, an owner of the workspace included", () => {
    const snapshot = withTheTeamsServerSaying(A_READERS);

    expect(saveStanding({ snapshot, ownRealm: true, kind: 'people', exists: true, workspaceId: OWN_WORKSPACE })).toBe(
      'not-held',
    );
  });
});
