/**
 * The acts held on each of several workspaces, answered at once.
 *
 * A browser joined to a team's server: the team's workspace, where the
 * server said the person only reads, and one of the device's own.
 *
 * Pins:
 *   - each workspace answers for itself, as the reader of one
 *     workspace answers it: the team's by its server's word, the
 *     device's own by the device;
 *   - a workspace that was not asked about reads as nothing held;
 *   - the key is the same whichever order the ids come in, and with an
 *     id handed in twice;
 *   - before the page knows, nothing is held on any workspace;
 *   - a key read back gives the answers it was made from.
 */

import {
  clearIdentitySnapshot,
  getIdentitySnapshot,
  setWorkspaceOrgsProvider,
  WORKSPACE_ACTS,
} from '@openheaders/core/identity';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import {
  heldActsByWorkspaceKey,
  heldActsByWorkspaceOfKey,
} from '@openheaders/ui/shared/permissions/held-acts-by-workspace';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import {
  A_RULE_EDITORS,
  OWN_WORKSPACE,
  seedBrowserJoinedToTheTeam,
  TEAM_WORKSPACE,
  theHostMirrors,
  workspaceOrgsOf,
} from '../../helpers/said-acts';

const NOT_ASKED_ABOUT = '01900000-aaaa-7000-8000-000000000003';

let record: SyntheticIdentityRecord;

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
  await theHostMirrors(A_RULE_EDITORS);
});

afterEach(() => {
  clearIdentitySnapshot();
});

const keyOf = (workspaceIds: readonly string[], ownRealm = false): string =>
  heldActsByWorkspaceKey({ snapshot: getIdentitySnapshot(), ownRealm, workspaceIds });

const heldOn = (workspaceIds: readonly string[], workspaceId: string) =>
  WORKSPACE_ACTS.filter((act) => heldActsByWorkspaceOfKey(keyOf(workspaceIds)).of(workspaceId).holds(act));

/** What the reader of one workspace answers for it. */
const heldOnAlone = (workspaceId: string) =>
  WORKSPACE_ACTS.filter(
    heldActsOfKey(heldActsKey({ snapshot: getIdentitySnapshot(), ownRealm: false, workspaceId })).holds,
  );

describe('the acts held on several workspaces', () => {
  it("answers each workspace for itself: the team's by its server's word, the device's own by the device", () => {
    const both = [TEAM_WORKSPACE, OWN_WORKSPACE];

    expect(heldOn(both, TEAM_WORKSPACE)).toEqual(WORKSPACE_ACTS.filter((act) => A_RULE_EDITORS.includes(act)));
    expect(heldOn(both, OWN_WORKSPACE)).toEqual(heldOnAlone(OWN_WORKSPACE));
    expect(heldOn(both, OWN_WORKSPACE)).toContain('rule:create');
  });

  it('reads a workspace that was not asked about as nothing held', () => {
    const held = heldActsByWorkspaceOfKey(keyOf([TEAM_WORKSPACE])).of(NOT_ASKED_ABOUT);

    expect(WORKSPACE_ACTS.filter(held.holds)).toEqual([]);
    expect(held.known).toBe(false);
  });

  it('gives the same key whichever order the ids come in, and with an id twice', () => {
    const key = keyOf([TEAM_WORKSPACE, OWN_WORKSPACE]);

    expect(keyOf([OWN_WORKSPACE, TEAM_WORKSPACE])).toBe(key);
    expect(keyOf([OWN_WORKSPACE, TEAM_WORKSPACE, OWN_WORKSPACE])).toBe(key);
  });

  it('gives a different key when one workspace answers differently', async () => {
    const before = keyOf([TEAM_WORKSPACE, OWN_WORKSPACE]);

    await theHostMirrors(['workspace:read']);

    expect(keyOf([TEAM_WORKSPACE, OWN_WORKSPACE])).not.toBe(before);
  });

  it('holds nothing on any workspace before the page knows', () => {
    clearIdentitySnapshot();
    const answers = heldActsByWorkspaceOfKey(keyOf([TEAM_WORKSPACE, OWN_WORKSPACE]));

    expect(answers.of(TEAM_WORKSPACE).known).toBe(false);
    expect(WORKSPACE_ACTS.filter(answers.of(OWN_WORKSPACE).holds)).toEqual([]);
  });

  it('holds nothing where no workspace is asked about', () => {
    const answers = heldActsByWorkspaceOfKey(keyOf([]));

    expect(answers.key).toBe('');
    expect(WORKSPACE_ACTS.filter(answers.of(OWN_WORKSPACE).holds)).toEqual([]);
  });
});
