/**
 * Does the person hold an act on a workspace — the three answers of
 * `actStanding`, over snapshots as a page's mirror carries them.
 *
 * Pins:
 *   - not known before the mirror is filled, and while no workspace is
 *     shown;
 *   - on a page in a realm of its own, not known until the workspace
 *     list reached the mirror — where a page that shares its host's realm
 *     reads the same snapshot as the device's own;
 *   - the list in, a workspace no back end speaks for holds every act;
 *   - a workspace its server spoke for holds what the server said, in
 *     either realm.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  type IdentitySnapshot,
  installIdentitySnapshot,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { actStanding } from '@openheaders/ui/shared/permissions/standing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import { A_READERS, OWN_WORKSPACE, SAID_ACTS_NOW, TEAM_WORKSPACE } from '../../helpers/said-acts';

let record: SyntheticIdentityRecord;

/** The mirror with no workspace list handed in: it carries no entry at all. */
function withNoListHandedIn(): IdentitySnapshot {
  return installIdentitySnapshot({ record, wras: [] });
}

/** The mirror with the list in: the team's workspace judged by what its server said. */
function withTheTeamsServerSaying(acts: readonly WorkspaceAct[]): IdentitySnapshot {
  return installIdentitySnapshot({
    record,
    wras: [],
    saidActsByWorkspaceId: new Map([[TEAM_WORKSPACE, new Set(acts)]]),
  });
}

beforeEach(async () => {
  installBackingStorage();
  record = await ensureSyntheticIdentity({ hostKind: 'browser', now: SAID_ACTS_NOW });
});

afterEach(clearIdentitySnapshot);

describe('whether the person holds an act on a workspace', () => {
  it.each([true, false])('is not known before the mirror is filled (own realm: %s)', (ownRealm) => {
    expect(actStanding({ snapshot: null, ownRealm, act: 'rule:update', workspaceId: TEAM_WORKSPACE })).toBe('unknown');
  });

  it.each([true, false])('is not known while no workspace is shown (own realm: %s)', (ownRealm) => {
    const snapshot = withTheTeamsServerSaying(A_READERS);

    expect(actStanding({ snapshot, ownRealm, act: 'workspace:read', workspaceId: null })).toBe('unknown');
  });

  it('is not known on a page in a realm of its own until the workspace list reached the mirror', () => {
    const snapshot = withNoListHandedIn();

    expect(actStanding({ snapshot, ownRealm: true, act: 'rule:update', workspaceId: TEAM_WORKSPACE })).toBe('unknown');
    expect(actStanding({ snapshot, ownRealm: true, act: 'workspace:read', workspaceId: OWN_WORKSPACE })).toBe(
      'unknown',
    );
  });

  it("reads the same snapshot as the device's own on a page that shares its host's realm", () => {
    const snapshot = withNoListHandedIn();

    expect(actStanding({ snapshot, ownRealm: false, act: 'rule:update', workspaceId: TEAM_WORKSPACE })).toBe('held');
  });

  it.each([true, false])('holds every act where no back end speaks for the workspace (own realm: %s)', (ownRealm) => {
    const snapshot = withTheTeamsServerSaying(A_READERS);

    expect(actStanding({ snapshot, ownRealm, act: 'rule:update', workspaceId: OWN_WORKSPACE })).toBe('held');
    expect(actStanding({ snapshot, ownRealm, act: 'workspace:delete', workspaceId: OWN_WORKSPACE })).toBe('held');
  });

  it.each([true, false])("holds what the workspace's server said, and no more (own realm: %s)", (ownRealm) => {
    const snapshot = withTheTeamsServerSaying(A_READERS);

    expect(actStanding({ snapshot, ownRealm, act: 'workspace:read', workspaceId: TEAM_WORKSPACE })).toBe('held');
    expect(actStanding({ snapshot, ownRealm, act: 'rule:update', workspaceId: TEAM_WORKSPACE })).toBe('not-held');
  });
});
