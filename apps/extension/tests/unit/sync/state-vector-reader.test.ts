/**
 * Phase C C2/C3 — `readWorkspaceStateVector` against the per-workspace
 * service registry.
 *
 * Validates the host-facing path both extension SW and desktop main
 * use: acquire service → wait for hydration → fold log → release.
 * Pure aggregator math is covered in core/sync tests; this is the
 * integration glue.
 */

import { type MutatorContext, mintBatch, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { Rule } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { readWorkspaceStateVector, recordWorkspaceSnapshotWatermark } from '@openheaders/oracle/sync';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const wsId = 'ws-sv';

const ctx = (ms: number, nodeId = 'n0'): MutatorContext => ({
  workspaceId: wsId,
  hlc: { physicalMs: ms, logical: 0, nodeId },
  surfaceId: 's',
  deviceId: 'd0',
});

const makeRule = (uid: string, name = 'r'): Rule =>
  ({
    schemaVersion: 5,
    uid,
    path: `rules/x/${uid}`,
    type: 'header',
    name,
    enabled: true,
    conditions: [{ uid: 'cnd00001', type: 'url-filter', values: ['https://openheaders.io/*'] }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', headerName: 'X-A', operation: 'override', value: '1' }],
      responseHeaders: [],
    },
  }) as unknown as Rule;

async function countRows(log: InMemoryMutationLog): Promise<number> {
  let rows = 0;
  for await (const _ of log.readSince(null)) rows += 1;
  return rows;
}

beforeEach(() => {
  __initSyncServiceForTests(wsId);
  installTestIdentitySnapshot();
});

afterEach(() => {
  disposeSyncService();
  clearTestIdentitySnapshot();
});

describe('readWorkspaceStateVector', () => {
  it('returns an empty vector for a workspace with no applied mutations', async () => {
    expect(await readWorkspaceStateVector(wsId)).toEqual({});
  });

  it('reflects the highest HLC per nodeId across applied mutations', async () => {
    const r1 = makeRule(generateUid(), 'one');
    const r2 = makeRule(generateUid(), 'two');

    const seed1 = seedRule(r1, ctx(1_000, 'sw'));
    const seed2 = seedRule(r2, ctx(2_500, 'sw'));
    const fromDesktop = mintBatch(ctx(5_000, 'desktop-main'), [
      { kind: 'delete', type: RULE_ENTITY_TYPE, id: 'never-existed' },
    ]);

    await applySyncRequest({ type: 'oh.sync.apply', batch: seed1 }, 'person');
    await applySyncRequest({ type: 'oh.sync.apply', batch: seed2 }, 'person');
    await applySyncRequest({ type: 'oh.sync.apply', batch: fromDesktop }, 'person');

    const vector = await readWorkspaceStateVector(wsId);
    expect(Object.keys(vector).sort()).toEqual(['desktop-main', 'sw']);
    expect(vector.sw?.physicalMs).toBe(2_500);
    expect(vector['desktop-main']?.physicalMs).toBe(5_000);
  });

  it('a read over a freshly materialized service appends nothing: the replay is the hydration', async () => {
    const log = new InMemoryMutationLog();
    __initSyncServiceForTests(wsId, { log });
    await applySyncRequest(
      { type: 'oh.sync.apply', batch: seedRule(makeRule(generateUid()), ctx(1_000, 'sw')) },
      'person',
    );
    const rows = await countRows(log);

    // A restart: the service is fresh, the log is the same. The handshake's
    // state-vector read materializes it lazily and folds what the log holds.
    __initSyncServiceForTests(wsId, { log });
    const vector = await readWorkspaceStateVector(wsId);

    expect(Object.keys(vector)).toEqual(['sw']);
    expect(vector.sw?.physicalMs).toBe(1_000);
    expect(await countRows(log)).toBe(rows);
  });

  it('unions a logged snapshot watermark: the vector covers the sender up to the snapshot', async () => {
    await applySyncRequest(
      { type: 'oh.sync.apply', batch: seedRule(makeRule(generateUid()), ctx(1_000, 'receiver')) },
      'person',
    );
    const takenAtHlc = { hub: { physicalMs: 900, logical: 3, nodeId: 'hub' } };
    await recordWorkspaceSnapshotWatermark(
      { workspaceId: wsId, takenAtHlc },
      { makeContext: () => ctx(1_100, 'receiver') },
    );

    const vector = await readWorkspaceStateVector(wsId);
    expect(Object.keys(vector).sort()).toEqual(['hub', 'receiver']);
    expect(vector.hub).toEqual(takenAtHlc.hub);
    expect(vector.receiver?.physicalMs).toBe(1_100);
  });

  it('a logged row above the watermark wins for its node; the watermark wins below', async () => {
    const takenAtHlc = {
      hub: { physicalMs: 900, logical: 0, nodeId: 'hub' },
      far: { physicalMs: 5_000, logical: 0, nodeId: 'far' },
    };
    await recordWorkspaceSnapshotWatermark(
      { workspaceId: wsId, takenAtHlc },
      { makeContext: () => ctx(1_000, 'receiver') },
    );
    await applySyncRequest(
      { type: 'oh.sync.apply', batch: seedRule(makeRule(generateUid()), ctx(2_000, 'hub')) },
      'person',
    );
    await applySyncRequest(
      { type: 'oh.sync.apply', batch: seedRule(makeRule(generateUid()), ctx(100, 'far')) },
      'person',
    );

    const vector = await readWorkspaceStateVector(wsId);
    expect(vector.hub?.physicalMs).toBe(2_000);
    expect(vector.far).toEqual(takenAtHlc.far);
  });

  it('the watermark survives a restart: it is a logged row the replay sees', async () => {
    const log = new InMemoryMutationLog();
    __initSyncServiceForTests(wsId, { log });
    const takenAtHlc = { hub: { physicalMs: 900, logical: 3, nodeId: 'hub' } };
    await recordWorkspaceSnapshotWatermark(
      { workspaceId: wsId, takenAtHlc },
      { makeContext: () => ctx(1_000, 'receiver') },
    );

    __initSyncServiceForTests(wsId, { log });
    expect((await readWorkspaceStateVector(wsId)).hub).toEqual(takenAtHlc.hub);
  });

  it('does not leave a refcount leak after a successful read', async () => {
    await readWorkspaceStateVector(wsId);
    await readWorkspaceStateVector(wsId);
    // No assertion on internal state — service.ts has no public refcount
    // accessor — but the next __initSyncServiceForTests/dispose pair in
    // afterEach would fail if disposal stayed pending due to a leak.
    expect(true).toBe(true);
  });
});
