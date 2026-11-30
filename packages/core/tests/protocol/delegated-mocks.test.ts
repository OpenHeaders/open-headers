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
