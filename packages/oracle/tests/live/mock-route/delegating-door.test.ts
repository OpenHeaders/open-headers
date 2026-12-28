/**
 * The door over a wire (the mocks plan — handed over at Start): what it
 * checks before a frame leaves and in what order, the frame each call
 * leaves as, the place's answer read as a peer's input, and how each
 * thing that keeps a call from its place is said.
 */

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
  DELEGATED_MOCK_ANSWER_UNREADABLE_MESSAGE,
} from '@openheaders/core/protocol';
import type { Mock } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDelegatingMockDoor, type DelegatedMockWire } from '../../../src/live/mock-route/delegating-door';
import { type AwaitedMockRouteDoor, type MockHandOver, MockPlaceFailure } from '../../../src/live/mock-route/host';

const WORKSPACE = 'workspace-notes';
const MOCK = 'mock0001';

const mock: Mock = {
  schemaVersion: 5,
  uid: MOCK,
  path: 'mocks/notes-mock0001',
  name: 'Notes — café',
  key: 'notes',
  port: 8141,
  allowedOrigins: [],
  routes: [
    {
      uid: 'route001',
      kind: 'answers',
      method: 'GET',
      path: '/notes/:id',
      answers: [{ uid: 'answer01', name: 'Otherwise', when: [], status: 200, headers: [], body: '{{host}}' }],
    },
  ],
};

const handed: MockHandOver = { workspaceId: WORKSPACE, mock, values: { host: 'openheaders.io' } };

let connected: boolean;
let runsMocks: boolean;
let maxFrameBytes: number;
let asked: string[];
const call = vi.fn<DelegatedMockWire['call']>();
let door: AwaitedMockRouteDoor;

/** The frame the last call left as. */
function left(): unknown {
  const sent = call.mock.lastCall;
  if (!sent) throw new Error('nothing left for the place');
  const frame: unknown = JSON.parse(sent[1]);
  expect(frame).toMatchObject({ type: sent[0] });
  return frame;
}

/** What the door threw for an answer still on its way. */
async function failureOf(answer: unknown): Promise<unknown> {
  const thrown = await Promise.resolve(answer).then(
    () => null,
    (err: unknown) => err,
  );
  if (!(thrown instanceof MockPlaceFailure)) throw new Error(`no place failure: ${String(thrown)}`);
  return thrown.failure;
}

beforeEach(() => {
  connected = true;
  runsMocks = true;
  maxFrameBytes = 8 * 1024 * 1024;
  asked = [];
  call.mockReset();
  door = createDelegatingMockDoor({
    connected: () => {
      asked.push('connected');
      return connected;
    },
    runsMocks: async () => {
      asked.push('runsMocks');
      return runsMocks;
    },
    maxFrameBytes: () => {
      asked.push('maxFrameBytes');
      return maxFrameBytes;
    },
    call,
  });
});

describe('the door over a wire — before a frame leaves', () => {
  it('a wire that is down is said so, and nothing more is asked', async () => {
    connected = false;
    expect(await failureOf(door.start(handed))).toEqual({ reason: 'place-unreachable' });
    expect(asked).toEqual(['connected']);
    expect(call).not.toHaveBeenCalled();
  });

  it('a place that did not say it runs mocks is answered at once', async () => {
    runsMocks = false;
    expect(await failureOf(door.list(WORKSPACE))).toEqual({ reason: 'no-place' });
    expect(asked).toEqual(['connected', 'runsMocks']);
    expect(call).not.toHaveBeenCalled();
  });

  it('a frame over what the place takes never leaves, and both sizes are said in bytes', async () => {
    maxFrameBytes = 256;
    const serialized = JSON.stringify({ type: DELEGATE_MOCK_START_CHANNEL, ...handed });
    const bytes = Buffer.byteLength(serialized);
    expect(bytes).toBeGreaterThan(serialized.length);

    expect(await failureOf(door.start(handed))).toEqual({ reason: 'too-large', bytes, maxBytes: 256 });
    expect(call).not.toHaveBeenCalled();
  });

  it('a frame of exactly what the place takes leaves', async () => {
    maxFrameBytes = Buffer.byteLength(JSON.stringify({ type: DELEGATE_MOCK_UPDATE_CHANNEL, ...handed }));
    call.mockResolvedValue({ success: true });
    expect(await door.update(handed)).toBe(true);
  });
});

describe('the door over a wire — the frame each call leaves as', () => {
  it('Start hands the mock as stored with its values, and the port only when one is named', async () => {
    call.mockResolvedValue({ success: true, port: 8141, addresses: ['127.0.0.1', '::1'] });

    expect(await door.start(handed)).toEqual({ ok: true, port: 8141, addresses: ['127.0.0.1', '::1'] });
    expect(left()).toEqual({ type: DELEGATE_MOCK_START_CHANNEL, ...handed });

    await door.start(handed, 0);
    expect(left()).toEqual({ type: DELEGATE_MOCK_START_CHANNEL, ...handed, port: 0 });
  });

  it('Start asks the place for the devices on its network only where this device asks it', async () => {
    call.mockResolvedValue({ success: true, port: 8141, addresses: ['127.0.0.1', '::1', '192.168.1.20'] });

    expect(await door.start(handed, undefined, true)).toEqual({
      ok: true,
      port: 8141,
      addresses: ['127.0.0.1', '::1', '192.168.1.20'],
    });
    expect(left()).toEqual({ type: DELEGATE_MOCK_START_CHANNEL, ...handed, otherDevices: true });

    await door.start(handed, 0, false);
    expect(left()).toEqual({ type: DELEGATE_MOCK_START_CHANNEL, ...handed, port: 0 });
  });

  it('Start answers the mock’s whole address where the place gives it one', async () => {
    const answer = {
      port: 443,
      addresses: ['mocks.openheaders.io'],
      address: 'https://mocks.openheaders.io/notes-7f3k9q2m',
    };
    call.mockResolvedValue({ success: true, ...answer });
    expect(await door.start(handed)).toEqual({ ok: true, ...answer });
  });

  it('Start answers the place’s refusal to bind as it stands', async () => {
    const refusal = { reason: 'port-in-use', port: 8141, heldBy: null, code: 'EADDRINUSE' };
    call.mockResolvedValue({ success: false, reason: 'bind-refused', refusal });
    expect(await door.start(handed)).toEqual({ ok: false, refusal });
  });

  it('Update and Compare hand the mock whole, Refresh the values alone', async () => {
    call.mockResolvedValue({ success: true });
    expect(await door.update(handed)).toBe(true);
    expect(left()).toEqual({ type: DELEGATE_MOCK_UPDATE_CHANNEL, ...handed });

    expect(await door.refresh(WORKSPACE, MOCK, { host: 'staging.openheaders.io' })).toBe(true);
    expect(left()).toEqual({
      type: DELEGATE_MOCK_REFRESH_CHANNEL,
      workspaceId: WORKSPACE,
      mockUid: MOCK,
      values: { host: 'staging.openheaders.io' },
    });

    call.mockResolvedValue({ success: true, mock: 'same', values: 'different' });
    expect(await door.compare(handed)).toEqual({ mock: 'same', values: 'different' });
    expect(left()).toEqual({ type: DELEGATE_MOCK_COMPARE_CHANNEL, ...handed });
  });

  it('Clear and Stop name the running mock', async () => {
    call.mockResolvedValue({ success: true });
    expect(await door.clear(WORKSPACE, MOCK)).toBe(true);
    expect(left()).toEqual({ type: DELEGATE_MOCK_CLEAR_CHANNEL, workspaceId: WORKSPACE, mockUid: MOCK });
    expect(await door.stop(WORKSPACE, MOCK)).toBe(true);
    expect(left()).toEqual({ type: DELEGATE_MOCK_STOP_CHANNEL, workspaceId: WORKSPACE, mockUid: MOCK });
  });

  it('a mock the place says does not run is answered as the door answers it', async () => {
    call.mockResolvedValue({ success: false, reason: 'not-running' });
    expect(await door.update(handed)).toBe(false);
    expect(await door.refresh(WORKSPACE, MOCK, {})).toBe(false);
    expect(await door.compare(handed)).toBeNull();
    expect(await door.clear(WORKSPACE, MOCK)).toBe(false);
    expect(await door.stop(WORKSPACE, MOCK)).toBe(false);
  });

  it('the reads ask by workspace and mock, and answer what the place gave', async () => {
    const running = {
      workspaceId: WORKSPACE,
      mockUid: MOCK,
      name: 'Notes',
      port: 8141,
      addresses: ['127.0.0.1'],
      startedAt: 1_764_500_000_000,
    };
    call.mockResolvedValue({ mocks: [running] });
    expect(await door.list(WORKSPACE)).toEqual([running]);
    expect(left()).toEqual({ type: DELEGATE_MOCK_LIST_CHANNEL, workspaceId: WORKSPACE });

    const row = { seq: 4, at: 1, method: 'GET', path: '/notes/7', status: 200, routeUid: 'route001', answerUid: null };
    call.mockResolvedValue({ startedAt: 1_764_500_000_000, calls: [row] });
    expect(await door.calls(WORKSPACE, MOCK, 3)).toEqual({ startedAt: 1_764_500_000_000, calls: [row] });
    expect(left()).toEqual({ type: DELEGATE_MOCK_CALLS_CHANNEL, workspaceId: WORKSPACE, mockUid: MOCK, afterSeq: 3 });

    // The log's rows that are no call come beside the calls; one of a kind this build does not know is passed by.
    const started = { kind: 'started', at: 1_764_500_000_000, afterSeq: 0, port: 8141 };
    call.mockResolvedValue({
      startedAt: 1_764_500_000_000,
      calls: [row],
      events: [started, { kind: 'faulted', at: 2, afterSeq: 4 }],
    });
    expect(await door.calls(WORKSPACE, MOCK, 3)).toEqual({
      startedAt: 1_764_500_000_000,
      calls: [row],
      events: [started],
    });

    call.mockResolvedValue({ detail: null });
    expect(await door.callDetail(WORKSPACE, MOCK, 4, 'raw')).toBeNull();
    expect(left()).toEqual({
      type: DELEGATE_MOCK_CALL_DETAIL_CHANNEL,
      workspaceId: WORKSPACE,
      mockUid: MOCK,
      seq: 4,
      view: 'raw',
    });

    call.mockResolvedValue({ lists: [{ routeUid: 'list0001', rows: [{ id: '1' }] }] });
    expect(await door.state(WORKSPACE, MOCK)).toEqual([{ routeUid: 'list0001', rows: [{ id: '1' }] }]);
    expect(left()).toEqual({ type: DELEGATE_MOCK_STATE_CHANNEL, workspaceId: WORKSPACE, mockUid: MOCK });
  });
});

describe('the door over a wire — a call the place did not take', () => {
  it.each(['not-connected', 'timeout'])('a wire that answers %s is a place that cannot be reached', async (words) => {
    call.mockRejectedValue(new Error(words));
    expect(await failureOf(door.stop(WORKSPACE, MOCK))).toEqual({ reason: 'place-unreachable' });
  });

  it('the place’s own words are a refusal, said as it said them', async () => {
    call.mockRejectedValue(new Error('permission denied: workspace.write on workspace-notes (denied)'));
    expect(await failureOf(door.start(handed))).toEqual({
      reason: 'place-refused',
      error: 'permission denied: workspace.write on workspace-notes (denied)',
    });
  });

  it.each([
    ['nothing', undefined],
    ['another call’s answer', { mocks: [] }],
    ['a refusal the call does not have', { success: false, reason: 'no-mock' }],
  ])('an answer that is %s is not read as a mock that does not run', async (_name, answer) => {
    call.mockResolvedValue(answer);
    expect(await failureOf(door.stop(WORKSPACE, MOCK))).toEqual({
      reason: 'place-refused',
      error: DELEGATED_MOCK_ANSWER_UNREADABLE_MESSAGE,
    });
  });
});
