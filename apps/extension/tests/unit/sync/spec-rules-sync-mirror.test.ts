/**
 * Renderer-side spec-rules sync mirror — the singleton adapter over
 * `specRulesPostState` / `oh.sync.snapshotSpecRules`. We verify:
 *   - a spec-rules broadcast with a rules file lands as the live text
 *   - a foreign entity's broadcast is ignored
 *   - a broadcast that says the workspace has none clears the text, and
 *     so does a matching envelope with no post-state
 *   - the bootstrap snapshot seeds the text when no broadcast raced it,
 *     and a row that says none seeds nothing
 *   - a broadcast that lands while the snapshot is out stands over it
 */

import type { SyncSpecRulesPostState } from '@openheaders/core/protocol';
import type { MutationEnvelope, MutatorOutcome } from '@openheaders/core/sync';
import { SPEC_ENTITY_TYPE, SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID } from '@openheaders/core/sync';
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

import { createSpecRulesSyncMirror, type SyncBroadcastPayload } from '@openheaders/ui/context';

type Handler = (event: SyncBroadcastPayload) => void;

const HOUSE_RULES = '# Payments house rules\nrules:\n  operation-description: error\n';

let lastHandler: Handler | null = null;

beforeEach(() => {
  lastHandler = null;
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: Handler) => {
    if (type === 'syncBroadcast') lastHandler = handler;
    return () => undefined;
  });
  mockCall.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const holding = (text: string): SyncSpecRulesPostState => ({ specRules: { text } });
const HOLDING_NONE: SyncSpecRulesPostState = { specRules: null };

function makeEvent(
  type: string,
  specRulesPostState?: SyncSpecRulesPostState,
  workspaceId = 'ws-1',
): SyncBroadcastPayload {
  const envelope: MutationEnvelope = {
    mutationId: `m-${Math.random()}`,
    hlc: { physicalMs: 1, logical: 0, nodeId: 'n' },
    origin: { surfaceId: 's', deviceId: 'd' },
    workspaceId,
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type, id: SPEC_RULES_ID, path: 'text', value: '' },
  };
  const outcome: MutatorOutcome = { status: 'applied' };
  return { envelope, outcome, specRulesPostState } as unknown as SyncBroadcastPayload;
}

describe('spec-rules sync mirror', () => {
  it('lands a broadcast that holds a rules file as the live text and notifies', () => {
    const mirror = createSpecRulesSyncMirror('ws-1', { bootstrap: false });
    const listener = vi.fn();
    mirror.subscribeMirror(listener);
    expect(mirror.liveText()).toBeNull();
    lastHandler?.(makeEvent(SPEC_RULES_ENTITY_TYPE, holding(HOUSE_RULES)));
    expect(mirror.liveText()).toBe(HOUSE_RULES);
    expect(mirror.getMirror()).toEqual({ text: HOUSE_RULES });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps an empty text as a rules file with no text', () => {
    const mirror = createSpecRulesSyncMirror('ws-1', { bootstrap: false });
    lastHandler?.(makeEvent(SPEC_RULES_ENTITY_TYPE, holding('')));
    expect(mirror.liveText()).toBe('');
    expect(mirror.getMirror()).toEqual({ text: '' });
  });

  it('ignores another entity type and another workspace', () => {
    const mirror = createSpecRulesSyncMirror('ws-1', { bootstrap: false });
    lastHandler?.(makeEvent(SPEC_RULES_ENTITY_TYPE, holding(HOUSE_RULES)));
    lastHandler?.(makeEvent(SPEC_ENTITY_TYPE, undefined));
    lastHandler?.(makeEvent(SPEC_RULES_ENTITY_TYPE, HOLDING_NONE, 'ws-2'));
    expect(mirror.liveText()).toBe(HOUSE_RULES);
  });

  it('clears the text on a broadcast that says the workspace has none, and notifies', () => {
    const mirror = createSpecRulesSyncMirror('ws-1', { bootstrap: false });
    lastHandler?.(makeEvent(SPEC_RULES_ENTITY_TYPE, holding(HOUSE_RULES)));
    const listener = vi.fn();
    mirror.subscribeMirror(listener);
    lastHandler?.(makeEvent(SPEC_RULES_ENTITY_TYPE, HOLDING_NONE));
    expect(mirror.getMirror()).toBeNull();
    expect(mirror.liveText()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('clears the text on a matching envelope without post-state', () => {
    const mirror = createSpecRulesSyncMirror('ws-1', { bootstrap: false });
    lastHandler?.(makeEvent(SPEC_RULES_ENTITY_TYPE, holding(HOUSE_RULES)));
    lastHandler?.(makeEvent(SPEC_RULES_ENTITY_TYPE, undefined));
    expect(mirror.liveText()).toBeNull();
  });

  it('seeds from the bootstrap snapshot scoped to the workspace', async () => {
    mockCall.mockResolvedValue({ entries: [holding(HOUSE_RULES)] });
    const mirror = createSpecRulesSyncMirror('ws-1');
    await mirror.hydrated;
    expect(mockCall).toHaveBeenCalledWith('oh.sync.snapshotSpecRules', { workspaceId: 'ws-1' });
    expect(mirror.liveText()).toBe(HOUSE_RULES);
  });

  it('seeds nothing from a snapshot with no row, or with a row that says none', async () => {
    mockCall.mockResolvedValue({ entries: [] });
    const empty = createSpecRulesSyncMirror('ws-1');
    await empty.hydrated;
    expect(empty.getMirror()).toBeNull();

    mockCall.mockResolvedValue({ entries: [HOLDING_NONE] });
    const none = createSpecRulesSyncMirror('ws-1');
    await none.hydrated;
    expect(none.getMirror()).toBeNull();
  });

  it('lets a removal that lands while the snapshot is out stand over the snapshot’s text', async () => {
    let answer: (resp: { entries: SyncSpecRulesPostState[] }) => void = () => undefined;
    mockCall.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const mirror = createSpecRulesSyncMirror('ws-1');
    lastHandler?.(makeEvent(SPEC_RULES_ENTITY_TYPE, HOLDING_NONE));
    answer({ entries: [holding(HOUSE_RULES)] });
    await mirror.hydrated;
    expect(mirror.liveText()).toBeNull();
  });
});
