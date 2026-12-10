/**
 * Renderer-side "Not accepted" sync mirror — the singleton adapter over
 * `notAcceptedPostState` / `oh.sync.snapshotNotAccepted`. We verify:
 *   - a broadcast of the record tells its entries, in the host's order
 *   - the entries are the same array until the host tells them again
 *   - a foreign entity's broadcast and another workspace's are ignored
 *   - post-state absent on a matching envelope clears the entries
 *   - the bootstrap snapshot seeds the entries, scoped to the workspace
 */

import type { SyncNotAcceptedPostState } from '@openheaders/core/protocol';
import type { MutationEnvelope, MutatorOutcome, NotAcceptedEntry } from '@openheaders/core/sync';
import { NOT_ACCEPTED_ENTITY_TYPE, REQUEST_ENTITY_TYPE, VAULT_ENTITY_TYPE } from '@openheaders/core/sync';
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

import { createNotAcceptedSyncMirror, type SyncBroadcastPayload } from '@openheaders/ui/context';

type Handler = (event: SyncBroadcastPayload) => void;

const JOHN = '01900000-0000-7000-8000-0000000000e1';

function envelopeOf(type: string, workspaceId = 'ws-1'): MutationEnvelope {
  return {
    mutationId: `m-${Math.random()}`,
    hlc: { physicalMs: 1, logical: 0, nodeId: 'n' },
    origin: { surfaceId: 's', deviceId: 'd' },
    workspaceId,
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type, id: 'not-accepted', path: 'x', value: 1 },
  };
}

/** A rename John Doe made on this host and the server refused. */
function renamed(id: string, name: string, refusedAt: number): NotAcceptedEntry {
  return {
    itemType: REQUEST_ENTITY_TYPE,
    itemId: id,
    name,
    writes: [
      {
        ...envelopeOf(REQUEST_ENTITY_TYPE),
        origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
        body: { kind: 'setField', type: REQUEST_ENTITY_TYPE, id, path: 'name', value: name },
      },
    ],
    refusedAt,
    act: 'request:update',
  };
}

const login = renamed('req-login', 'Log in', 2_000);
const search = renamed('req-search', 'Search', 1_000);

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

function makeEvent(
  type: string,
  notAcceptedPostState?: SyncNotAcceptedPostState,
  workspaceId = 'ws-1',
): SyncBroadcastPayload {
  const envelope = envelopeOf(type, workspaceId);
  const outcome: MutatorOutcome = { status: 'applied' };
  return notAcceptedPostState === undefined ? { envelope, outcome } : { envelope, outcome, notAcceptedPostState };
}

describe('"Not accepted" sync mirror', () => {
  it('holds no entry before the host tells any', () => {
    const mirror = createNotAcceptedSyncMirror('ws-1', { bootstrap: false });
    expect(mirror.entries()).toEqual([]);
    expect(mirror.entries()).toBe(mirror.entries());
  });

  it("tells the record's entries in the host's order once a broadcast lands, and notifies", () => {
    const mirror = createNotAcceptedSyncMirror('ws-1', { bootstrap: false });
    const listener = vi.fn();
    mirror.subscribeMirror(listener);

    lastHandler?.(makeEvent(NOT_ACCEPTED_ENTITY_TYPE, { entries: [login, search] }));

    expect(mirror.entries()).toEqual([login, search]);
    expect(mirror.entries()).toBe(mirror.entries());
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('holds what the host told last: an entry discarded is gone', () => {
    const mirror = createNotAcceptedSyncMirror('ws-1', { bootstrap: false });
    lastHandler?.(makeEvent(NOT_ACCEPTED_ENTITY_TYPE, { entries: [login, search] }));
    lastHandler?.(makeEvent(NOT_ACCEPTED_ENTITY_TYPE, { entries: [login] }));
    expect(mirror.entries()).toEqual([login]);
  });

  it("ignores another entity type and another workspace's record, and clears on a matching envelope without post-state", () => {
    const mirror = createNotAcceptedSyncMirror('ws-1', { bootstrap: false });
    lastHandler?.(makeEvent(NOT_ACCEPTED_ENTITY_TYPE, { entries: [login] }));

    lastHandler?.(makeEvent(VAULT_ENTITY_TYPE, undefined));
    lastHandler?.(makeEvent(NOT_ACCEPTED_ENTITY_TYPE, { entries: [search] }, 'ws-2'));
    expect(mirror.entries()).toEqual([login]);

    lastHandler?.(makeEvent(NOT_ACCEPTED_ENTITY_TYPE, undefined));
    expect(mirror.entries()).toEqual([]);
  });

  it('seeds from the bootstrap snapshot scoped to the workspace', async () => {
    mockCall.mockResolvedValue({ entries: [{ entries: [login, search] }] });
    const mirror = createNotAcceptedSyncMirror('ws-1');
    await mirror.hydrated;
    expect(mockCall).toHaveBeenCalledWith('oh.sync.snapshotNotAccepted', { workspaceId: 'ws-1' });
    expect(mirror.entries()).toEqual([login, search]);
  });

  it('holds no entry where the workspace holds no record', async () => {
    mockCall.mockResolvedValue({ entries: [] });
    const mirror = createNotAcceptedSyncMirror('ws-1');
    await mirror.hydrated;
    expect(mirror.entries()).toEqual([]);
  });
});
