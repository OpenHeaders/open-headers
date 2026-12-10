/**
 * Renderer-side write client for a person's Discard of "Not accepted"
 * entries. We verify:
 *   - a row's Discard is one batch that takes its entry out of the record
 *   - Discard all is one batch, a take for each entry named, in order
 *   - nothing named sends nothing
 *   - a write the host refuses is told as a failure
 */

import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import {
  advanceHlc,
  compareHlc,
  initialHlc,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  REQUEST_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import type { RendererContextHandle } from '@openheaders/ui/context';
import { applyNotAcceptedDiscard } from '@openheaders/ui/shared/sync/not-accepted-write-client';

function makeContextHandle(workspaceId = 'ws-1', surfaceId = 'workbench'): RendererContextHandle {
  let hlc = initialHlc(`${surfaceId}-test`, 0);
  return {
    nodeId: `${surfaceId}-test`,
    surfaceId,
    workspaceId,
    peekHlc: () => hlc,
    next: (opts = {}) => {
      hlc = advanceHlc(hlc, hlc.physicalMs + 1, opts.observed);
      const ctx: MutatorContext = {
        workspaceId,
        hlc,
        surfaceId: opts.surfaceId ?? surfaceId,
        deviceId: `${surfaceId}-test`,
        ...(opts.batchId ? { batchId: opts.batchId } : {}),
      };
      return ctx;
    },
  };
}

const LOGIN = { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-login' };
const SEARCH = { itemType: REQUEST_ENTITY_TYPE, itemId: 'req-search' };
const TEAM_HEADER = { itemType: RULE_ENTITY_TYPE, itemId: 'rule-team-header' };

const opts = () => ({ workspaceId: 'ws-1', surfaceId: 'workbench', context: makeContextHandle() });

const sentBatches = (): MutationBatch[] =>
  mockCall.mock.calls.filter(([type]) => type === 'oh.sync.apply').map(([, request]) => request.batch);

beforeEach(() => {
  mockCall.mockReset();
  mockCall.mockResolvedValue({ ok: true, outcomes: [] });
});

describe('applyNotAcceptedDiscard', () => {
  it("takes a row's entry out of the workspace's record in one batch", async () => {
    const result = await applyNotAcceptedDiscard([LOGIN], opts());

    expect(result).toEqual({ ok: true });
    const [batch, ...more] = sentBatches();
    expect(more).toEqual([]);
    expect(batch.mutations.map(({ body }) => body)).toEqual([
      {
        kind: 'removeFromSet',
        type: NOT_ACCEPTED_ENTITY_TYPE,
        id: NOT_ACCEPTED_ID,
        path: NOT_ACCEPTED_ENTRIES_PATH,
        itemId: `${REQUEST_ENTITY_TYPE}:req-login`,
      },
    ]);
    expect(batch.mutations[0].workspaceId).toBe('ws-1');
    expect(batch.mutations[0].origin.surfaceId).toBe('workbench');
  });

  it('takes every entry named in one batch, in the order named, each write later than the one before', async () => {
    await applyNotAcceptedDiscard([LOGIN, SEARCH, TEAM_HEADER], opts());

    const [batch, ...more] = sentBatches();
    expect(more).toEqual([]);
    expect(batch.mutations.map(({ body }) => ('itemId' in body ? body.itemId : body.kind))).toEqual([
      `${REQUEST_ENTITY_TYPE}:req-login`,
      `${REQUEST_ENTITY_TYPE}:req-search`,
      `${RULE_ENTITY_TYPE}:rule-team-header`,
    ]);
    expect(batch.mutations.every(({ body }) => body.kind === 'removeFromSet')).toBe(true);
    expect(new Set(batch.mutations.map(({ mutationId }) => mutationId)).size).toBe(3);
    const [first, second, third] = batch.mutations;
    expect(compareHlc(first.hlc, second.hlc)).toBeLessThan(0);
    expect(compareHlc(second.hlc, third.hlc)).toBeLessThan(0);
  });

  it('sends nothing where no entry is named', async () => {
    const result = await applyNotAcceptedDiscard([], opts());

    expect(result).toEqual({ ok: true });
    expect(mockCall).not.toHaveBeenCalled();
  });

  it('tells a write the host refuses as a failure, with what the host said', async () => {
    mockCall.mockResolvedValue({ ok: false, failure: { status: 'rejected', detail: 'not now' } });

    const result = await applyNotAcceptedDiscard([LOGIN], opts());

    expect(result).toEqual({ ok: false, reason: 'other', message: 'not now' });
  });
});
