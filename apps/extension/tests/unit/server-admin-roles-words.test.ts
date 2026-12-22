/**
 * The things and the words of the Roles and permissions pane: every act
 * of the table sits in one thing, and reads as plain words — never as
 * its name.
 */

import { SERVER_ACTS, WORKSPACE_ACTS } from '@openheaders/core/identity';
import {
  SERVER_THINGS,
  serverActsOf,
  WORKSPACE_THINGS,
  workspaceActsOf,
} from '@openheaders/ui/workbench/components/server-admin/roles/role-things';
import {
  ACT_VERB,
  SERVER_THING_NAME,
  WORKSPACE_THING_NAME,
} from '@openheaders/ui/workbench/components/server-admin/roles/role-words';
import { translateEnglish } from '@openheaders/ui/workbench/settings/localize';
import { describe, expect, it } from 'vitest';

describe('the things of the Roles and permissions pane', () => {
  it("holds every act of a workspace in one thing, a thing's acts in the table's order", () => {
    const listed = WORKSPACE_THINGS.flatMap(workspaceActsOf);
    expect(listed).toHaveLength(WORKSPACE_ACTS.length);
    expect([...listed].sort()).toEqual([...WORKSPACE_ACTS].sort());
    expect(workspaceActsOf('workflow')).toEqual([
      'workflow:create',
      'workflow:update',
      'workflow:delete',
      'workflow:run',
      'workflow:stop',
      'workflow:pause',
    ]);
  });

  it("holds every act of the server in one thing, apart from the workspace's of the same first word", () => {
    const listed = SERVER_THINGS.flatMap(serverActsOf);
    expect(listed).toHaveLength(SERVER_ACTS.length);
    expect([...listed].sort()).toEqual([...SERVER_ACTS].sort());
    expect(serverActsOf('workspace')).toEqual(['workspace:create', 'workspace:administer']);
    expect(workspaceActsOf('workspace')).not.toContain('workspace:create');
  });

  it('names the things in the order the page has them', () => {
    expect(WORKSPACE_THINGS.map((thing) => translateEnglish(WORKSPACE_THING_NAME[thing]))).toEqual([
      'Workspace',
      'Rules',
      'Requests',
      'Templates',
      'Environments',
      'Workflows',
      'Mocks',
      'Specs',
      'Files',
      'Scripts',
      'Certificates',
      'Activity',
      'Cookies',
      'Members',
      'Git',
    ]);
    expect(SERVER_THINGS.map((thing) => translateEnglish(SERVER_THING_NAME[thing]))).toEqual([
      'People',
      'Tokens',
      'Reports',
      'License',
      'Command line',
      'Server',
      'Workspaces',
    ]);
  });
});

describe('the words of an act', () => {
  it.each([...WORKSPACE_ACTS, ...SERVER_ACTS])('%s reads as plain words', (act) => {
    const verb = translateEnglish(ACT_VERB[act]);
    expect(verb).not.toBe(ACT_VERB[act]);
    expect(verb).not.toContain(':');
    expect(verb).toBe(verb.toLowerCase());
  });

  it('says what the act does with its thing', () => {
    expect(translateEnglish(ACT_VERB['workspace:read'])).toBe('see everything in it');
    expect(translateEnglish(ACT_VERB['workspace:update'])).toBe('rename, recolor, move');
    expect(translateEnglish(ACT_VERB['request:run'])).toBe('send');
    expect(translateEnglish(ACT_VERB['mock:calls'])).toBe('open calls');
    expect(translateEnglish(ACT_VERB['git:sync'])).toBe('pull, push, branches');
    expect(translateEnglish(ACT_VERB['member:manage'])).toBe('add, change, remove');
    expect(translateEnglish(ACT_VERB['workspace:create'])).toBe('create');
  });
});
