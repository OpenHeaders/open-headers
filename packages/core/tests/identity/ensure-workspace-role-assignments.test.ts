/**
 * Coverage for `ensureWorkspaceRoleAssignments` — the host-neutral
 * reconcile pass that keeps `OH.workspaceRoleAssignments` aligned with
 * the live workspace set (U1.8 per the unified-oracle status log).
 *
 * Pinned invariants:
 *   - First call against a workspace set mints one owner-role WRA per
 *     workspace for the synthetic principal.
 *   - Re-running with the same set is a no-op (no storage write) — the
 *     returned list is bit-identical to the persisted one.
 *   - Adding a workspace mints exactly one new WRA; the existing WRAs
 *     are untouched.
 *   - Removing a workspace prunes its WRA; surviving WRAs are kept
 *     with their existing ids.
 *   - WRA ids are deterministic in `(hostInstallId, workspaceId)`: same
 *     pair → same id across re-mints, distinct pairs → distinct ids.
 *   - Calling without a prior `ensureSyntheticIdentity` throws — the
 *     helper does not silently mint a synthetic principal of its own.
 *   - Principal-aware (Phase 5 slice 2): another principal's grant on a
 *     workspace never suppresses the synthetic owner mint; foreign rows
 *     survive reconciles for live workspaces and drop with dead ones.
 *   - One record a workspace: where a back end this host joined speaks
 *     for a workspace, the synthetic principal holds no row — none
 *     minted, one already there dropped, another person's kept; a host
 *     that handed in no list reconciles as before and reads no binding.
 */

import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  ensureWorkspaceRoleAssignments,
  getOrgBackendBindings,
  setWorkspaceOrgsProvider,
} from '../../src/identity';
import { WorkspaceRoleAssignmentSchema } from '../../src/schemas';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import type { Org, WorkspaceRoleAssignment } from '../../src/types';
import { createHostStorageFake, type HostStorageFake } from './_host-storage-fake';

const NOW = '2026-05-19T00:00:00.000Z';

// Canonical workspace ids (UUIDv7 layout — version=7, variant=10).
const W1 = '01900000-aaaa-7000-8000-000000000001';
const W2 = '01900000-aaaa-7000-8000-000000000002';
const W3 = '01900000-aaaa-7000-8000-000000000003';

describe('ensureWorkspaceRoleAssignments', () => {
  let fake: HostStorageFake;

  beforeEach(async () => {
    fake = createHostStorageFake();
    setHostStorage(fake);
    await ensureSyntheticIdentity({ hostKind: 'browser', now: NOW });
  });

  it('mints one owner-role WRA per workspace on first reconcile', async () => {
    const wras = await ensureWorkspaceRoleAssignments([W1, W2]);
    expect(wras).toHaveLength(2);
    for (const wra of wras) {
      expect(v.safeParse(WorkspaceRoleAssignmentSchema, wra).success).toBe(true);
      expect(wra.role).toBe('owner');
    }
    expect(new Set(wras.map((w) => w.workspaceId))).toEqual(new Set([W1, W2]));
  });

  it('persists WRAs to OH.workspaceRoleAssignments', async () => {
    await ensureWorkspaceRoleAssignments([W1]);
    const persisted = await hostStorage.get(OH.workspaceRoleAssignments);
    expect(persisted).toHaveLength(1);
    expect(persisted?.[0]?.workspaceId).toBe(W1);
  });

  it('binds every WRA to the synthetic principal id', async () => {
    const record = await hostStorage.get(OH.syntheticIdentity);
    const wras = await ensureWorkspaceRoleAssignments([W1, W2]);
    for (const wra of wras) {
      expect(wra.principalId).toBe(record?.principal.id);
    }
  });

  it('is idempotent — re-running with the same set returns bit-identical rows', async () => {
    const first = await ensureWorkspaceRoleAssignments([W1, W2]);
    const second = await ensureWorkspaceRoleAssignments([W1, W2]);
    expect(second).toEqual(first);
  });

  it('mints only the missing WRA when a new workspace is added', async () => {
    const first = await ensureWorkspaceRoleAssignments([W1, W2]);
    const second = await ensureWorkspaceRoleAssignments([W1, W2, W3]);
    expect(second).toHaveLength(3);
    // Existing WRAs survive id-stable.
    const firstW1 = first.find((w) => w.workspaceId === W1);
    const secondW1 = second.find((w) => w.workspaceId === W1);
    expect(secondW1).toEqual(firstW1);
  });

  it('prunes the WRA when a workspace is removed', async () => {
    await ensureWorkspaceRoleAssignments([W1, W2, W3]);
    const next = await ensureWorkspaceRoleAssignments([W1, W3]);
    expect(next.map((w) => w.workspaceId).sort()).toEqual([W1, W3]);
  });

  it('WRA ids are deterministic in (hostInstallId, workspaceId)', async () => {
    const a = await ensureWorkspaceRoleAssignments([W1]);
    // Drop the WRA list; re-reconcile against the same workspace under
    // the same hostInstallId → same id.
    await hostStorage.remove(OH.workspaceRoleAssignments);
    const b = await ensureWorkspaceRoleAssignments([W1]);
    expect(b[0]?.id).toBe(a[0]?.id);
  });

  it('distinct hostInstallIds produce distinct WRA ids for the same workspace', async () => {
    const a = await ensureWorkspaceRoleAssignments([W1]);
    setHostStorage(createHostStorageFake());
    await ensureSyntheticIdentity({ hostKind: 'browser', now: NOW });
    const b = await ensureWorkspaceRoleAssignments([W1]);
    expect(b[0]?.id).not.toBe(a[0]?.id);
  });

  it('throws when called before ensureSyntheticIdentity', async () => {
    setHostStorage(createHostStorageFake());
    await expect(ensureWorkspaceRoleAssignments([W1])).rejects.toThrow(/synthetic identity/);
  });

  it('mints exactly one WRA for a duplicated workspace id', async () => {
    const wras = await ensureWorkspaceRoleAssignments([W1, W1, W2]);
    expect(wras).toHaveLength(2);
    expect(new Set(wras.map((w) => w.workspaceId))).toEqual(new Set([W1, W2]));
  });

  it('serializes concurrent reconciles — the last-fired call wins the persisted state', async () => {
    await Promise.all([
      ensureWorkspaceRoleAssignments([W1]),
      ensureWorkspaceRoleAssignments([W1, W2]),
      ensureWorkspaceRoleAssignments([W1, W2, W3]),
    ]);
    const persisted = await hostStorage.get(OH.workspaceRoleAssignments);
    expect(persisted?.map((w) => w.workspaceId).sort()).toEqual([W1, W2, W3]);
  });

  it('handles an empty workspace list (no-op when persisted list is also empty)', async () => {
    const result = await ensureWorkspaceRoleAssignments([]);
    expect(result).toEqual([]);
    expect(await hostStorage.get(OH.workspaceRoleAssignments)).toBeUndefined();
  });

  describe('multi-principal rows (Phase 5 grants share the slot)', () => {
    const FOREIGN_PRINCIPAL = '01900000-bbbb-7000-8000-000000000009';

    it("a foreign principal's grant does not suppress the synthetic owner mint", async () => {
      await hostStorage.set(OH.workspaceRoleAssignments, [
        {
          id: '01900000-cccc-7000-8000-000000000001',
          principalId: FOREIGN_PRINCIPAL,
          workspaceId: W1,
          role: 'viewer',
        },
      ]);
      const record = await hostStorage.get(OH.syntheticIdentity);
      const wras = await ensureWorkspaceRoleAssignments([W1]);
      expect(wras).toHaveLength(2);
      const synthetic = wras.find((w) => w.principalId === record?.principal.id);
      expect(synthetic?.role).toBe('owner');
      const foreign = wras.find((w) => w.principalId === FOREIGN_PRINCIPAL);
      expect(foreign?.role).toBe('viewer');
    });

    it('foreign rows survive reconciles for live workspaces and drop with dead ones', async () => {
      await ensureWorkspaceRoleAssignments([W1, W2]);
      const persisted = (await hostStorage.get(OH.workspaceRoleAssignments)) ?? [];
      await hostStorage.set(OH.workspaceRoleAssignments, [
        ...persisted,
        {
          id: '01900000-cccc-7000-8000-000000000002',
          principalId: FOREIGN_PRINCIPAL,
          workspaceId: W1,
          role: 'editor',
        },
        {
          id: '01900000-cccc-7000-8000-000000000003',
          principalId: FOREIGN_PRINCIPAL,
          workspaceId: W2,
          role: 'viewer',
        },
      ]);
      // W2 is deleted: its rows — synthetic AND foreign — drop; W1's survive.
      const next = await ensureWorkspaceRoleAssignments([W1]);
      expect(next.map((w) => w.workspaceId)).toEqual([W1, W1]);
      expect(next.some((w) => w.principalId === FOREIGN_PRINCIPAL && w.role === 'editor')).toBe(true);
    });
  });

  describe('where a back end speaks for a workspace (one record a workspace)', () => {
    const TEAM_ORG: Org = {
      id: '01900000-0000-7000-8000-0000000000bb',
      name: 'openheaders.io',
      hostKind: 'daemon',
      isPrivate: false,
    };
    const TEAM_SERVER = '01900000-0000-7000-8000-00000000aaaa';
    const TEAM_WORKSPACE = W1;
    const OWN_WORKSPACE = W2;
    const FOREIGN_PRINCIPAL = '01900000-bbbb-7000-8000-000000000009';

    let homeOrgId: string;
    let ownPrincipalId: string;

    /** The host joined the team's server: its record and the Org's binding, as stored — no refresh ran. */
    async function joinTheTeamServer(): Promise<void> {
      await hostStorage.set(OH.backends, [
        {
          id: TEAM_SERVER,
          label: '',
          url: 'wss://team.openheaders.io',
          authToken: '',
          autoConnect: true,
          enabled: true,
          addedAt: NOW,
          lastConnectedAt: null,
        },
      ]);
      await hostStorage.set(OH.joinedOrgs, [{ org: TEAM_ORG, backendId: TEAM_SERVER }]);
    }

    function handInTheWorkspaces(): void {
      setWorkspaceOrgsProvider(
        () =>
          new Map([
            [TEAM_WORKSPACE, TEAM_ORG.id],
            [OWN_WORKSPACE, homeOrgId],
          ]),
      );
    }

    beforeEach(async () => {
      const record = await hostStorage.get(OH.syntheticIdentity);
      if (!record) throw new Error('no identity was persisted');
      homeOrgId = record.org.id;
      ownPrincipalId = record.principal.id;
    });

    afterEach(() => {
      clearIdentitySnapshot();
    });

    it("mints no owner row there, and one for a workspace of the host's own Org", async () => {
      await joinTheTeamServer();
      handInTheWorkspaces();

      const wras = await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE, OWN_WORKSPACE]);

      expect(wras.map((w) => [w.workspaceId, w.principalId, w.role])).toEqual([
        [OWN_WORKSPACE, ownPrincipalId, 'owner'],
      ]);
      expect(await hostStorage.get(OH.workspaceRoleAssignments)).toEqual(wras);
    });

    it('reads the binding as stored, ahead of the first refresh of the mirror', async () => {
      await joinTheTeamServer();
      handInTheWorkspaces();
      expect(getOrgBackendBindings().size).toBe(0);

      const wras = await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE]);

      expect(wras).toEqual([]);
    });

    it("drops the host's own row already there, and keeps the row of its own workspace as it was", async () => {
      const before = await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE, OWN_WORKSPACE]);
      expect(before).toHaveLength(2);
      await joinTheTeamServer();
      handInTheWorkspaces();

      const after = await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE, OWN_WORKSPACE]);

      expect(after).toEqual([before.find((w) => w.workspaceId === OWN_WORKSPACE)]);
      expect(await hostStorage.get(OH.workspaceRoleAssignments)).toEqual(after);
    });

    it("keeps another person's grant there", async () => {
      await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE]);
      const persisted = (await hostStorage.get(OH.workspaceRoleAssignments)) ?? [];
      const theirs: WorkspaceRoleAssignment = {
        id: '01900000-cccc-7000-8000-000000000004',
        principalId: FOREIGN_PRINCIPAL,
        workspaceId: TEAM_WORKSPACE,
        role: 'editor',
      };
      await hostStorage.set(OH.workspaceRoleAssignments, [...persisted, theirs]);
      await joinTheTeamServer();
      handInTheWorkspaces();

      expect(await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE])).toEqual([theirs]);
    });

    it('writes nothing where nothing moved', async () => {
      await joinTheTeamServer();
      handInTheWorkspaces();
      await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE, OWN_WORKSPACE]);
      const writes = vi.spyOn(fake, 'set');

      await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE, OWN_WORKSPACE]);

      expect(writes).not.toHaveBeenCalled();
    });

    it("mints the owner row again once the back end's record is gone — the host speaks again", async () => {
      await joinTheTeamServer();
      handInTheWorkspaces();
      expect(await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE])).toEqual([]);

      await hostStorage.set(OH.backends, []);
      const wras = await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE]);

      expect(wras.map((w) => [w.workspaceId, w.principalId, w.role])).toEqual([
        [TEAM_WORKSPACE, ownPrincipalId, 'owner'],
      ]);
    });

    it('mints for every workspace and reads no binding on a host that handed in no list', async () => {
      await joinTheTeamServer();
      const reads = vi.spyOn(fake, 'get');

      const wras = await ensureWorkspaceRoleAssignments([TEAM_WORKSPACE, OWN_WORKSPACE]);

      expect(wras.map((w) => w.workspaceId)).toEqual([TEAM_WORKSPACE, OWN_WORKSPACE]);
      const slotsRead = reads.mock.calls.map(([spec]) => spec.key);
      expect(slotsRead).toContain(OH.workspaceRoleAssignments.key);
      expect(slotsRead).not.toContain(OH.joinedOrgs.key);
      expect(slotsRead).not.toContain(OH.backends.key);
    });
  });
});
