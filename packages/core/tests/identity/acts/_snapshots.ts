/** Identity snapshots by what a person stands on — for the suites that ask the resolver by act. */

import type { IdentitySnapshot } from '../../../src/identity';
import type { OrgMembership, WorkspaceRoleAssignment } from '../../../src/types';

export const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';

const USER_ID = '01900000-aaaa-7000-8000-000000000aaa';
const ORG_ID = '01900000-aaaa-7000-8000-000000000bbb';
const PRINCIPAL_ID = '01900000-aaaa-7000-8000-000000000ccc';

export interface Standing {
  /** The host's own operator. */
  operator?: boolean;
  /** The role of the person's grant on {@link WORKSPACE}, as stored — a name this build knows or not. */
  grant?: string;
  primaryRole?: OrgMembership['primaryRole'];
  functionalRoles?: readonly string[];
  principalKind?: string;
  /** {@link WORKSPACE} resolves internal. */
  internal?: boolean;
}

/** A grant as it comes back from storage, whichever build wrote its role. */
function storedGrant(role: string): WorkspaceRoleAssignment {
  return JSON.parse(
    JSON.stringify({
      id: '01900000-bbbb-7000-8000-000000000001',
      principalId: PRINCIPAL_ID,
      workspaceId: WORKSPACE,
      role,
    }),
  );
}

export function snapshotOf(standing: Standing = {}): IdentitySnapshot {
  return {
    user: { id: USER_ID, displayName: 'John Doe', homeOrgId: ORG_ID, isStandalone: false },
    principal: { id: PRINCIPAL_ID, userId: USER_ID, orgId: ORG_ID },
    membership: {
      id: '01900000-aaaa-7000-8000-000000000ddd',
      userId: USER_ID,
      orgId: ORG_ID,
      primaryRole: standing.primaryRole ?? (standing.operator ? 'owner' : 'member'),
      functionalRoles: [...(standing.functionalRoles ?? [])],
    },
    ...(standing.operator
      ? { localAdmin: { id: '01900000-aaaa-7000-8000-000000000eee', userId: USER_ID, isLocal: true } }
      : {}),
    wraByWorkspaceId: new Map(standing.grant !== undefined ? [[WORKSPACE, storedGrant(standing.grant)]] : []),
    orgs: new Map([[ORG_ID, { id: ORG_ID, name: 'openheaders.io', hostKind: 'daemon', isPrivate: false }]]),
    ...(standing.principalKind !== undefined ? { principalKind: standing.principalKind } : {}),
    ...(standing.internal ? { internalReadWorkspaceIds: new Set([WORKSPACE]) } : {}),
  };
}
