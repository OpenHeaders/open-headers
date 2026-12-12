/**
 * Whether a "Not accepted" entry may be applied again, as the page
 * reads it. Pins:
 *   - the acts are the ones the door asks of the entry's own writes: a
 *     thing's update, its create, its delete, its finer act for a
 *     switch, and every one of them where the writes ask several;
 *   - a file a write names is read as new, so an upload asks the create;
 *   - a write no role is asked for is held by everyone, and one that is
 *     the server's alone by no one;
 *   - the workspace list's entry is never applied again, but a
 *     workspace's removal: held by who holds the delete of that
 *     workspace, whatever the list's writes kept before it ask, and left
 *     out of Apply all;
 *   - the head says read-only where no row may be applied, editable
 *     again where each may, and nothing in between.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  FILES_ENTITY_TYPE,
  FILES_ID,
  FILES_REFS_PATH,
  LAYOUT_STATE_ENTITY_TYPE,
  type MutationBody,
  type NotAcceptedEntry,
  PEOPLE_ENTITY_TYPE,
  PEOPLE_ID,
  REQUEST_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import {
  applyAgainStanding,
  applyAllTakes,
  workspaceStandingSaid,
} from '@openheaders/ui/workbench/components/panels/not-accepted/apply-again-standing';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';

const WS = 'ws-1';
let minted = 0;

function kept(itemType: string, itemId: string, bodies: MutationBody[], scope = WS): NotAcceptedEntry {
  return {
    itemType,
    itemId,
    writes: bodies.map((body) => ({
      mutationId: `m-${minted++}`,
      hlc: { physicalMs: 1_000 + minted, logical: 0, nodeId: 'workbench-john' },
      origin: { surfaceId: 'workbench', deviceId: 'device-john' },
      workspaceId: scope,
      orgId: 'org-test',
      mutatorVersion: 1,
      body,
    })),
    refusedAt: 1_800_000_000_000,
  };
}

const RENAMED = kept(REQUEST_ENTITY_TYPE, 'req-login', [
  { kind: 'setField', type: REQUEST_ENTITY_TYPE, id: 'req-login', path: 'name', value: 'Sign in' },
]);
const MADE = kept(REQUEST_ENTITY_TYPE, 'req-invite', [
  { kind: 'create', type: REQUEST_ENTITY_TYPE, id: 'req-invite', payload: {} },
  { kind: 'setField', type: REQUEST_ENTITY_TYPE, id: 'req-invite', path: 'name', value: 'Invite' },
]);
const SWITCHED_OFF_THEN_DELETED = kept(RULE_ENTITY_TYPE, 'rule-team-header', [
  { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule-team-header', path: 'enabled', value: false },
  { kind: 'delete', type: RULE_ENTITY_TYPE, id: 'rule-team-header' },
]);
const UPLOADED = kept(FILES_ENTITY_TYPE, FILES_ID, [
  { kind: 'addToSet', type: FILES_ENTITY_TYPE, id: FILES_ID, path: FILES_REFS_PATH, itemId: 'file-1', item: {} },
]);
const LAYOUT = kept(LAYOUT_STATE_ENTITY_TYPE, 'layout', [
  { kind: 'setField', type: LAYOUT_STATE_ENTITY_TYPE, id: 'layout', path: 'sidebar', value: 240 },
]);
const PEOPLE = kept(PEOPLE_ENTITY_TYPE, PEOPLE_ID, [
  { kind: 'setField', type: PEOPLE_ENTITY_TYPE, id: PEOPLE_ID, path: 'rows', value: [] },
]);
const MOVED_IN_THE_LIST: MutationBody = {
  kind: 'moveBefore',
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId: WS,
  orderKey: 'a1',
};
const TAKEN_OFF_THE_LIST: MutationBody = {
  kind: 'removeFromSet',
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId: WS,
};
const ofTheWorkspaceList = (...bodies: MutationBody[]): NotAcceptedEntry =>
  kept(EXTENSION_WORKSPACE_ENTITY_TYPE, WS, bodies, EXTENSION_WORKSPACE_GLOBAL_SCOPE);

const WORKSPACE_MOVED = ofTheWorkspaceList(MOVED_IN_THE_LIST);
const WORKSPACE_REMOVED = ofTheWorkspaceList(TAKEN_OFF_THE_LIST);
const WORKSPACE_MOVED_THEN_REMOVED = ofTheWorkspaceList(MOVED_IN_THE_LIST, TAKEN_OFF_THE_LIST);

describe("an entry's standing", () => {
  it('is held by a person who holds every act its writes ask, and by no one who holds fewer', () => {
    expect(applyAgainStanding(aPersonWhoHolds(['request:update']), RENAMED)).toBe('held');
    expect(applyAgainStanding(aPersonWhoHolds(['request:create']), RENAMED)).toBe('not-held');

    expect(applyAgainStanding(aPersonWhoHolds(['request:create', 'request:update']), MADE)).toBe('held');
    expect(applyAgainStanding(aPersonWhoHolds(['request:create']), MADE)).toBe('not-held');
    expect(applyAgainStanding(aPersonWhoHolds(['request:update']), MADE)).toBe('not-held');

    expect(applyAgainStanding(aPersonWhoHolds(['rule:pause', 'rule:delete']), SWITCHED_OFF_THEN_DELETED)).toBe('held');
    expect(applyAgainStanding(aPersonWhoHolds(['rule:update', 'rule:delete']), SWITCHED_OFF_THEN_DELETED)).toBe(
      'not-held',
    );
  });

  it('is not held by a person who only reads, for any change a role is asked for', () => {
    for (const entry of [RENAMED, MADE, SWITCHED_OFF_THEN_DELETED, UPLOADED]) {
      expect(applyAgainStanding(A_PERSON_WHO_ONLY_READS, entry), entry.itemId).toBe('not-held');
      expect(applyAgainStanding(A_PERSON_WHO_HOLDS_EVERYTHING, entry), entry.itemId).toBe('held');
    }
  });

  it('reads a file a write names as new: an upload asks the create', () => {
    expect(applyAgainStanding(aPersonWhoHolds(['file:create']), UPLOADED)).toBe('held');
    expect(applyAgainStanding(aPersonWhoHolds(['file:update']), UPLOADED)).toBe('not-held');
  });

  it("is held by everyone for a write no role is asked for, and by no one for the server's own record", () => {
    expect(applyAgainStanding(A_PERSON_WHO_ONLY_READS, LAYOUT)).toBe('held');
    expect(applyAgainStanding(A_PERSON_WHO_HOLDS_EVERYTHING, PEOPLE)).toBe('not-held');
  });

  it("is none for the workspace list's entry, whoever the person is", () => {
    expect(applyAgainStanding(A_PERSON_WHO_HOLDS_EVERYTHING, WORKSPACE_MOVED)).toBe('none');
    expect(applyAgainStanding(A_PERSON_WHO_ONLY_READS, WORKSPACE_MOVED)).toBe('none');
  });

  it("is held, for a workspace's removal, by a person who holds the delete of that workspace", () => {
    expect(applyAgainStanding(aPersonWhoHolds(['workspace:delete']), WORKSPACE_REMOVED)).toBe('held');
    expect(applyAgainStanding(aPersonWhoHolds(['workspace:update']), WORKSPACE_REMOVED)).toBe('not-held');
    expect(applyAgainStanding(A_PERSON_WHO_ONLY_READS, WORKSPACE_REMOVED)).toBe('not-held');
  });

  it("asks the removal's act alone where the list's writes kept before it ask others", () => {
    expect(applyAgainStanding(aPersonWhoHolds(['workspace:delete']), WORKSPACE_MOVED_THEN_REMOVED)).toBe('held');
    expect(applyAgainStanding(aPersonWhoHolds(['workspace:update']), WORKSPACE_MOVED_THEN_REMOVED)).toBe('not-held');
  });
});

describe('what Apply all takes', () => {
  it("is every entry but a workspace's removal, whose press asks first", () => {
    for (const entry of [RENAMED, MADE, SWITCHED_OFF_THEN_DELETED, UPLOADED, WORKSPACE_MOVED]) {
      expect(applyAllTakes(entry), entry.itemId).toBe(true);
    }
    expect(applyAllTakes(WORKSPACE_REMOVED)).toBe(false);
    expect(applyAllTakes(WORKSPACE_MOVED_THEN_REMOVED)).toBe(false);
  });
});

describe('what the head says of the workspace', () => {
  it('is read-only where no row may be applied again', () => {
    expect(workspaceStandingSaid(['not-held', 'not-held'])).toBe('read-only');
    expect(workspaceStandingSaid(['not-held', 'none'])).toBe('read-only');
  });

  it('is editable again where each row may be', () => {
    expect(workspaceStandingSaid(['held', 'held'])).toBe('can-edit-again');
    expect(workspaceStandingSaid(['none', 'held'])).toBe('can-edit-again');
  });

  it('is nothing where the rows differ, where none could be applied, and where there is none', () => {
    expect(workspaceStandingSaid(['held', 'not-held'])).toBeNull();
    expect(workspaceStandingSaid(['none', 'none'])).toBeNull();
    expect(workspaceStandingSaid([])).toBeNull();
  });
});
