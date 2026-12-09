// @vitest-environment jsdom
/**
 * The workspace's rules file as a page writes it — a save writes the
 * text whole into the workspace the surface shows, an empty text
 * included; a text past the longest a workspace holds is answered
 * `too-long` and nothing is fired; a removal unsets the text; with no
 * workspace shown both answer the one failure and fire nothing; the
 * hook's two writes keep their identity while the workspace stands and
 * follow it when it changes.
 */

import { SPEC_RULES_TEXT_MAX_LENGTH } from '@openheaders/core/schemas';
import type { MutationBatch } from '@openheaders/core/sync';
import { SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID, SPEC_RULES_TEXT_PATH } from '@openheaders/core/sync';
import { cleanup, renderHook } from '@testing-library/react';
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

import { NO_WORKSPACE_FAILURE } from '@openheaders/ui/shared/hooks/mutators/use-guarded-mutation';
import { useSpecRulesMutator } from '@openheaders/ui/shared/hooks/mutators/useSpecRulesMutator';

const HOUSE_RULES = '# Payments house rules\nrules:\n  operation-description: error\n';

const firedBatches = (): MutationBatch[] =>
  mockCall.mock.calls.map(([, payload]) => (payload as { batch: MutationBatch }).batch);

function mount(workspaceId: string | null) {
  return renderHook(
    ({ shown }: { shown: string | null }) => useSpecRulesMutator({ workspaceId: shown, surfaceId: 'workbench' }),
    {
      initialProps: { shown: workspaceId },
    },
  );
}

beforeEach(() => {
  mockCall.mockReset();
  mockCall.mockResolvedValue({ ok: true, outcomes: [] });
});

afterEach(cleanup);

describe('useSpecRulesMutator', () => {
  it('saves the text whole into the workspace the surface shows', async () => {
    const { result } = mount('ws-payments');
    expect(await result.current.saveText(HOUSE_RULES)).toEqual({ ok: true });
    expect(mockCall).toHaveBeenCalledTimes(1);
    expect(mockCall.mock.calls[0][0]).toBe('oh.sync.apply');
    const [batch] = firedBatches();
    expect(batch.mutations).toHaveLength(1);
    expect(batch.mutations[0].workspaceId).toBe('ws-payments');
    expect(batch.mutations[0].body).toEqual({
      kind: 'setField',
      type: SPEC_RULES_ENTITY_TYPE,
      id: SPEC_RULES_ID,
      path: SPEC_RULES_TEXT_PATH,
      value: HOUSE_RULES,
    });
  });

  it('saves an empty text as a rules file with no text, never as a removal', async () => {
    const { result } = mount('ws-payments');
    expect(await result.current.saveText('')).toEqual({ ok: true });
    expect(firedBatches()[0].mutations[0].body).toMatchObject({ kind: 'setField', value: '' });
  });

  it('answers too-long for a text past the longest a workspace holds, and fires nothing', async () => {
    const { result } = mount('ws-payments');
    const tooLong = 'r'.repeat(SPEC_RULES_TEXT_MAX_LENGTH + 1);
    expect(await result.current.saveText(tooLong)).toEqual({ ok: false, reason: 'too-long' });
    expect(mockCall).not.toHaveBeenCalled();
  });

  it('removes the rules file by unsetting its text', async () => {
    const { result } = mount('ws-payments');
    expect(await result.current.remove()).toEqual({ ok: true });
    const [batch] = firedBatches();
    expect(batch.mutations).toHaveLength(1);
    expect(batch.mutations[0].workspaceId).toBe('ws-payments');
    expect(batch.mutations[0].body).toEqual({
      kind: 'unsetField',
      type: SPEC_RULES_ENTITY_TYPE,
      id: SPEC_RULES_ID,
      path: SPEC_RULES_TEXT_PATH,
    });
  });

  it('hands a failed write back as it was answered', async () => {
    mockCall.mockResolvedValue({ ok: false, failure: { detail: 'store unavailable' } });
    const { result } = mount('ws-payments');
    expect(await result.current.saveText(HOUSE_RULES)).toEqual({
      ok: false,
      reason: 'other',
      message: 'store unavailable',
    });
    expect(await result.current.remove()).toEqual({ ok: false, reason: 'other', message: 'store unavailable' });
  });

  it('answers the one failure and fires nothing while no workspace is shown', async () => {
    const { result } = mount(null);
    expect(await result.current.saveText(HOUSE_RULES)).toBe(NO_WORKSPACE_FAILURE);
    expect(await result.current.remove()).toBe(NO_WORKSPACE_FAILURE);
    expect(mockCall).not.toHaveBeenCalled();
  });

  it('keeps its writes while the workspace stands, and follows the workspace when it changes', async () => {
    const { result, rerender } = mount('ws-payments');
    const first = result.current;
    rerender({ shown: 'ws-payments' });
    expect(result.current).toBe(first);

    rerender({ shown: 'ws-billing' });
    expect(result.current.saveText).not.toBe(first.saveText);
    expect(result.current.remove).not.toBe(first.remove);
    await result.current.saveText(HOUSE_RULES);
    expect(firedBatches()[0].mutations[0].workspaceId).toBe('ws-billing');
  });
});
