/**
 * A person's write on a server, end to end: the frame dispatched as
 * their peer is stamped with them where the hub accepts it, and the
 * workspace's people record gains their row — named from the directory,
 * the operator's from the server's own identity. A write the hub
 * refuses commits nothing, so it names nobody.
 *
 * On the role gate matrix's rig (one server, one workspace, one
 * person), with the hook the daemon spine installs.
 */

import { resolveDaemonUserPerson } from '@openheaders/core/identity';
import { SYNC_MUTATION_BATCH_TYPE } from '@openheaders/core/protocol';
import { hostStorage, OH } from '@openheaders/core/storage';
import { type MutationBatch, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Person } from '@openheaders/core/types';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { PEOPLE_WRITE_DEBOUNCE_MS } from '@openheaders/oracle/sync/people-writer';
import { snapshotPeoplePostStates } from '@openheaders/oracle/sync/service';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dispatchAsPeer } from './role-gate-matrix/gates/sync-dispatch';
import { type Rig, withRig } from './role-gate-matrix/rig';

function renameOfARule(rig: Rig): MutationBatch {
  return {
    batchId: 'batch-people',
    mutations: [
      {
        mutationId: 'mutation-people',
        hlc: { physicalMs: Date.now() + 60_000, logical: 0, nodeId: 'node-people' },
        // What the frame claims is not what counts: the hub stamps the peer's own id.
        origin: { surfaceId: 'workbench', deviceId: 'device-matrix', userId: 'someone-else' },
        workspaceId: rig.workspaceId,
        orgId: rig.orgId,
        mutatorVersion: 1,
        body: { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule0001', path: 'name', value: 'Renamed' },
      },
    ],
  };
}

async function writeAsPeer(rig: Rig): Promise<void> {
  setOracleHostHooks({ resolvePerson: resolveDaemonUserPerson });
  await dispatchAsPeer(rig, {
    type: SYNC_MUTATION_BATCH_TYPE,
    workspaceId: rig.workspaceId,
    batch: renameOfARule(rig),
  });
}

const rowsOf = (rig: Rig): Person[] => snapshotPeoplePostStates(rig.workspaceId).flatMap((entry) => entry.people.rows);

const afterDebounce = (): Promise<void> => new Promise((done) => setTimeout(done, PEOPLE_WRITE_DEBOUNCE_MS * 3));

afterEach(() => {
  setOracleHostHooks({});
});

describe("the people record after a person's write on a server", () => {
  it("holds an editor's row, named from the directory", async () => {
    await withRig('editor', async (rig) => {
      expect(rowsOf(rig)).toEqual([]);

      await writeAsPeer(rig);

      await vi.waitFor(() =>
        expect(rowsOf(rig)).toEqual([{ id: rig.userId, name: 'John Doe (editor)', kind: 'user' }]),
      );
    });
  });

  it("holds the operator's row, named from the server's own identity", async () => {
    await withRig('operator', async (rig) => {
      const identity = await hostStorage.get(OH.syntheticIdentity);
      if (!identity) throw new Error('the rig has no identity');

      await writeAsPeer(rig);

      await vi.waitFor(() =>
        expect(rowsOf(rig)).toEqual([{ id: identity.user.id, name: identity.user.displayName, kind: 'user' }]),
      );
    });
  });

  it('holds no row for a viewer, whose write the hub refuses', async () => {
    await withRig('viewer', async (rig) => {
      await writeAsPeer(rig);
      await afterDebounce();

      expect(rowsOf(rig)).toEqual([]);
    });
  });

  it('holds no row for a peer bound to nobody the server knows', async () => {
    await withRig('nobody', async (rig) => {
      await writeAsPeer(rig);
      await afterDebounce();

      expect(rowsOf(rig)).toEqual([]);
    });
  });
});
