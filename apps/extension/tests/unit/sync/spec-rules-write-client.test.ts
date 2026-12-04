/**
 * Renderer-side write client for the workspace's rules file.
 *
 * The spec-rules entity is a singleton (`SPEC_RULES_ID`) whose one
 * field is the file's text, written whole. We verify:
 *   - a save emits one setField carrying the text as written, an empty
 *     text included
 *   - a text at the longest a workspace holds is written, one character
 *     past it is refused at this door and nothing is fired
 *   - a removal emits one unsetField of the text
 *   - a bridge failure collapses to the `other` arm with its detail
 */

import { SPEC_RULES_TEXT_MAX_LENGTH } from '@openheaders/core/schemas';
import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import {
  advanceHlc,
  initialHlc,
  SPEC_RULES_ENTITY_TYPE,
  SPEC_RULES_ID,
  SPEC_RULES_TEXT_PATH,
} from '@openheaders/core/sync';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
import { applySpecRulesRemove, applySpecRulesSet } from '@openheaders/ui/shared/sync/spec-rules-write-client';

const HOUSE_RULES = '# Payments house rules\r\nrules:\r\n  operation-description: error\r\n';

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

const OPTS = { workspaceId: 'ws-1', surfaceId: 'workbench', context: makeContextHandle() };

const firedBatch = (): MutationBatch => (mockCall.mock.calls[0][1] as { batch: MutationBatch }).batch;

beforeEach(() => {
  mockCall.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('applySpecRulesSet', () => {
  it('emits one setField carrying the text as written', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const result = await applySpecRulesSet({ text: HOUSE_RULES }, OPTS);
    expect(result).toEqual({ ok: true });
    expect(mockCall).toHaveBeenCalledTimes(1);
    expect(mockCall.mock.calls[0][0]).toBe('oh.sync.apply');
    const batch = firedBatch();
    expect(batch.mutations).toHaveLength(1);
    expect(batch.mutations[0].workspaceId).toBe('ws-1');
    expect(batch.mutations[0].body).toEqual({
      kind: 'setField',
      type: SPEC_RULES_ENTITY_TYPE,
      id: SPEC_RULES_ID,
      path: SPEC_RULES_TEXT_PATH,
      value: HOUSE_RULES,
    });
  });

  it('writes an empty text as a rules file with no text', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    expect(await applySpecRulesSet({ text: '' }, OPTS)).toEqual({ ok: true });
    expect(firedBatch().mutations[0].body).toMatchObject({ kind: 'setField', value: '' });
  });

  it('writes a text at the longest a workspace holds and refuses one character more, firing nothing', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const longest = 'r'.repeat(SPEC_RULES_TEXT_MAX_LENGTH);
    expect(await applySpecRulesSet({ text: longest }, OPTS)).toEqual({ ok: true });
    expect(mockCall).toHaveBeenCalledTimes(1);

    mockCall.mockClear();
    expect(await applySpecRulesSet({ text: `${longest}r` }, OPTS)).toEqual({ ok: false, reason: 'too-long' });
    expect(mockCall).not.toHaveBeenCalled();
  });

  it('collapses a bridge failure onto the other arm with its detail', async () => {
    mockCall.mockResolvedValue({ ok: false, failure: { detail: 'store unavailable' } });
    const result = await applySpecRulesSet({ text: HOUSE_RULES }, OPTS);
    expect(result).toEqual({ ok: false, reason: 'other', message: 'store unavailable' });
  });
});

describe('applySpecRulesRemove', () => {
  it('emits one unsetField of the text', async () => {
    mockCall.mockResolvedValue({ ok: true, outcomes: [] });
    const result = await applySpecRulesRemove(OPTS);
    expect(result).toEqual({ ok: true });
    const batch = firedBatch();
    expect(batch.mutations).toHaveLength(1);
    expect(batch.mutations[0].body).toEqual({
      kind: 'unsetField',
      type: SPEC_RULES_ENTITY_TYPE,
      id: SPEC_RULES_ID,
      path: SPEC_RULES_TEXT_PATH,
    });
  });

  it('collapses a thrown bridge error onto the other arm with its message', async () => {
    mockCall.mockRejectedValue(new Error('runtime disconnected'));
    expect(await applySpecRulesRemove(OPTS)).toEqual({ ok: false, reason: 'other', message: 'runtime disconnected' });
  });
});
