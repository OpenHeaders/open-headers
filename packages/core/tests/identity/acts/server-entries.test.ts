/**
 * An Org's entry in the one record: the back end bound to the Org is
 * the one voice for its server, silence reads as every act of a server,
 * and an Org no back end is bound to has no entry.
 */

import { describe, expect, it } from 'vitest';
import { KNOWN_ACTS } from '../../../src/identity/acts/fact';
import type { KeptActs } from '../../../src/identity/acts/kept';
import { SERVER_ACTS } from '../../../src/identity/acts/names';
import { serverEntriesOf } from '../../../src/identity/acts/server-entries';

const TEAM_ORG = 'org-team';
const DESKTOP_ORG = 'org-desktop';
const HOME_ORG = 'org-home';
const TEAM_SERVER = 'backend-team';
const DESKTOP_APP = 'backend-desktop';

const BOUND = new Map([
  [TEAM_ORG, TEAM_SERVER],
  [DESKTOP_ORG, DESKTOP_APP],
]);

/** A server's kept word: the acts of its own it said the person holds. */
function word(server: readonly string[]): KeptActs {
  return { known: KNOWN_ACTS, server, lists: [], workspaces: {} };
}

describe("an Org's entry", () => {
  it('is what the back end bound to the Org said of its server', () => {
    const entries = serverEntriesOf({
      backendOfOrg: BOUND,
      keptByBackend: { [TEAM_SERVER]: word(['workspace:create']), [DESKTOP_APP]: word([...SERVER_ACTS]) },
    });

    expect([...(entries.get(TEAM_ORG) ?? [])]).toEqual(['workspace:create']);
    expect([...(entries.get(DESKTOP_ORG) ?? [])]).toEqual([...SERVER_ACTS]);
  });

  it('holds nothing where the back end told and named no act of its server', () => {
    const entries = serverEntriesOf({ backendOfOrg: BOUND, keptByBackend: { [TEAM_SERVER]: word([]) } });

    expect(entries.has(TEAM_ORG)).toBe(true);
    expect([...(entries.get(TEAM_ORG) ?? SERVER_ACTS)]).toEqual([]);
  });

  it('is every act of a server where the back end never told', () => {
    const entries = serverEntriesOf({ backendOfOrg: BOUND, keptByBackend: {} });

    expect([...(entries.get(TEAM_ORG) ?? [])]).toEqual([...SERVER_ACTS]);
  });

  it('is absent for an Org no back end is bound to, whatever a word says', () => {
    const entries = serverEntriesOf({
      backendOfOrg: BOUND,
      keptByBackend: { [TEAM_SERVER]: word(['workspace:create']) },
    });

    expect(entries.has(HOME_ORG)).toBe(false);
    expect([...entries.keys()]).toEqual([TEAM_ORG, DESKTOP_ORG]);
  });

  it('hears only the back end bound to the Org', () => {
    const entries = serverEntriesOf({
      backendOfOrg: new Map([[TEAM_ORG, TEAM_SERVER]]),
      keptByBackend: { [TEAM_SERVER]: word([]), [DESKTOP_APP]: word([...SERVER_ACTS]) },
    });

    expect([...(entries.get(TEAM_ORG) ?? SERVER_ACTS)]).toEqual([]);
    expect(entries.size).toBe(1);
  });

  it('leaves aside a name this build does not know', () => {
    const entries = serverEntriesOf({
      backendOfOrg: BOUND,
      keptByBackend: { [TEAM_SERVER]: word(['workspace:create', 'server:restart']) },
    });

    expect([...(entries.get(TEAM_ORG) ?? [])]).toEqual(['workspace:create']);
  });
});
