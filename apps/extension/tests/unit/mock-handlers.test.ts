/**
 * Running a mock from the service worker (the mocks plan — a mock never
 * runs in the browser): the ten calls answered by the engine's route
 * with no door here; a call that names a place leaves on that backend's
 * wire as one delegated frame, carrying the mock of this worker's own
 * copy and the values this worker resolved; and the place's two frames
 * relayed to the worker's pages.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  broadcast: vi.fn(),
  wsRequest: vi.fn<(message: { type: string }, options: Record<string, unknown>) => Promise<unknown>>(),
  connected: new Set<string>(),
}));

vi.mock('@utils/bridge', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@utils/bridge')>()),
  broadcast: h.broadcast,
}));
vi.mock('@openheaders/oracle/sync/client/wire-request', () => ({ wsRequest: h.wsRequest }));
vi.mock(import('@openheaders/oracle/sync/client/backend-connection-manager'), async (importOriginal) => ({
  ...(await importOriginal()),
  isBackendConnected: (backendId: string) => h.connected.has(backendId),
}));

import { resetBackendMockPlaces, setBackendRunsMocks } from '@openheaders/core/backends';
import { buildAddMockBatch } from '@openheaders/core/sync-builders/mutations/mock-mutations';
import { buildSetWorkspaceVarBatch } from '@openheaders/core/sync-builders/mutations/workspace-variables-mutations';
import type { Mock } from '@openheaders/core/types';
import { MOCK_RPC_TYPES } from '@openheaders/oracle/live/mock-route/route';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
  nextSwMutatorContextForWorkspace,
} from '@openheaders/oracle/sync/service';
import { handleIncomingDelegatedMockFrame } from '@/background/delegated-mock-relay';
import { mockHandlers } from '@/background/modules/message-handler/handlers/mocks';
import type { HandlerArgs } from '@/background/modules/message-handler/types';
import { installBackingStorage } from '../helpers/chrome-storage-backing';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../helpers/identity-snapshot';

const WORKSPACE = 'ws-mocks';
const MOCK = 'mock0001';
const PLACE = 'backend-desktop-app';

const mock: Mock = {
  schemaVersion: 5,
  uid: MOCK,
  path: 'mocks/notes-mock0001',
  name: 'Notes',
  key: 'notes',
  port: 8141,
  allowedOrigins: [],
  routes: [
    {
      uid: 'route001',
      kind: 'answers',
      method: 'GET',
      path: '/notes/:id',
      answers: [
        {
          uid: 'answer01',
          name: 'Otherwise',
          when: [],
          status: 200,
          headers: [],
          body: '{"host":"{{host}}","id":"{{call.path.id}}","kept":"{{nothing}}"}',
        },
      ],
    },
  ],
};

const WRITES = ['startMock', 'updateMock', 'refreshMockValues', 'compareMock', 'clearMockState', 'stopMock'];

const EMPTY_READS: Array<[string, Record<string, unknown>]> = [
  ['listRunningMocks', { mocks: [] }],
  ['getMockCalls', { startedAt: null, calls: [] }],
  ['getMockCallDetail', { detail: null }],
  ['getMockState', { lists: null }],
];

function context() {
  const ctx = nextSwMutatorContextForWorkspace(WORKSPACE);
  if (!ctx) throw new Error('no sync service for the workspace');
  return ctx;
}

async function seed(): Promise<void> {
  await applySyncRequest({ type: 'oh.sync.apply', batch: buildAddMockBatch(mock, context()).batch }, 'person');
  const variable = { uid: 'var00001', name: 'host', value: 'openheaders.io', type: 'default' as const };
  await applySyncRequest(
    { type: 'oh.sync.apply', batch: buildSetWorkspaceVarBatch({ variable }, context()).batch },
    'person',
  );
}

async function ask(type: string, extra: Record<string, unknown> = {}): Promise<unknown> {
  const handler = (mockHandlers as Record<string, (args: HandlerArgs) => boolean | undefined>)[type];
  const respond = vi.fn();
  handler({
    message: { type, workspaceId: WORKSPACE, mockUid: MOCK, seq: 1, ...extra },
    sender: {} as chrome.runtime.MessageSender,
    respond,
    ctx: {},
  } as unknown as HandlerArgs);
  await vi.waitFor(() => expect(respond).toHaveBeenCalled());
  return respond.mock.calls[0][0];
}

const atPlace = { executionPlace: { backendId: PLACE } };

beforeEach(async () => {
  h.broadcast.mockReset();
  h.wsRequest.mockReset();
  h.connected.clear();
  installBackingStorage();
  installTestIdentitySnapshot();
  await resetBackendMockPlaces();
  __initSyncServiceForTests(WORKSPACE);
});

afterEach(() => {
  disposeSyncService();
  clearTestIdentitySnapshot();
});

describe('the worker’s mock handlers', () => {
  it('answers the ten calls', () => {
    expect(Object.keys(mockHandlers).sort()).toEqual([...MOCK_RPC_TYPES].sort());
  });

  it('a call that names no place is answered as a host that runs no mocks, and nothing leaves', async () => {
    await seed();
    for (const type of WRITES) expect(await ask(type)).toEqual({ success: false, reason: 'no-place' });
    for (const [type, empty] of EMPTY_READS) expect(await ask(type)).toEqual(empty);
    expect(h.wsRequest).not.toHaveBeenCalled();
  });

  it('Start at a named place leaves on that backend with the mock of this worker’s copy and its values', async () => {
    await seed();
    h.connected.add(PLACE);
    await setBackendRunsMocks(PLACE, true);
    h.wsRequest.mockResolvedValue({ success: true, port: 8141, addresses: ['127.0.0.1', '::1'] });

    const answer = await ask('startMock', { ...atPlace, environmentId: null });

    expect(answer).toEqual({ success: true, port: 8141, addresses: ['127.0.0.1', '::1'] });
    expect(h.wsRequest).toHaveBeenCalledExactlyOnceWith(
      { type: 'delegateMockStart' },
      { backendId: PLACE, timeoutMs: 15_000, serialized: expect.any(String) },
    );
    const [, options] = h.wsRequest.mock.calls[0];
    expect(JSON.parse(String(options.serialized))).toEqual({
      type: 'delegateMockStart',
      workspaceId: WORKSPACE,
      mock,
      values: { host: 'openheaders.io' },
    });
  });

  it('a read at a named place asks it and answers what it gave', async () => {
    h.connected.add(PLACE);
    await setBackendRunsMocks(PLACE, true);
    const running = {
      workspaceId: WORKSPACE,
      mockUid: MOCK,
      name: 'Notes',
      port: 8141,
      addresses: ['127.0.0.1'],
      startedAt: 1_764_500_000_000,
    };
    h.wsRequest.mockResolvedValue({ mocks: [running] });

    expect(await ask('listRunningMocks', atPlace)).toEqual({ mocks: [running] });
    expect(h.wsRequest.mock.calls[0][0]).toEqual({ type: 'delegateMockList' });
  });

  it('a named place whose wire is down, or that did not say it runs mocks, is said so and nothing leaves', async () => {
    await seed();
    expect(await ask('startMock', atPlace)).toEqual({ success: false, reason: 'place-unreachable' });
    expect(await ask('getMockState', atPlace)).toEqual({ lists: null, refused: { reason: 'place-unreachable' } });

    h.connected.add(PLACE);
    expect(await ask('startMock', atPlace)).toEqual({ success: false, reason: 'no-place' });
    expect(await ask('getMockState', atPlace)).toEqual({ lists: null, refused: { reason: 'no-place' } });
    expect(h.wsRequest).not.toHaveBeenCalled();
  });

  it('the place’s refusal reaches the page in the place’s words', async () => {
    await seed();
    h.connected.add(PLACE);
    await setBackendRunsMocks(PLACE, true);
    h.wsRequest.mockRejectedValue(new Error('Running requests from other devices is turned off on this server.'));

    expect(await ask('startMock', atPlace)).toEqual({
      success: false,
      reason: 'place-refused',
      error: 'Running requests from other devices is turned off on this server.',
    });
  });
});

describe('the delegated mock relay', () => {
  const TICK = { workspaceId: WORKSPACE, mockUid: MOCK, startedAt: 1_764_500_000_000, latestSeq: 12 };

  it('tells the pages that what runs at a place changed, carrying nothing', () => {
    expect(handleIncomingDelegatedMockFrame({ type: 'delegatedMocksChanged', payload: {} })).toBe(true);
    expect(h.broadcast).toHaveBeenCalledExactlyOnceWith('runningMocksChanged');
  });

  it('tells the pages of the calls a mock took, by its latest number', () => {
    expect(handleIncomingDelegatedMockFrame({ type: 'delegatedMockCallsChanged', payload: TICK })).toBe(true);
    expect(h.broadcast).toHaveBeenCalledExactlyOnceWith('mockCallsChanged', TICK);
  });

  it('drops a calls frame that does not hold, and leaves every other frame to the next handler', () => {
    expect(
      handleIncomingDelegatedMockFrame({ type: 'delegatedMockCallsChanged', payload: { ...TICK, latestSeq: 'many' } }),
    ).toBe(true);
    expect(handleIncomingDelegatedMockFrame({ type: 'delegatedMockCallsChanged' })).toBe(true);
    expect(handleIncomingDelegatedMockFrame({ type: 'delegatedSocketEvent', payload: TICK })).toBe(false);
    expect(handleIncomingDelegatedMockFrame({ type: 'delegateMockList:response', payload: { mocks: [] } })).toBe(false);
    expect(handleIncomingDelegatedMockFrame(null)).toBe(false);
    expect(h.broadcast).not.toHaveBeenCalled();
  });
});
