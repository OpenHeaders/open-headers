import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  DELEGATE_MOCK_CALL_DETAIL_CHANNEL,
  DELEGATE_MOCK_CALLS_CHANNEL,
  DELEGATE_MOCK_CLEAR_CHANNEL,
  DELEGATE_MOCK_COMPARE_CHANNEL,
  DELEGATE_MOCK_LIST_CHANNEL,
  DELEGATE_MOCK_REFRESH_CHANNEL,
  DELEGATE_MOCK_START_CHANNEL,
  DELEGATE_MOCK_STATE_CHANNEL,
  DELEGATE_MOCK_STOP_CHANNEL,
  DELEGATE_MOCK_UPDATE_CHANNEL,
  DELEGATED_MOCK_READ_CHANNELS,
  DELEGATED_MOCK_WRITE_CHANNELS,
  isDelegatedMockChannel,
  parseDelegatedMockAnswer,
  parseDelegatedMockCallsChanged,
  parseDelegatedMockFrame,
  SyncWelcomeMessageSchema,
} from '../../src/protocol';
import { makeMock, makeRoute } from '../mock/fixtures';

const WORKSPACE = 'workspace-notes';
const target = { workspaceId: WORKSPACE, mockUid: 'mock0001' };
const handed = {
  workspaceId: WORKSPACE,
  mock: makeMock(),
  values: { host: 'openheaders.io', 'vault.token': 's3cret' },
};

function errorOf(message: Record<string, unknown>): string {
  const parsed = parseDelegatedMockFrame(message);
  return parsed.ok ? '' : parsed.error;
}

describe('the delegated mock channels', () => {
  it('names one type a call, six that write and four that read', () => {
    const all = [...DELEGATED_MOCK_WRITE_CHANNELS, ...DELEGATED_MOCK_READ_CHANNELS];
    expect(new Set(all).size).toBe(10);
    expect(DELEGATED_MOCK_WRITE_CHANNELS).toHaveLength(6);
    expect(DELEGATED_MOCK_READ_CHANNELS).toHaveLength(4);
    for (const type of all) expect(isDelegatedMockChannel(type)).toBe(true);
  });

  it('owns no context channel and nothing that is not text', () => {
    expect(isDelegatedMockChannel('startMock')).toBe(false);
    expect(isDelegatedMockChannel('delegateRequest')).toBe(false);
    expect(isDelegatedMockChannel(undefined)).toBe(false);
  });
});

describe('parseDelegatedMockFrame', () => {
  it.each([
    [{ type: DELEGATE_MOCK_START_CHANNEL, ...handed }],
    [{ type: DELEGATE_MOCK_START_CHANNEL, ...handed, port: 0 }],
    [{ type: DELEGATE_MOCK_UPDATE_CHANNEL, ...handed }],
    [{ type: DELEGATE_MOCK_REFRESH_CHANNEL, ...target, values: {} }],
    [{ type: DELEGATE_MOCK_COMPARE_CHANNEL, ...handed }],
    [{ type: DELEGATE_MOCK_CLEAR_CHANNEL, ...target }],
    [{ type: DELEGATE_MOCK_STOP_CHANNEL, ...target }],
    [{ type: DELEGATE_MOCK_LIST_CHANNEL, workspaceId: WORKSPACE }],
    [{ type: DELEGATE_MOCK_CALLS_CHANNEL, ...target }],
    [{ type: DELEGATE_MOCK_CALLS_CHANNEL, ...target, afterSeq: 12 }],
    [{ type: DELEGATE_MOCK_CALL_DETAIL_CHANNEL, ...target, seq: 3, view: 'raw' }],
    [{ type: DELEGATE_MOCK_STATE_CHANNEL, ...target }],
  ])('takes %j as written', (frame) => {
    expect(parseDelegatedMockFrame(frame)).toEqual({ ok: true, frame });
  });

  it('takes a Start that asks for the devices on the network, and refuses an ask that is no yes or no', () => {
    const frame = { type: DELEGATE_MOCK_START_CHANNEL, ...handed, otherDevices: true };
    expect(parseDelegatedMockFrame(frame)).toEqual({ ok: true, frame });
    expect(errorOf({ ...frame, otherDevices: 'network' })).toMatch(/at otherDevices: /);
  });

  it('hands the mock back with its references unresolved', () => {
    const mock = makeMock({ routes: [makeRoute({ path: '/notes/{{noteId}}' })] });
    const parsed = parseDelegatedMockFrame({ type: DELEGATE_MOCK_START_CHANNEL, ...handed, mock });
    expect(parsed).toEqual({ ok: true, frame: { type: DELEGATE_MOCK_START_CHANNEL, ...handed, mock } });
  });

  it('keeps a route of a kind this build does not know, whole', () => {
    const later = { uid: 'route999', kind: 'stream', every: 250 };
    const mock = { ...makeMock(), routes: [later] };
    const parsed = parseDelegatedMockFrame({ type: DELEGATE_MOCK_UPDATE_CHANNEL, ...handed, mock });
    expect(parsed.ok && parsed.frame.type === DELEGATE_MOCK_UPDATE_CHANNEL && parsed.frame.mock.routes).toEqual([
      later,
    ]);
  });

  it('drops a field the frame does not have', () => {
    const parsed = parseDelegatedMockFrame({ type: DELEGATE_MOCK_STOP_CHANNEL, ...target, environmentId: 'env-1' });
    expect(parsed).toEqual({ ok: true, frame: { type: DELEGATE_MOCK_STOP_CHANNEL, ...target } });
  });

  it('refuses a mock the schema refuses, naming where', () => {
    const mock = { ...makeMock(), port: 80 };
    expect(errorOf({ type: DELEGATE_MOCK_START_CHANNEL, ...handed, mock })).toMatch(
      /^Malformed delegated mock frame at mock\.port: /,
    );
  });

  it('refuses a mock with a field missing', () => {
    const { key: _key, ...keyless } = makeMock();
    expect(errorOf({ type: DELEGATE_MOCK_UPDATE_CHANNEL, ...handed, mock: keyless })).toMatch(/at mock\.key: /);
  });

  it('refuses a value that is not text', () => {
    expect(errorOf({ type: DELEGATE_MOCK_REFRESH_CHANNEL, ...target, values: { host: 8141 } })).toMatch(
      /at values\.host: /,
    );
  });

  it.each([
    ['no workspace', { type: DELEGATE_MOCK_LIST_CHANNEL }, /at workspaceId: /],
    ['an empty workspace', { type: DELEGATE_MOCK_LIST_CHANNEL, workspaceId: '' }, /at workspaceId: /],
    ['no mock named', { type: DELEGATE_MOCK_STOP_CHANNEL, workspaceId: WORKSPACE }, /at mockUid: /],
    ['a port past the last one', { type: DELEGATE_MOCK_START_CHANNEL, ...handed, port: 65536 }, /at port: /],
    ['a call number that is no count', { type: DELEGATE_MOCK_CALLS_CHANNEL, ...target, afterSeq: -1 }, /at afterSeq: /],
    [
      'a view it does not know',
      { type: DELEGATE_MOCK_CALL_DETAIL_CHANNEL, ...target, seq: 1, view: 'whole' },
      /at view: /,
    ],
    ['a call opened by no number', { type: DELEGATE_MOCK_CALL_DETAIL_CHANNEL, ...target, view: 'masked' }, /at seq: /],
  ])('refuses %s', (_name, frame, where) => {
    expect(errorOf(frame)).toMatch(where);
  });

  it('refuses a type that is not of the family', () => {
    expect(parseDelegatedMockFrame({ type: 'startMock', ...target }).ok).toBe(false);
  });
});

const SERVED_HOST = 'mocks.openheaders.io';
const SERVED_ADDRESS = 'https://mocks.openheaders.io/notes-7f3k9q2m';

describe('parseDelegatedMockAnswer', () => {
  const row = { seq: 3, at: 1_764_500_000_000, method: 'GET', path: '/notes/7', status: 200 };
  const running = {
    workspaceId: WORKSPACE,
    mockUid: 'mock0001',
    name: 'Notes',
    port: 8141,
    addresses: ['127.0.0.1', '::1'],
    startedAt: 1_764_500_000_000,
  };
  const refusal = {
    reason: 'port-in-use',
    port: 8141,
    heldBy: { workspaceId: WORKSPACE, mockUid: 'mock0002', name: 'Tasks' },
    code: 'EADDRINUSE',
  };
  const detail = {
    row: { ...row, routeUid: 'route001', answerUid: null },
    query: [{ key: 'tag', value: 'home' }],
    callHeaders: [{ key: 'Accept', value: 'application/json' }],
    replyHeaders: [],
    bodies: { call: 'e30=', callEncoding: 'base64', reply: '{"id":"7"}' },
  };

  it.each([
    [DELEGATE_MOCK_START_CHANNEL, { success: true, port: 8141, addresses: ['127.0.0.1'] }],
    [DELEGATE_MOCK_START_CHANNEL, { success: true, port: 443, addresses: [SERVED_HOST], address: SERVED_ADDRESS }],
    [
      DELEGATE_MOCK_LIST_CHANNEL,
      { mocks: [{ ...running, port: 443, addresses: [SERVED_HOST], address: SERVED_ADDRESS }] },
    ],
    [DELEGATE_MOCK_START_CHANNEL, { success: false, reason: 'bind-refused', refusal }],
    [DELEGATE_MOCK_START_CHANNEL, { success: false, reason: 'bind-refused', refusal: { ...refusal, heldBy: null } }],
    [DELEGATE_MOCK_UPDATE_CHANNEL, { success: true }],
    [DELEGATE_MOCK_REFRESH_CHANNEL, { success: false, reason: 'not-running' }],
    [DELEGATE_MOCK_COMPARE_CHANNEL, { success: true, mock: 'same', values: 'different' }],
    [DELEGATE_MOCK_COMPARE_CHANNEL, { success: false, reason: 'not-running' }],
    [DELEGATE_MOCK_CLEAR_CHANNEL, { success: true }],
    [DELEGATE_MOCK_STOP_CHANNEL, { success: false, reason: 'not-running' }],
    [DELEGATE_MOCK_LIST_CHANNEL, { mocks: [running] }],
    [DELEGATE_MOCK_CALLS_CHANNEL, { startedAt: null, calls: [] }],
    [
      DELEGATE_MOCK_CALLS_CHANNEL,
      { startedAt: 1_764_500_000_000, calls: [{ ...row, routeUid: null, answerUid: null }] },
    ],
    [
      DELEGATE_MOCK_CALLS_CHANNEL,
      {
        startedAt: 1_764_500_000_000,
        calls: [{ ...row, routeUid: null, answerUid: null }],
        events: [
          { kind: 'started', at: 1_764_500_000_000, afterSeq: 0, port: 8141 },
          { kind: 'updated', at: 1_764_500_001_000, afterSeq: 3 },
          { kind: 'stopped', at: 1_764_500_002_000, afterSeq: 3 },
        ],
      },
    ],
    [
      DELEGATE_MOCK_CALLS_CHANNEL,
      {
        startedAt: 1_764_500_000_000,
        calls: [{ ...row, routeUid: null, answerUid: null, headerNames: ['host', 'authorization'] }],
      },
    ],
    [DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { detail: null }],
    [DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { detail }],
    [DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { detail: { ...detail, bodies: null } }],
    [DELEGATE_MOCK_STATE_CHANNEL, { lists: null }],
    [
      DELEGATE_MOCK_STATE_CHANNEL,
      { lists: [{ routeUid: 'list0001', rows: [{ id: '1', tags: ['home', 2, null], done: false }, 'loose'] }] },
    ],
  ] as const)('takes the answer to %s as the place gave it: %j', (channel, answer) => {
    expect(parseDelegatedMockAnswer(channel, answer)).toEqual(answer);
  });

  it('drops a field the answer does not have', () => {
    expect(parseDelegatedMockAnswer(DELEGATE_MOCK_STOP_CHANNEL, { success: true, stoppedBy: 'user-2' })).toEqual({
      success: true,
    });
  });

  it('passes by a row of the log that is of no kind it knows, and keeps the calls and the rows beside it', () => {
    const calls = [{ ...row, routeUid: null, answerUid: null }];
    const started = { kind: 'started', at: 1_764_500_000_000, afterSeq: 0, port: 8141 };
    const answer = {
      startedAt: 1_764_500_000_000,
      calls,
      events: [
        started,
        { kind: 'faulted', at: 1_764_500_000_500, afterSeq: 1, fault: 'slow' },
        { kind: 'started', at: 1_764_500_000_600, afterSeq: 1 },
        { kind: 'stopped', at: 1_764_500_001_000, afterSeq: 3, by: 'user-2' },
        'loose',
      ],
    };
    expect(parseDelegatedMockAnswer(DELEGATE_MOCK_CALLS_CHANNEL, answer)).toEqual({
      startedAt: 1_764_500_000_000,
      calls,
      events: [started, { kind: 'stopped', at: 1_764_500_001_000, afterSeq: 3 }],
    });
  });

  it('passes by header names of a shape it does not read, and keeps the call that carries them', () => {
    const call = { ...row, routeUid: null, answerUid: null };
    const answer = {
      startedAt: 1_764_500_000_000,
      calls: [
        { ...call, headerNames: [{ name: 'host', count: 2 }] },
        { ...call, seq: 4, headerNames: 'host' },
        { ...call, seq: 5, headerNames: ['host'] },
      ],
    };
    const held = parseDelegatedMockAnswer(DELEGATE_MOCK_CALLS_CHANNEL, answer);
    expect(held?.calls.map((each) => each.seq)).toEqual([3, 4, 5]);
    expect(held?.calls.map((each) => each.headerNames)).toEqual([undefined, undefined, ['host']]);
  });

  it('passes by a whole address of a shape it does not read, and keeps the answer that carries it', () => {
    const started = { success: true, port: 443, addresses: [SERVED_HOST] };
    const odd = { host: SERVED_HOST, path: '/notes-7f3k9q2m' };
    expect(parseDelegatedMockAnswer(DELEGATE_MOCK_START_CHANNEL, { ...started, address: odd })).toEqual(started);
    const listed = parseDelegatedMockAnswer(DELEGATE_MOCK_LIST_CHANNEL, {
      mocks: [
        { ...running, address: odd },
        { ...running, mockUid: 'mock0002', address: SERVED_ADDRESS },
      ],
    });
    expect(listed?.mocks.map((each) => [each.mockUid, each.address])).toEqual([
      ['mock0001', undefined],
      ['mock0002', SERVED_ADDRESS],
    ]);
  });

  it('keeps a running row’s word that its place holds callers to a key, and passes by one it does not read', () => {
    const listed = parseDelegatedMockAnswer(DELEGATE_MOCK_LIST_CHANNEL, {
      mocks: [
        { ...running, requiresKey: true },
        { ...running, mockUid: 'mock0002' },
        { ...running, mockUid: 'mock0003', requiresKey: 'x-api-key' },
      ],
    });
    expect(listed?.mocks.map((each) => [each.mockUid, each.requiresKey])).toEqual([
      ['mock0001', true],
      ['mock0002', undefined],
      ['mock0003', undefined],
    ]);
  });

  it('keeps a running row’s word of whether it was started for other devices, and passes by one it does not read', () => {
    const network = { ...running, addresses: ['127.0.0.1', '::1', '192.168.1.20'] };
    const listed = parseDelegatedMockAnswer(DELEGATE_MOCK_LIST_CHANNEL, {
      mocks: [
        { ...network, otherDevices: true },
        { ...running, mockUid: 'mock0002', otherDevices: false },
        { ...running, mockUid: 'mock0003' },
        { ...network, mockUid: 'mock0004', otherDevices: 'network' },
      ],
    });
    expect(listed?.mocks.map((each) => [each.mockUid, each.otherDevices, each.addresses.length])).toEqual([
      ['mock0001', true, 3],
      ['mock0002', false, 2],
      ['mock0003', undefined, 2],
      ['mock0004', undefined, 3],
    ]);
  });

  it('keeps a running row’s word of whose values it answers with, and passes by one it does not read', () => {
    const listed = parseDelegatedMockAnswer(DELEGATE_MOCK_LIST_CHANNEL, {
      mocks: [
        { ...running, valuesBy: { you: true } },
        { ...running, mockUid: 'mock0002', valuesBy: { you: false, name: 'John Doe' } },
        { ...running, mockUid: 'mock0003', valuesBy: { you: false } },
        { ...running, mockUid: 'mock0004' },
        { ...running, mockUid: 'mock0005', valuesBy: 'user-2' },
        { ...running, mockUid: 'mock0006', valuesBy: { name: 'John Doe' } },
      ],
    });
    expect(listed?.mocks.map((each) => [each.mockUid, each.valuesBy])).toEqual([
      ['mock0001', { you: true }],
      ['mock0002', { you: false, name: 'John Doe' }],
      ['mock0003', { you: false }],
      ['mock0004', undefined],
      ['mock0005', undefined],
      ['mock0006', undefined],
    ]);
  });

  it.each([
    ['nothing', DELEGATE_MOCK_LIST_CHANNEL, undefined],
    ['text', DELEGATE_MOCK_STOP_CHANNEL, 'done'],
    ['a refusal the frame does not have', DELEGATE_MOCK_START_CHANNEL, { success: false, reason: 'not-running' }],
    ['a start with no port', DELEGATE_MOCK_START_CHANNEL, { success: true, addresses: [] }],
    ['a comparison of one fact', DELEGATE_MOCK_COMPARE_CHANNEL, { success: true, mock: 'same' }],
    ['a sameness it does not know', DELEGATE_MOCK_COMPARE_CHANNEL, { success: true, mock: 'same', values: 'newer' }],
    ['a list that is no list', DELEGATE_MOCK_LIST_CHANNEL, { mocks: { 0: running } }],
    ['a running mock with no port', DELEGATE_MOCK_LIST_CHANNEL, { mocks: [{ ...running, port: undefined }] }],
    ['a call with no number', DELEGATE_MOCK_CALLS_CHANNEL, { startedAt: 1, calls: [{ ...row, seq: '3' }] }],
    ['a header that is no pair', DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { detail: { ...detail, callHeaders: ['Accept'] } }],
    ['another answer of the family', DELEGATE_MOCK_STATE_CHANNEL, { mocks: [] }],
  ] as const)('holds nothing of %s', (_name, channel, answer) => {
    expect(parseDelegatedMockAnswer(channel, answer)).toBeNull();
  });
});

describe('parseDelegatedMockCallsChanged', () => {
  const tick = { ...target, startedAt: 1_764_500_000_000, latestSeq: 12 };

  it('takes the place’s tick as written, and drops what it does not have', () => {
    expect(parseDelegatedMockCallsChanged(tick)).toEqual(tick);
    expect(parseDelegatedMockCallsChanged({ ...tick, path: '/notes/7' })).toEqual(tick);
  });

  it.each([
    ['nothing', undefined],
    ['no workspace', { ...tick, workspaceId: '' }],
    ['no mock', { mockUid: undefined, workspaceId: WORKSPACE, startedAt: 1, latestSeq: 1 }],
    ['a number that is no count', { ...tick, latestSeq: -1 }],
    ['a number that is text', { ...tick, latestSeq: '12' }],
  ])('holds nothing of a tick with %s', (_name, payload) => {
    expect(parseDelegatedMockCallsChanged(payload)).toBeNull();
  });
});

describe('WELCOME — runs mocks', () => {
  const welcome = {
    type: 'oh.sync.welcome',
    accepted: true,
    protocolVersion: 1,
    role: 'desktop',
    nodeId: 'node-desktop',
    workspaceId: WORKSPACE,
    agent: '@openheaders/desktop@2026.11.2',
  };

  it('carries the declaration of a host that runs mocks', () => {
    expect(v.parse(SyncWelcomeMessageSchema, { ...welcome, runsMocks: true })).toEqual({ ...welcome, runsMocks: true });
  });

  it('reads a host that states nothing as it always has', () => {
    expect(v.parse(SyncWelcomeMessageSchema, welcome)).toEqual(welcome);
  });

  it('refuses a declaration that is not a yes or a no', () => {
    expect(v.safeParse(SyncWelcomeMessageSchema, { ...welcome, runsMocks: 'yes' }).success).toBe(false);
  });
});

describe('WELCOME — a server’s address for its mocks', () => {
  const welcome = {
    type: 'oh.sync.welcome',
    accepted: true,
    protocolVersion: 1,
    role: 'daemon',
    nodeId: 'node-daemon',
    workspaceId: WORKSPACE,
    agent: '@openheaders/daemon@2026.12.2',
  };

  it('carries the address a server states, and that a server states none', () => {
    for (const mocks of [{ address: 'https://mocks.openheaders.io' }, { address: null }]) {
      expect(v.parse(SyncWelcomeMessageSchema, { ...welcome, mocks })).toEqual({ ...welcome, mocks });
    }
  });

  it('passes by a word of a shape it does not read, and keeps the welcome that carries it', () => {
    for (const mocks of ['yes', true, { address: 8139 }, { addresses: ['https://mocks.openheaders.io'] }]) {
      const parsed = v.safeParse(SyncWelcomeMessageSchema, { ...welcome, mocks });
      expect(parsed.success, JSON.stringify(mocks)).toBe(true);
      expect(parsed.output).toEqual(welcome);
    }
  });
});
