/**
 * A workspace's entry in the one record: the back end bound to the
 * workspace's Org is its one voice, silence reads as every act, and a
 * workspace no back end speaks for has no entry.
 */

import { describe, expect, it } from 'vitest';
import { KNOWN_ACTS } from '../../../src/identity/acts/fact';
import type { KeptActs } from '../../../src/identity/acts/kept';
import { WORKSPACE_ACTS } from '../../../src/identity/acts/names';
import { WORKSPACE_ACTS_BY_ROLE } from '../../../src/identity/acts/table';
import { workspaceEntriesOf } from '../../../src/identity/acts/workspace-entries';

const TEAM_ORG = 'org-team';
const DESKTOP_ORG = 'org-desktop';
const HOME_ORG = 'org-home';
const TEAM_SERVER = 'backend-team';
const DESKTOP_APP = 'backend-desktop';

const BOUND = new Map([
  [TEAM_ORG, TEAM_SERVER],
  [DESKTOP_ORG, DESKTOP_APP],
]);

const A_VIEWERS = WORKSPACE_ACTS.filter((act) => WORKSPACE_ACTS_BY_ROLE.viewer.has(act));
const AN_EDITORS = WORKSPACE_ACTS.filter((act) => WORKSPACE_ACTS_BY_ROLE.editor.has(act));

/** A server's kept word: each workspace it names with the acts held there. */
function word(held: Record<string, readonly string[]>): KeptActs {
  return {
    known: KNOWN_ACTS,
    server: [],
    lists: Object.values(held),
    workspaces: Object.fromEntries(Object.keys(held).map((workspaceId, place) => [workspaceId, place])),
  };
}

describe("a workspace's entry", () => {
  it("is what the back end bound to the workspace's Org said", () => {
    const entries = workspaceEntriesOf({
      orgOfWorkspace: new Map([
        ['ws-docs', TEAM_ORG],
        ['ws-api', TEAM_ORG],
      ]),
      backendOfOrg: BOUND,
      keptByBackend: { [TEAM_SERVER]: word({ 'ws-docs': A_VIEWERS, 'ws-api': AN_EDITORS }) },
    });

    expect([...(entries.get('ws-docs') ?? [])]).toEqual(A_VIEWERS);
    expect([...(entries.get('ws-api') ?? [])]).toEqual(AN_EDITORS);
  });

  it('is every act where the back end told and its word does not name the workspace', () => {
    const entries = workspaceEntriesOf({
      orgOfWorkspace: new Map([['ws-just-made', TEAM_ORG]]),
      backendOfOrg: BOUND,
      keptByBackend: { [TEAM_SERVER]: word({ 'ws-docs': A_VIEWERS }) },
    });

    expect([...(entries.get('ws-just-made') ?? [])]).toEqual([...WORKSPACE_ACTS]);
  });

  it('is every act where the back end never told', () => {
    const entries = workspaceEntriesOf({
      orgOfWorkspace: new Map([['ws-docs', TEAM_ORG]]),
      backendOfOrg: BOUND,
      keptByBackend: {},
    });

    expect([...(entries.get('ws-docs') ?? [])]).toEqual([...WORKSPACE_ACTS]);
  });

  it('is absent for a workspace whose Org no back end is bound to, whatever a word says of it', () => {
    const entries = workspaceEntriesOf({
      orgOfWorkspace: new Map([['ws-own', HOME_ORG]]),
      backendOfOrg: BOUND,
      keptByBackend: { [TEAM_SERVER]: word({ 'ws-own': A_VIEWERS }) },
    });

    expect(entries.has('ws-own')).toBe(false);
    expect(entries.size).toBe(0);
  });

  it("hears only the back end bound to the workspace's Org where two name it", () => {
    const entries = workspaceEntriesOf({
      orgOfWorkspace: new Map([
        ['ws-docs', TEAM_ORG],
        ['ws-desktop', DESKTOP_ORG],
      ]),
      backendOfOrg: BOUND,
      keptByBackend: {
        [TEAM_SERVER]: word({ 'ws-docs': A_VIEWERS, 'ws-desktop': A_VIEWERS }),
        [DESKTOP_APP]: word({ 'ws-docs': [...WORKSPACE_ACTS], 'ws-desktop': [...WORKSPACE_ACTS] }),
      },
    });

    expect([...(entries.get('ws-docs') ?? [])]).toEqual(A_VIEWERS);
    expect([...(entries.get('ws-desktop') ?? [])]).toEqual([...WORKSPACE_ACTS]);
  });

  it('leaves aside a name this build does not know', () => {
    const entries = workspaceEntriesOf({
      orgOfWorkspace: new Map([['ws-docs', TEAM_ORG]]),
      backendOfOrg: BOUND,
      keptByBackend: { [TEAM_SERVER]: word({ 'ws-docs': ['workspace:read', 'report:read'] }) },
    });

    expect([...(entries.get('ws-docs') ?? [])]).toEqual(['workspace:read']);
  });

  it("reads a back end's word once, so workspaces on one footing share one set", () => {
    const sameFooting: KeptActs = {
      known: KNOWN_ACTS,
      server: [],
      lists: [A_VIEWERS],
      workspaces: { 'ws-docs': 0, 'ws-api': 0 },
    };
    const entries = workspaceEntriesOf({
      orgOfWorkspace: new Map([
        ['ws-docs', TEAM_ORG],
        ['ws-api', TEAM_ORG],
      ]),
      backendOfOrg: BOUND,
      keptByBackend: { [TEAM_SERVER]: sameFooting },
    });

    expect(entries.get('ws-docs')).toBeDefined();
    expect(entries.get('ws-docs')).toBe(entries.get('ws-api'));
  });
});
