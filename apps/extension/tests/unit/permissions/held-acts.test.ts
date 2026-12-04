/**
 * Every act of one workspace answered at once — `heldActsKey` and
 * `heldActsOfKey`, over snapshots as a page's mirror carries them.
 *
 * Pins:
 *   - nothing is held while the answer is not known: before the mirror
 *     is filled, while no workspace is shown, and on a page in a realm of
 *     its own until the workspace list reached the mirror — and the
 *     answers say so, where a person the server told nothing is known;
 *   - a workspace its server spoke for holds what the server said and
 *     nothing else;
 *   - a workspace no back end speaks for holds every act but those a
 *     grant alone gives;
 *   - a press that asks several acts is answered only where every one is
 *     held;
 *   - equal answers are equal keys, and a key reads back to its answers.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  type IdentitySnapshot,
  installIdentitySnapshot,
  WORKSPACE_ACTS,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { type HeldActs, heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import { A_READERS, A_RULE_EDITORS, OWN_WORKSPACE, SAID_ACTS_NOW, TEAM_WORKSPACE } from '../../helpers/said-acts';

let record: SyntheticIdentityRecord;

/** Operating the device confers neither: each is held only through a grant of its own. */
const A_GRANT_ALONE_GIVES: readonly WorkspaceAct[] = ['member:manage', 'workspace:share'];

function withNoListHandedIn(): IdentitySnapshot {
  return installIdentitySnapshot({ record, wras: [] });
}

function withTheTeamsServerSaying(acts: readonly WorkspaceAct[]): IdentitySnapshot {
  return installIdentitySnapshot({
    record,
    wras: [],
    saidActsByWorkspaceId: new Map([[TEAM_WORKSPACE, new Set(acts)]]),
  });
}

function answers(input: Parameters<typeof heldActsKey>[0]): HeldActs {
  return heldActsOfKey(heldActsKey(input));
}

const heldOf = (held: HeldActs): WorkspaceAct[] => WORKSPACE_ACTS.filter((act) => held.holds(act));

beforeEach(async () => {
  installBackingStorage();
  record = await ensureSyntheticIdentity({ hostKind: 'browser', now: SAID_ACTS_NOW });
});

afterEach(clearIdentitySnapshot);

describe('nothing is held while the answer is not known', () => {
  it.each([true, false])('before the mirror is filled (own realm: %s)', (ownRealm) => {
    const held = answers({ snapshot: null, ownRealm, workspaceId: TEAM_WORKSPACE });

    expect(heldOf(held)).toEqual([]);
    expect(held.known).toBe(false);
  });

  it.each([true, false])('while no workspace is shown (own realm: %s)', (ownRealm) => {
    const snapshot = withTheTeamsServerSaying(WORKSPACE_ACTS);

    const held = answers({ snapshot, ownRealm, workspaceId: null });

    expect(heldOf(held)).toEqual([]);
    expect(held.known).toBe(false);
  });

  it('on a page in a realm of its own until the workspace list reached the mirror', () => {
    const snapshot = withNoListHandedIn();

    const held = answers({ snapshot, ownRealm: true, workspaceId: TEAM_WORKSPACE });

    expect(heldOf(held)).toEqual([]);
    expect(held.known).toBe(false);
  });
});

describe('the answer known', () => {
  it.each([true, false])('holds what the server said and nothing else (own realm: %s)', (ownRealm) => {
    const snapshot = withTheTeamsServerSaying(A_RULE_EDITORS);

    const held = answers({ snapshot, ownRealm, workspaceId: TEAM_WORKSPACE });

    expect(heldOf(held)).toEqual(WORKSPACE_ACTS.filter((act) => A_RULE_EDITORS.includes(act)));
  });

  it('holds every act but those a grant alone gives, on a workspace no back end speaks for', () => {
    const snapshot = withTheTeamsServerSaying(A_READERS);

    expect(heldOf(answers({ snapshot, ownRealm: true, workspaceId: OWN_WORKSPACE }))).toEqual(
      WORKSPACE_ACTS.filter((act) => !A_GRANT_ALONE_GIVES.includes(act)),
    );
  });

  it('is known where the server said the person holds nothing, and is not the answer of a page that does not know', () => {
    const toldNothing = withTheTeamsServerSaying([]);

    const held = answers({ snapshot: toldNothing, ownRealm: true, workspaceId: TEAM_WORKSPACE });

    expect(heldOf(held)).toEqual([]);
    expect(held.known).toBe(true);
    expect(held.key).not.toBe(heldActsKey({ snapshot: null, ownRealm: true, workspaceId: TEAM_WORKSPACE }));
  });

  it('answers a press that asks several acts only where every one is held', () => {
    const snapshot = withTheTeamsServerSaying(['workspace:read', 'rule:create']);

    const held = answers({ snapshot, ownRealm: true, workspaceId: TEAM_WORKSPACE });

    expect(held.holdsEvery(['rule:create'])).toBe(true);
    expect(held.holdsEvery(['rule:create', 'rule:update'])).toBe(false);
    expect(held.holdsEvery([])).toBe(true);
  });
});

describe('the key', () => {
  it('is equal for equal answers, whatever else the mirror carries', () => {
    const one = heldActsKey({
      snapshot: withTheTeamsServerSaying(A_READERS),
      ownRealm: true,
      workspaceId: TEAM_WORKSPACE,
    });
    record = { ...record, org: { ...record.org, name: 'Work browser' } };
    const other = heldActsKey({
      snapshot: withTheTeamsServerSaying([...A_READERS]),
      ownRealm: true,
      workspaceId: TEAM_WORKSPACE,
    });

    expect(other).toBe(one);
  });

  it('differs when one answer differs', () => {
    const readers = heldActsKey({
      snapshot: withTheTeamsServerSaying(A_READERS),
      ownRealm: true,
      workspaceId: TEAM_WORKSPACE,
    });
    const editors = heldActsKey({
      snapshot: withTheTeamsServerSaying(A_RULE_EDITORS),
      ownRealm: true,
      workspaceId: TEAM_WORKSPACE,
    });

    expect(editors).not.toBe(readers);
  });

  it('reads back to the same answers and carries itself', () => {
    const key = heldActsKey({
      snapshot: withTheTeamsServerSaying(A_RULE_EDITORS),
      ownRealm: false,
      workspaceId: TEAM_WORKSPACE,
    });

    const held = heldActsOfKey(key);

    expect(held.key).toBe(key);
    expect(heldActsKey({ snapshot: null, ownRealm: false, workspaceId: null })).not.toBe(key);
    expect(heldOf(held)).toEqual(WORKSPACE_ACTS.filter((act) => A_RULE_EDITORS.includes(act)));
  });
});
