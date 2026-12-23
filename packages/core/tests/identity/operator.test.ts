import { describe, expect, it } from 'vitest';
import {
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  hasAct,
  hasCapability,
  type IdentitySnapshot,
  isOperator,
  isOwnDeviceFor,
  workspaceActsOfRole,
} from '../../src/identity';
import { type Standing, snapshotOf, WORKSPACE } from './acts/_snapshots';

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

/** The standing with what a back end said the person holds on {@link WORKSPACE}, as a role's acts. */
function saidToBe(role: string, standing: Standing): IdentitySnapshot {
  return { ...snapshotOf(standing), saidActsByWorkspaceId: new Map([[WORKSPACE, workspaceActsOfRole(role)]]) };
}

describe("is this host the person's own device for a workspace", () => {
  it("is, for the host's own operator on a workspace a back end speaks for — whatever it said they hold", () => {
    for (const role of ['viewer', 'editor', 'owner']) {
      for (const standing of THE_OPERATOR) {
        expect(isOwnDeviceFor(saidToBe(role, standing), WORKSPACE), `${role} ${JSON.stringify(standing)}`).toBe(true);
      }
    }
  });

  it('is not, on a workspace the host itself speaks for', () => {
    for (const standing of THE_OPERATOR) {
      expect(isOwnDeviceFor(snapshotOf(standing), WORKSPACE), JSON.stringify(standing)).toBe(false);
    }
    expect(isOwnDeviceFor(saidToBe('viewer', { operator: true }), 'another-workspace')).toBe(false);
  });

  it('is not, for anybody a role makes', () => {
    for (const standing of MADE_BY_A_ROLE) {
      expect(isOwnDeviceFor(snapshotOf(standing), WORKSPACE), JSON.stringify(standing)).toBe(false);
      expect(isOwnDeviceFor(saidToBe('owner', standing), WORKSPACE), JSON.stringify(standing)).toBe(false);
    }
  });

  it('decides nothing: who only reads there is still refused a send by the table', () => {
    const onTheirOwnDevice = saidToBe('viewer', { operator: true });

    expect(isOwnDeviceFor(onTheirOwnDevice, WORKSPACE)).toBe(true);
    expect(hasAct(onTheirOwnDevice, 'request:run', { workspaceId: WORKSPACE }).allow).toBe(false);
  });
});
