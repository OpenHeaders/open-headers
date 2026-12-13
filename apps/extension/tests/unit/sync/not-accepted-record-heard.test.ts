/**
 * A page's ear for every workspace's "Not accepted" record. Pins:
 *   - a record's write is heard with the workspace it is of and the
 *     entries the host tells, whichever workspace that is;
 *   - a write of another kind of item is not heard;
 *   - a record told as gone is heard as holding no entry;
 *   - after the unsubscribe nothing more is heard.
 */

import type { MutationEnvelope, NotAcceptedEntry } from '@openheaders/core/sync';
import { NOT_ACCEPTED_ENTITY_TYPE, REQUEST_ENTITY_TYPE } from '@openheaders/core/sync';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSubscribe } = vi.hoisted(() => ({ mockSubscribe: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(),
    subscribe: mockSubscribe,
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { onNotAcceptedRecordTold, type SyncBroadcastPayload } from '@openheaders/ui/context';

type Handler = (event: SyncBroadcastPayload) => void;

const JOHN = '01900000-0000-7000-8000-0000000000e1';

function envelopeOf(type: string, workspaceId: string): MutationEnvelope {
  return {
    mutationId: `m-${type}-${workspaceId}`,
    hlc: { physicalMs: 1, logical: 0, nodeId: 'n' },
    origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
    workspaceId,
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type, id: 'item', path: 'name', value: 'Log in' },
  };
}

const login: NotAcceptedEntry = {
  itemType: REQUEST_ENTITY_TYPE,
  itemId: 'req-login',
  name: 'Log in',
  writes: [envelopeOf(REQUEST_ENTITY_TYPE, 'ws-team')],
  refusedAt: 2_000,
};

const handlers = new Set<Handler>();
const hostTells = (event: SyncBroadcastPayload): void => {
  for (const handler of handlers) handler(event);
};

let heard: { workspaceId: string; entries: readonly NotAcceptedEntry[] }[];
const listen = (): (() => void) =>
  onNotAcceptedRecordTold((workspaceId, entries) => heard.push({ workspaceId, entries }));

beforeEach(() => {
  handlers.clear();
  heard = [];
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: Handler) => {
    if (type !== 'syncBroadcast') return () => undefined;
    handlers.add(handler);
    return () => handlers.delete(handler);
  });
});

describe("a page's ear for every workspace's record", () => {
  it("hears a record's write with its workspace and the entries the host tells", () => {
    listen();

    hostTells({
      envelope: envelopeOf(NOT_ACCEPTED_ENTITY_TYPE, 'ws-team'),
      outcome: { status: 'applied' },
      notAcceptedPostState: { entries: [login] },
    });
    hostTells({
      envelope: envelopeOf(NOT_ACCEPTED_ENTITY_TYPE, 'ws-personal'),
      outcome: { status: 'applied' },
      notAcceptedPostState: { entries: [] },
    });

    expect(heard).toEqual([
      { workspaceId: 'ws-team', entries: [login] },
      { workspaceId: 'ws-personal', entries: [] },
    ]);
  });

  it('does not hear a write of another kind of item', () => {
    listen();

    hostTells({ envelope: envelopeOf(REQUEST_ENTITY_TYPE, 'ws-team'), outcome: { status: 'applied' } });

    expect(heard).toEqual([]);
  });

  it('hears a record told as gone as holding no entry', () => {
    listen();

    hostTells({ envelope: envelopeOf(NOT_ACCEPTED_ENTITY_TYPE, 'ws-team'), outcome: { status: 'applied' } });

    expect(heard).toEqual([{ workspaceId: 'ws-team', entries: [] }]);
  });

  it('hears nothing more once it stopped listening', () => {
    const stop = listen();
    stop();

    hostTells({
      envelope: envelopeOf(NOT_ACCEPTED_ENTITY_TYPE, 'ws-team'),
      outcome: { status: 'applied' },
      notAcceptedPostState: { entries: [login] },
    });

    expect(heard).toEqual([]);
  });
});
