/**
 * Test fixture — the host's own person, signed in: the machine's own
 * operator, who may write everything. A suite that applies a person's
 * write through a real service seats them first, as a host does before
 * any page opens: the door refuses a write that is nobody's.
 *
 * A suite that re-imports its modules a case hands in the registry it
 * re-imported, so the person is seated where its service reads them.
 */

import { clearIdentitySnapshot, installIdentitySnapshot } from '@openheaders/core/identity';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';

const SIGNED_IN_AT = '2026-12-08T00:00:00.000Z';
const USER_ID = '01900000-0000-7000-8000-000000000010';
const ORG_ID = 'org-test';

const THE_HOSTS_OWN_PERSON: SyntheticIdentityRecord = {
  user: { id: USER_ID, displayName: 'John Doe', homeOrgId: ORG_ID, isStandalone: true },
  org: { id: ORG_ID, name: 'openheaders.io', hostKind: 'browser', isPrivate: true },
  userIdentity: {
    id: '01900000-0000-7000-8000-000000000013',
    userId: USER_ID,
    kind: 'local',
    value: null,
    isPrimary: true,
    verifiedAt: SIGNED_IN_AT,
  },
  session: {
    id: '01900000-0000-7000-8000-000000000014',
    userId: USER_ID,
    source: 'local',
    createdAt: SIGNED_IN_AT,
    revokedAt: null,
  },
  membership: {
    id: '01900000-0000-7000-8000-000000000012',
    userId: USER_ID,
    orgId: ORG_ID,
    primaryRole: 'owner',
    functionalRoles: [],
  },
  principal: { id: '01900000-0000-7000-8000-000000000011', userId: USER_ID, orgId: ORG_ID },
  localAdmin: { id: '01900000-0000-7000-8000-000000000015', userId: USER_ID, isLocal: true },
};

export function signInTheHostsOwnPerson(install: typeof installIdentitySnapshot = installIdentitySnapshot): void {
  install({ record: THE_HOSTS_OWN_PERSON, wras: [] });
}

export function signOut(): void {
  clearIdentitySnapshot();
}
