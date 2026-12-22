/**
 * The Roles and permissions pane's "By role" view as data: a card a
 * role. A workspace's roles each hold every act of the one before, so a
 * card says only what its role adds; a server's two stand apart, each
 * card saying everything its role does.
 */

import { DAEMON_ADMIN_FUNCTIONAL_ROLE, WORKSPACE_CREATE_FUNCTIONAL_ROLE } from '@openheaders/core/identity';
import {
  type RoleCard,
  SERVER_ROLE_CARDS,
  WORKSPACE_ROLE_CARDS,
} from '@openheaders/ui/workbench/components/server-admin/roles/roles-by-role';
import { WORKSPACE_ROLES_SUMMARY } from '@openheaders/ui/workbench/components/server-admin/roles/roles-summary';
import { verbList } from '@openheaders/ui/workbench/components/server-admin/roles/verb-list';
import { translateEnglish } from '@openheaders/ui/workbench/settings/localize';
import { describe, expect, it } from 'vitest';

function cardOf(cards: readonly RoleCard[], id: string): RoleCard {
  const card = cards.find((candidate) => candidate.id === id);
  if (!card) throw new Error(`no card for ${id}`);
  return card;
}

/** A card's lines as the page reads them: the thing, then what the role does with it. */
const linesOf = (card: RoleCard): string[] =>
  card.lines.map(
    (line) =>
      `${translateEnglish(line.nameKey)}: ${verbList(
        line.verbs.map((verb) => translateEnglish(verb)),
        'en',
      )}`,
  );

const sentenceOf = (card: RoleCard): string | null =>
  card.buildsOnKey === null ? null : translateEnglish(card.buildsOnKey);

describe('a card a role of a workspace', () => {
  it('has the three roles, from the one that holds least', () => {
    expect(WORKSPACE_ROLE_CARDS.map((card) => card.id)).toEqual(['viewer', 'editor', 'owner']);
    expect(WORKSPACE_ROLE_CARDS.map((card) => translateEnglish(card.nameKey))).toEqual(['Viewer', 'Editor', 'Owner']);
  });

  it('says everything a viewer does, with no sentence over it', () => {
    const viewer = cardOf(WORKSPACE_ROLE_CARDS, 'viewer');
    expect(sentenceOf(viewer)).toBeNull();
    expect(linesOf(viewer)).toEqual([
      'Workspace: See everything in it',
      'Activity: See',
      'Cookies: See',
      'Members: See',
      'Git: See history',
    ]);
  });

  it('says what an editor adds to a viewer, under a sentence that names the viewer', () => {
    const editor = cardOf(WORKSPACE_ROLE_CARDS, 'editor');
    expect(sentenceOf(editor)).toBe('Everything a Viewer may, and:');
    expect(linesOf(editor)).toEqual([
      'Workspace: Rename, recolor, move',
      'Rules: Create, edit, delete, pause',
      'Requests: Create, edit, delete, send',
      'Templates: Create, edit, delete',
      'Environments: Create, edit, delete',
      'Workflows: Create, edit, delete, run, stop, pause',
      'Mocks: Create, edit, delete, run, open calls',
      'Specs: Create, edit, delete',
      'Files: Create, edit, delete',
      'Scripts: Create, edit, delete',
      'Certificates: Change',
      'Activity: Mark as read, revert',
      'Cookies: Clear',
      'Git: Commit, pull, push, branches',
    ]);
  });

  it('says what an owner adds to an editor, under a sentence that names the editor', () => {
    const owner = cardOf(WORKSPACE_ROLE_CARDS, 'owner');
    expect(sentenceOf(owner)).toBe('Everything an Editor may, and:');
    expect(linesOf(owner)).toEqual([
      'Workspace: Delete, change who sees it, publish a link',
      'Members: Add, change, remove',
      'Git: Set up',
    ]);
  });

  it('says every act once across the three cards: no verb of a role is said again by the next', () => {
    const said = WORKSPACE_ROLE_CARDS.flatMap((card) => card.lines.flatMap((line) => line.verbs)).length;
    const held = WORKSPACE_ROLES_SUMMARY.columns.at(-1)?.acts.size;
    expect(said).toBe(held);
  });
});

describe('a card a role of a server', () => {
  it('says everything each of the two roles does, with no sentence: neither builds on the other', () => {
    expect(SERVER_ROLE_CARDS.map((card) => card.id)).toEqual([
      WORKSPACE_CREATE_FUNCTIONAL_ROLE,
      DAEMON_ADMIN_FUNCTIONAL_ROLE,
    ]);
    expect(SERVER_ROLE_CARDS.map(sentenceOf)).toEqual([null, null]);
    expect(linesOf(cardOf(SERVER_ROLE_CARDS, WORKSPACE_CREATE_FUNCTIONAL_ROLE))).toEqual(['Workspaces: Create']);
    expect(linesOf(cardOf(SERVER_ROLE_CARDS, DAEMON_ADMIN_FUNCTIONAL_ROLE))).toEqual([
      'People: See, add, change, deactivate',
      'Tokens: See, create, revoke',
      'Reports: See',
      'License: See, change',
      'Command line: Set up access',
      'Server: See settings, change settings',
      'Workspaces: Administer',
    ]);
  });
});
