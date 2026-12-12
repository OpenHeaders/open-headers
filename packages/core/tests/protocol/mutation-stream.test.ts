import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  SYNC_MUTATION_BATCH_TYPE,
  SYNC_MUTATION_TYPE,
  SyncMutationBatchMessageSchema,
  SyncMutationMessageSchema,
  SyncMutationReplySchema,
  SyncMutationStreamMessageSchema,
} from '../../src/protocol';
import type { MutationEnvelope } from '../../src/sync';

const env: MutationEnvelope = {
  mutationId: 'm-1',
  hlc: { physicalMs: 1000, logical: 0, nodeId: 'sw' },
  origin: { surfaceId: 's', deviceId: 'd' },
  workspaceId: 'w',
  orgId: 'org-test',
  mutatorVersion: 1,
  body: { kind: 'delete', type: 'rule', id: 'r' },
};

describe('SyncMutationMessageSchema', () => {
  it('round-trips a single-envelope message', () => {
    const msg = { type: SYNC_MUTATION_TYPE, workspaceId: 'w', envelope: env };
    expect(v.parse(SyncMutationMessageSchema, msg)).toEqual(msg);
  });

  it('rejects a missing envelope', () => {
    expect(() =>
      v.parse(SyncMutationMessageSchema, { type: SYNC_MUTATION_TYPE, workspaceId: 'w' }),
    ).toThrow();
  });

  it('rejects an envelope with negative physicalMs', () => {
    const bad = { ...env, hlc: { ...env.hlc, physicalMs: -1 } };
    expect(() =>
      v.parse(SyncMutationMessageSchema, { type: SYNC_MUTATION_TYPE, workspaceId: 'w', envelope: bad }),
    ).toThrow();
  });
});

describe('SyncMutationBatchMessageSchema', () => {
  it('round-trips a batch with one envelope', () => {
    const msg = {
      type: SYNC_MUTATION_BATCH_TYPE,
      workspaceId: 'w',
      batch: { batchId: 'b-1', mutations: [env] },
    };
    expect(v.parse(SyncMutationBatchMessageSchema, msg)).toEqual(msg);
  });

  it('accepts an empty mutations array', () => {
    const msg = {
      type: SYNC_MUTATION_BATCH_TYPE,
      workspaceId: 'w',
      batch: { batchId: 'b-empty', mutations: [] },
    };
    expect(v.parse(SyncMutationBatchMessageSchema, msg)).toEqual(msg);
  });

  it('rejects a batch without batchId', () => {
    expect(() =>
      v.parse(SyncMutationBatchMessageSchema, {
        type: SYNC_MUTATION_BATCH_TYPE,
        workspaceId: 'w',
        batch: { mutations: [env] },
      }),
    ).toThrow();
  });
});

describe('SyncMutationStreamMessageSchema (union)', () => {
  it('routes both kinds by discriminator', () => {
    const single = { type: SYNC_MUTATION_TYPE, workspaceId: 'w', envelope: env };
    const batch = {
      type: SYNC_MUTATION_BATCH_TYPE,
      workspaceId: 'w',
      batch: { batchId: 'b', mutations: [env] },
    };
    expect(v.parse(SyncMutationStreamMessageSchema, single).type).toBe(SYNC_MUTATION_TYPE);
    expect(v.parse(SyncMutationStreamMessageSchema, batch).type).toBe(SYNC_MUTATION_BATCH_TYPE);
  });

  it('rejects an unknown discriminator', () => {
    expect(() =>
      v.parse(SyncMutationStreamMessageSchema, { type: 'oh.sync.elsewhere', workspaceId: 'w' }),
    ).toThrow();
  });
});

describe('SyncMutationReplySchema', () => {
  const refusal = {
    ok: false,
    code: 'permission-denied',
    scopeId: 'w',
    capability: 'workspace.write',
    workspaceId: 'w',
    reason: 'insufficient-workspace-role',
    mutationIds: ['m-1'],
  };

  it('round-trips a yes', () => {
    expect(v.parse(SyncMutationReplySchema, { ok: true })).toEqual({ ok: true });
  });

  it('round-trips a refusal asked by capability alone', () => {
    expect(v.parse(SyncMutationReplySchema, refusal)).toEqual(refusal);
  });

  it('round-trips a refusal that names its act, and one that names no workspace', () => {
    const byAct = { ...refusal, act: 'workspace:delete' };
    const operatorOnly = {
      ok: false,
      code: 'permission-denied',
      scopeId: '__global__',
      capability: 'daemon.operator',
      reason: 'not-daemon-operator',
      mutationIds: ['m-1'],
    };
    expect(v.parse(SyncMutationReplySchema, byAct)).toEqual(byAct);
    expect(v.parse(SyncMutationReplySchema, operatorOnly)).toEqual(operatorOnly);
  });

  it('drops a field it does not know, so a newer hub may say more', () => {
    expect(v.parse(SyncMutationReplySchema, { ...refusal, detail: 'later' })).toEqual(refusal);
  });

  it('rejects a refusal that names no write, and a code it does not know', () => {
    expect(() => v.parse(SyncMutationReplySchema, { ...refusal, mutationIds: [] })).toThrow();
    expect(() => v.parse(SyncMutationReplySchema, { ...refusal, code: 'elsewhere' })).toThrow();
  });

  it('rejects a refusal that does not say where its writes live', () => {
    expect(() => v.parse(SyncMutationReplySchema, { ...refusal, scopeId: undefined })).toThrow();
    expect(() => v.parse(SyncMutationReplySchema, { ...refusal, scopeId: '' })).toThrow();
  });
});
