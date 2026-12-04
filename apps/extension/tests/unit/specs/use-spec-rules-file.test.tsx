// @vitest-environment jsdom
/**
 * The workspace's rules file as a page reads it — not known until the
 * mirror has its first answer; then the text, or none; a save and a
 * removal broadcast afterwards are followed; a broadcast that lands
 * before the snapshot answers makes the file known at once; a page
 * with no workspace knows nothing, and a change of workspace starts
 * over.
 */

import type { SyncSpecRulesPostState } from '@openheaders/core/protocol';
import type { MutationEnvelope, MutatorOutcome } from '@openheaders/core/sync';
import { SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID } from '@openheaders/core/sync';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSubscribe, mockCall } = vi.hoisted(() => ({
  mockSubscribe: vi.fn(),
  mockCall: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: mockSubscribe,
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { disposeAllSpecRulesSyncMirrors, type SyncBroadcastPayload } from '@openheaders/ui/context';
import { useSpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';

type Handler = (event: SyncBroadcastPayload) => void;
type Snapshot = { entries: SyncSpecRulesPostState[] };

const HOUSE_RULES = '# Payments house rules\nrules:\n  operation-description: error\n';
const LATER_RULES = `${HOUSE_RULES}  operation-tags: warn\n`;

const handlers: Handler[] = [];
/** Each snapshot asked, by workspace, until the case answers it. */
const snapshots: Array<{ workspaceId: string; answer(resp: Snapshot): Promise<void> }> = [];

beforeEach(() => {
  handlers.length = 0;
  snapshots.length = 0;
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: Handler) => {
    if (type === 'syncBroadcast') handlers.push(handler);
    return () => undefined;
  });
  mockCall.mockReset();
  mockCall.mockImplementation(
    (_type: string, payload: { workspaceId: string }) =>
      new Promise<Snapshot>((resolve) => {
        snapshots.push({
          workspaceId: payload.workspaceId,
          answer: async (resp) => {
            await act(async () => resolve(resp));
          },
        });
      }),
  );
});

afterEach(() => {
  cleanup();
  disposeAllSpecRulesSyncMirrors();
  vi.restoreAllMocks();
});

function broadcast(specRules: SyncSpecRulesPostState['specRules'], workspaceId = 'ws-1'): void {
  const envelope: MutationEnvelope = {
    mutationId: `m-${Math.random()}`,
    hlc: { physicalMs: 1, logical: 0, nodeId: 'n' },
    origin: { surfaceId: 's', deviceId: 'd' },
    workspaceId,
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type: SPEC_RULES_ENTITY_TYPE, id: SPEC_RULES_ID, path: 'text', value: '' },
  };
  const outcome: MutatorOutcome = { status: 'applied' };
  const event = { envelope, outcome, specRulesPostState: { specRules } } as unknown as SyncBroadcastPayload;
  act(() => {
    for (const handler of handlers) handler(event);
  });
}

const mount = (workspaceId: string | null) =>
  renderHook(({ id }: { id: string | null }) => useSpecRulesFile(id), { initialProps: { id: workspaceId } });

describe('useSpecRulesFile', () => {
  it('is not known until the mirror’s first answer, then holds the workspace’s text', async () => {
    const { result } = mount('ws-1');
    expect(result.current).toEqual({ known: false });
    expect(snapshots.map((s) => s.workspaceId)).toEqual(['ws-1']);
    await snapshots[0].answer({ entries: [{ specRules: { text: HOUSE_RULES } }] });
    expect(result.current).toEqual({ known: true, text: HOUSE_RULES });
  });

  it('is known with none where the workspace has no rules file', async () => {
    const { result } = mount('ws-1');
    await snapshots[0].answer({ entries: [] });
    expect(result.current).toEqual({ known: true, text: null });
  });

  it('follows a save and a removal, and keeps what it holds when nothing changed', async () => {
    const { result } = mount('ws-1');
    await snapshots[0].answer({ entries: [{ specRules: { text: HOUSE_RULES } }] });
    const first = result.current;

    broadcast({ text: HOUSE_RULES });
    expect(result.current).toBe(first);

    broadcast({ text: LATER_RULES });
    expect(result.current).toEqual({ known: true, text: LATER_RULES });

    broadcast(null);
    expect(result.current).toEqual({ known: true, text: null });

    broadcast({ text: HOUSE_RULES });
    expect(result.current).toEqual({ known: true, text: HOUSE_RULES });
  });

  it('is known at once by a broadcast that lands before the snapshot answers', async () => {
    const { result } = mount('ws-1');
    broadcast({ text: LATER_RULES });
    expect(result.current).toEqual({ known: true, text: LATER_RULES });
    await snapshots[0].answer({ entries: [{ specRules: { text: HOUSE_RULES } }] });
    expect(result.current).toEqual({ known: true, text: LATER_RULES });
  });

  it('knows nothing with no workspace, and starts over when the workspace changes', async () => {
    const { result, rerender } = mount(null);
    expect(result.current).toEqual({ known: false });
    expect(snapshots).toHaveLength(0);

    rerender({ id: 'ws-1' });
    await snapshots[0].answer({ entries: [{ specRules: { text: HOUSE_RULES } }] });
    expect(result.current).toEqual({ known: true, text: HOUSE_RULES });

    rerender({ id: 'ws-2' });
    expect(result.current).toEqual({ known: false });
    broadcast({ text: LATER_RULES }, 'ws-1');
    expect(result.current).toEqual({ known: false });
    await snapshots[1].answer({ entries: [] });
    expect(result.current).toEqual({ known: true, text: null });
  });
});
