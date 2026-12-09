/**
 * Renderer-side people sync mirror — the singleton adapter over
 * `peoplePostState` / `oh.sync.snapshotPeople`. We verify:
 *   - a people broadcast with post-state names a person by id
 *   - an id the record holds no row for names nobody
 *   - a foreign entity's broadcast is ignored
 *   - post-state absent on a matching envelope clears the record
 *   - the bootstrap snapshot seeds the record when no broadcast raced it
 */

import type { SyncPeoplePostState } from '@openheaders/core/protocol';
import type { MutationEnvelope, MutatorOutcome } from '@openheaders/core/sync';
import { PEOPLE_ENTITY_TYPE, VAULT_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Person } from '@openheaders/core/types';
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

import { createPeopleSyncMirror, type SyncBroadcastPayload } from '@openheaders/ui/context';

type Handler = (event: SyncBroadcastPayload) => void;

const john: Person = { id: '01900000-0000-7000-8000-0000000000e1', name: 'John Doe', kind: 'user' };
const jane: Person = { id: '01900000-0000-7000-8000-0000000000e2', name: 'Jane Doe', kind: 'user' };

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

function postState(rows: Person[]): SyncPeoplePostState {
  return { people: { schemaVersion: 5, rows } };
}

function makeEvent(type: string, peoplePostState?: SyncPeoplePostState): SyncBroadcastPayload {
  const envelope: MutationEnvelope = {
    mutationId: `m-${Math.random()}`,
    hlc: { physicalMs: 1, logical: 0, nodeId: 'n' },
    origin: { surfaceId: 's', deviceId: 'd' },
    workspaceId: 'ws-1',
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type, id: 'people', path: 'x', value: 1 },
  };
  const outcome: MutatorOutcome = { status: 'applied' };
  return peoplePostState === undefined ? { envelope, outcome } : { envelope, outcome, peoplePostState };
}

describe('people sync mirror', () => {
  it('names a person by id once a people broadcast lands, and notifies', () => {
    const mirror = createPeopleSyncMirror('ws-1', { bootstrap: false });
    const listener = vi.fn();
    mirror.subscribeMirror(listener);
    expect(mirror.person(john.id)).toBeUndefined();

    lastHandler?.(makeEvent(PEOPLE_ENTITY_TYPE, postState([john, jane])));

    expect(mirror.person(john.id)).toEqual(john);
    expect(mirror.person(jane.id)?.name).toBe('Jane Doe');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('names nobody for an id the record holds no row for', () => {
    const mirror = createPeopleSyncMirror('ws-1', { bootstrap: false });
    lastHandler?.(makeEvent(PEOPLE_ENTITY_TYPE, postState([john])));
    expect(mirror.person(jane.id)).toBeUndefined();
  });

  it('ignores another entity type and clears on a matching envelope without post-state', () => {
    const mirror = createPeopleSyncMirror('ws-1', { bootstrap: false });
    lastHandler?.(makeEvent(PEOPLE_ENTITY_TYPE, postState([john])));
    lastHandler?.(makeEvent(VAULT_ENTITY_TYPE, undefined));
    expect(mirror.person(john.id)).toEqual(john);
    lastHandler?.(makeEvent(PEOPLE_ENTITY_TYPE, undefined));
    expect(mirror.person(john.id)).toBeUndefined();
  });

  it('seeds from the bootstrap snapshot scoped to the workspace', async () => {
    mockCall.mockResolvedValue({ entries: [postState([jane])] });
    const mirror = createPeopleSyncMirror('ws-1');
    await mirror.hydrated;
    expect(mockCall).toHaveBeenCalledWith('oh.sync.snapshotPeople', { workspaceId: 'ws-1' });
    expect(mirror.person(jane.id)).toEqual(jane);
  });

  it('names nobody where the workspace holds no people record', async () => {
    mockCall.mockResolvedValue({ entries: [] });
    const mirror = createPeopleSyncMirror('ws-1');
    await mirror.hydrated;
    expect(mirror.person(john.id)).toBeUndefined();
  });
});
