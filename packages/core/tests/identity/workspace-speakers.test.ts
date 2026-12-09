/**
 * Which back end speaks for a workspace: the one bound to the
 * workspace's Org, and nobody where no back end is bound to it.
 */

import { describe, expect, it } from 'vitest';
import { speakersOfWorkspaces } from '../../src/identity/workspace-speakers';

const TEAM_ORG = 'org-team';
const DESKTOP_ORG = 'org-desktop';
const HOME_ORG = 'org-home';
const TEAM_SERVER = 'backend-team';
const DESKTOP_APP = 'backend-desktop';

const BOUND = new Map([
  [TEAM_ORG, TEAM_SERVER],
  [DESKTOP_ORG, DESKTOP_APP],
]);

describe('the back end that speaks for a workspace', () => {
  it("is the one bound to the workspace's Org", () => {
    const speakers = speakersOfWorkspaces(
      new Map([
        ['ws-docs', TEAM_ORG],
        ['ws-api', TEAM_ORG],
        ['ws-desktop', DESKTOP_ORG],
      ]),
      BOUND,
    );

    expect([...speakers]).toEqual([
      ['ws-docs', TEAM_SERVER],
      ['ws-api', TEAM_SERVER],
      ['ws-desktop', DESKTOP_APP],
    ]);
  });

  it("is nobody for a workspace of the host's own Org — there the host speaks", () => {
    const speakers = speakersOfWorkspaces(
      new Map([
        ['ws-own', HOME_ORG],
        ['ws-docs', TEAM_ORG],
      ]),
      BOUND,
    );

    expect(speakers.has('ws-own')).toBe(false);
    expect([...speakers.keys()]).toEqual(['ws-docs']);
  });

  it('is nobody anywhere on a host that joined no back end', () => {
    expect(speakersOfWorkspaces(new Map([['ws-own', HOME_ORG]]), new Map()).size).toBe(0);
  });

  it('names no workspace the host does not hold', () => {
    expect(speakersOfWorkspaces(new Map(), BOUND).size).toBe(0);
  });
});
