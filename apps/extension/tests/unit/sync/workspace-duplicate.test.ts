/**
 * A workspace's duplicate and the record the server writes by itself.
 *
 * The duplicating host replays the source's snapshot into the copy as
 * writes of its own. Who the source's work is by is no host's to write,
 * so the copy is written with the work and without the people record
 * — and without the authors the source's rows name — and the source
 * keeps its own.
 */

import {
  type MutationEnvelope,
  type MutatorContext,
  PEOPLE_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  setPerson,
} from '@openheaders/core/sync';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { Person, Rule } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { buildSnapshotForWorkspace, setOracleHostHooks } from '@openheaders/oracle/sync';
import { __initGlobalSyncServiceForTests, disposeGlobal } from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
  snapshotPeoplePostStates,
} from '@openheaders/oracle/sync/service';
import {
  bootstrap as bootstrapWorkspaces,
  bridgeExtensionWorkspaceSyncEngine,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { duplicateWorkspace } from '@openheaders/oracle/workspace/workspace-coordinator';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage, installHostStorage, seedStorageMany } from '../../helpers/chrome-storage-backing';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const wsId = 'ws-duplicate-source';

const john: Person = { id: '01900000-0000-7000-8000-0000000000e1', name: 'John Doe', kind: 'user' };

let clock = 30_000;
const ctx = (): MutatorContext => ({
  workspaceId: wsId,
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'source' },
  surfaceId: 's',
  deviceId: 'source-device',
});

const makeRule = (uid: string): Rule =>
  ({
    schemaVersion: 5,
    uid,
    path: `rules/x/${uid}`,
    type: 'header',
    name: 'r',
    enabled: true,
    conditions: [{ uid: 'cnd00001', type: 'url-filter', values: ['https://openheaders.io/*'] }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', headerName: 'X-A', operation: 'override', value: '1' }],
      responseHeaders: [],
    },
  }) as unknown as Rule;

let written: MutationEnvelope[];

beforeEach(async () => {
  installTestIdentitySnapshot();
  __initSyncServiceForTests(wsId);
  installBackingStorage();
  await installHostStorage();
  seedStorageMany({
    'oh.workspaces': [
      {
        schemaVersion: 5,
        id: wsId,
        kind: 'personal',
        name: 'Source',
        sortIndex: 0,
        createdAt: '2026-07-14T00:00:00.000Z',
        updatedAt: '2026-07-14T00:00:00.000Z',
        orgId: '01900000-0000-7000-8000-0000000000aa',
      },
    ],
    'oh.runtimeActive.active': wsId,
  });
  await bootstrapWorkspaces({ seedOnEmpty: true });
  __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
  await bridgeExtensionWorkspaceSyncEngine();
  written = [];
  setOracleHostHooks({ broadcastSyncEvent: (event) => written.push(event.envelope) });
});

afterEach(() => {
  setOracleHostHooks({});
  disposeGlobal();
  resetWorkspaceStore();
  disposeSyncService();
  clearTestIdentitySnapshot();
});

describe("a workspace's duplicate", () => {
  it('is written with the work and without the people record, and the source keeps its own', async () => {
    const r = makeRule(generateUid());
    await applySyncRequest({ type: 'oh.sync.apply', batch: seedRule(r, ctx()) }, 'person');
    await applySyncRequest({ type: 'oh.sync.apply', batch: setPerson(ctx(), { person: john }).batch }, 'person');

    const copy = await duplicateWorkspace(wsId);
    if (copy === null) throw new Error('expected the duplicate');

    const intoTheCopy = written.filter((env) => env.workspaceId === copy.id);
    expect(intoTheCopy.filter((env) => env.body.type === RULE_ENTITY_TYPE && env.body.id === r.uid)).not.toEqual([]);
    expect(intoTheCopy.filter((env) => env.body.type === PEOPLE_ENTITY_TYPE)).toEqual([]);
    expect(snapshotPeoplePostStates(wsId).map((entry) => entry.people.rows)).toEqual([[john]]);
  });

  it('names no author of the source: no write into the copy is by the person a source row names', async () => {
    const r = makeRule(generateUid());
    await applySyncRequest({ type: 'oh.sync.apply', batch: seedRule(r, { ...ctx(), userId: john.id }) }, 'person');
    const source = await buildSnapshotForWorkspace(wsId);
    expect(source?.rules.map((row) => row.authors)).toStrictEqual([{ by: john.id }]);

    const copy = await duplicateWorkspace(wsId);
    if (copy === null) throw new Error('expected the duplicate');

    const intoTheCopy = written.filter((env) => env.workspaceId === copy.id);
    expect(intoTheCopy.filter((env) => env.body.type === RULE_ENTITY_TYPE)).not.toEqual([]);
    expect(intoTheCopy.filter((env) => env.origin.userId === john.id)).toEqual([]);
  });
});
