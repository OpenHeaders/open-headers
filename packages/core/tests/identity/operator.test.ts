import { describe, expect, it } from 'vitest';
import { DAEMON_ADMIN_FUNCTIONAL_ROLE, hasCapability, isOperator } from '../../src/identity';
import { type Standing, snapshotOf } from './acts/_snapshots';

const THE_OPERATOR: readonly Standing[] = [{ operator: true }, { operator: true, grant: 'owner' }];

const MADE_BY_A_ROLE: readonly Standing[] = [
  {},
  { grant: 'owner' },
  { grant: 'editor' },
  { primaryRole: 'owner' },
  { primaryRole: 'admin' },
  { functionalRoles: [DAEMON_ADMIN_FUNCTIONAL_ROLE] },
  { principalKind: 'service' },
  { internal: true },
];

describe('is this the operator', () => {
  it("is the host's own operator, with a grant of its own or with none", () => {
    for (const standing of THE_OPERATOR) {
      expect(isOperator(snapshotOf(standing)), JSON.stringify(standing)).toBe(true);
    }
  });

  it('is nobody a role makes — an owner of the workspace, of the directory, an admin of the server', () => {
    for (const standing of MADE_BY_A_ROLE) {
      expect(isOperator(snapshotOf(standing)), JSON.stringify(standing)).toBe(false);
    }
  });

  it("answers as the operator's capability decides", () => {
    for (const standing of [...THE_OPERATOR, ...MADE_BY_A_ROLE]) {
      const snapshot = snapshotOf(standing);
      expect(isOperator(snapshot), JSON.stringify(standing)).toBe(hasCapability(snapshot, 'daemon.operator').allow);
    }
  });
});
