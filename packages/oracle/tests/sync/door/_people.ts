/**
 * Test fixture — who stands at the door, and what they write: a person
 * by what they hold on the one workspace, and the writes the door's
 * suites send.
 */

import type { IdentitySnapshot, PriorOfWrite } from '@openheaders/core/identity';
import {
  EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  LAYOUT_STATE_ENTITY_TYPE,
  type MutationBody,
  type MutationEnvelope,
  PEOPLE_ENTITY_TYPE,
  PEOPLE_ID,
  PEOPLE_ROWS_PATH,
  RULE_ENTITY_TYPE,
} from '@openheaders/core/sync';

export const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
export const OTHER_WORKSPACE = '01900000-aaaa-7000-8000-000000000002';
export const JOHN_DOE = '01900000-aaaa-7000-8000-000000000aaa';
const ORG_ID = '01900000-aaaa-7000-8000-000000000bbb';
const PRINCIPAL_ID = '01900000-aaaa-7000-8000-000000000ccc';

export function snapshotOf(standing: { operator?: boolean; grant?: 'owner' | 'editor' | 'viewer' }): IdentitySnapshot {
  return {
    user: { id: JOHN_DOE, displayName: 'John Doe', homeOrgId: ORG_ID, isStandalone: false },
    principal: { id: PRINCIPAL_ID, userId: JOHN_DOE, orgId: ORG_ID },
    membership: {
      id: '01900000-aaaa-7000-8000-000000000ddd',
      userId: JOHN_DOE,
      orgId: ORG_ID,
      primaryRole: 'member',
      functionalRoles: [],
    },
    ...(standing.operator
      ? { localAdmin: { id: '01900000-aaaa-7000-8000-000000000eee', userId: JOHN_DOE, isLocal: true } }
      : {}),
    wraByWorkspaceId: new Map(
      standing.grant !== undefined
        ? [
            [
              WORKSPACE,
              {
                id: '01900000-bbbb-7000-8000-000000000001',
                principalId: PRINCIPAL_ID,
                workspaceId: WORKSPACE,
                role: standing.grant,
              },
            ],
          ]
        : [],
    ),
    orgs: new Map([[ORG_ID, { id: ORG_ID, name: 'openheaders.io', hostKind: 'daemon', isPrivate: false }]]),
  };
}

export const OPERATOR = snapshotOf({ operator: true });
export const OWNER = snapshotOf({ grant: 'owner' });
export const EDITOR = snapshotOf({ grant: 'editor' });
export const VIEWER = snapshotOf({ grant: 'viewer' });

export const NOTHING_HELD: PriorOfWrite = { setMember: () => undefined };

let nextMutation = 0;
export function write(scope: string, body: MutationBody): MutationEnvelope {
  return {
    mutationId: `mutation-${nextMutation++}`,
    hlc: { physicalMs: 1_000 + nextMutation, logical: 0, nodeId: 'node-page' },
    origin: { surfaceId: 'workbench', deviceId: 'device-page' },
    workspaceId: scope,
    orgId: ORG_ID,
    mutatorVersion: 1,
    body,
  };
}

export const aRuleWrite = () =>
  write(WORKSPACE, { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule0001', path: 'name', value: 'Renamed' });
export const aLayoutWrite = () =>
  write(WORKSPACE, { kind: 'setField', type: LAYOUT_STATE_ENTITY_TYPE, id: 'layout', path: 'sidebar', value: 240 });
export const aPeopleWrite = () =>
  write(WORKSPACE, {
    kind: 'addToSet',
    type: PEOPLE_ENTITY_TYPE,
    id: PEOPLE_ID,
    path: PEOPLE_ROWS_PATH,
    itemId: JOHN_DOE,
    item: { id: JOHN_DOE, name: 'John Doe', kind: 'user' },
  });
export const theSlotOf = (workspaceId: string) =>
  write(EXTENSION_WORKSPACE_GLOBAL_SCOPE, {
    kind: 'addToSet',
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    path: EXTENSION_WORKSPACES_SET_PATH,
    itemId: workspaceId,
    item: { id: workspaceId },
  });
export const theDeleteOf = (workspaceId: string) =>
  write(EXTENSION_WORKSPACE_GLOBAL_SCOPE, {
    kind: 'removeFromSet',
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    path: EXTENSION_WORKSPACES_SET_PATH,
    itemId: workspaceId,
  });
export const theActivePointer = () =>
  write(EXTENSION_WORKSPACE_GLOBAL_SCOPE, {
    kind: 'setField',
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    path: EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
    value: WORKSPACE,
  });
