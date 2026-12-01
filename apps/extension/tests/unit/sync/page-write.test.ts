/**
 * A page's own write at the dispatcher — the two channels that apply a
 * batch whose kinds the caller names: a batch sent whole and an
 * activity row's revert.
 *
 * A record the server writes by itself (the people record) is refused
 * on both, whoever the person is — the suite's identity is the
 * machine's own person, who may write everything else. The service's
 * apply, which the server's writer and a joining host's seed use, still
 * lands a row.
 */

import type { SyncApplyResponse } from '@openheaders/core/protocol';
import {
  type InverseEnvelopeContext,
  type MutationBatch,
  type MutatorContext,
  PEOPLE_ENTITY_TYPE,
  PEOPLE_ID,
  PEOPLE_MUTATOR_VERSION,
  PEOPLE_ROWS_PATH,
  RULE_ENTITY_TYPE,
  setPerson,
} from '@openheaders/core/sync';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { Person, Rule } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { dispatchSyncRpc } from '@openheaders/oracle/rpc';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
  getOracleForCurrentWorkspace,
  snapshotPeoplePostStates,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const wsId = 'ws-page-write';
const TEST_ORG_ID = 'org-test';
const REFUSAL = "people is the server's alone to write";

const john: Person = { id: '01900000-0000-7000-8000-0000000000e1', name: 'John Doe', kind: 'user' };

let clock = 20_000;
const ctx = (): MutatorContext => ({
  workspaceId: wsId,
  orgId: TEST_ORG_ID,
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'page' },
  surfaceId: 's',
  deviceId: 'page-device',
});

const aRow = (person: Person = john): MutationBatch => setPerson(ctx(), { person }).batch;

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

async function send<T>(message: Record<string, unknown>): Promise<T> {
  const result = dispatchSyncRpc(message);
  if (result?.kind !== 'async') throw new Error('expected an async result');
  return (await result.promise) as T;
}

const rows = (): Person[][] => snapshotPeoplePostStates(wsId).map((entry) => entry.people.rows);

beforeEach(() => {
  installTestIdentitySnapshot(TEST_ORG_ID);
  __initSyncServiceForTests(wsId);
});

afterEach(() => {
  disposeSyncService();
  clearTestIdentitySnapshot();
});

describe("a page's batch sent whole", () => {
  it('is refused when it names a record the server writes by itself', async () => {
    const batch = aRow();

    const response = await send<SyncApplyResponse>({ type: 'oh.sync.apply', batch });

    expect(response).toEqual({
      ok: false,
      outcomes: [],
      failure: { mutationId: batch.mutations[0]?.mutationId, status: 'schema-rejected', detail: REFUSAL },
    });
    expect(rows()).toEqual([]);
  });

  it('is refused whole when one of its writes names such a record', async () => {
    const r = makeRule(generateUid());
    const rule = seedRule(r, ctx());
    const mixed: MutationBatch = { batchId: rule.batchId, mutations: [...rule.mutations, ...aRow().mutations] };

    const response = await send<SyncApplyResponse>({ type: 'oh.sync.apply', batch: mixed });

    expect(response).toMatchObject({ ok: false, failure: { detail: REFUSAL } });
    expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, r.uid)).toBeFalsy();
    expect(rows()).toEqual([]);
  });

  it('is applied when it names none', async () => {
    const r = makeRule(generateUid());

    const response = await send<SyncApplyResponse>({ type: 'oh.sync.apply', batch: seedRule(r, ctx()) });

    expect(response.ok).toBe(true);
    expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, r.uid)).toBeTruthy();
  });
});

describe("an activity row's revert", () => {
  it('is refused when the write it builds names such a record, and the row the server wrote stands', async () => {
    const written = await applySyncRequest({ type: 'oh.sync.apply', batch: aRow() });
    expect(written.ok).toBe(true);
    expect(rows()).toEqual([[john]]);

    const inverse: InverseEnvelopeContext = {
      mutatorVersion: PEOPLE_MUTATOR_VERSION,
      spec: {
        kind: 'removeFromSet',
        path: PEOPLE_ROWS_PATH,
        itemId: john.id,
        priorItem: { ...john, name: 'Somebody Else' },
        priorOrderKey: 'a',
      },
    };
    const response = await send<{ ok: boolean; reason?: string }>({
      type: 'oh.sync.revertActivity',
      workspaceId: wsId,
      entityType: PEOPLE_ENTITY_TYPE,
      entityId: PEOPLE_ID,
      inverse,
    });

    expect(response).toEqual({ ok: false, reason: REFUSAL });
    expect(rows()).toEqual([[john]]);
  });
});
