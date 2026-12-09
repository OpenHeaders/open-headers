// @vitest-environment jsdom
/**
 * What each live feed keeps of the frame that says a hold: a WebSocket
 * and an MQTT session's off the frame that opens it, a gRPC streaming
 * call's off its sent frame, before any head. A frame that says none
 * leaves no word on the feed, so its strip draws no tag.
 */

import type { GrpcStreamEventWire, MqttStreamEventWire, WsStreamEventWire } from '@openheaders/core/bridge';
import type { LiveHeldBack } from '@openheaders/core/types';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (event: unknown) => void;

const { mockSubscribe } = vi.hoisted(() => ({ mockSubscribe: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: {
      call: vi.fn(),
      subscribe: mockSubscribe,
      broadcast: vi.fn(),
      presence: vi.fn(),
    },
  };
});

import { useLiveGrpcStream } from '@openheaders/ui/workbench/components/grpc-request-editor/useLiveGrpcStream';
import { useLiveMqttSession } from '@openheaders/ui/workbench/components/mqtt-request-editor/useLiveMqttSession';
import { useLiveWsSession } from '@openheaders/ui/workbench/components/websocket-request-editor/useLiveWsSession';

interface Frames {
  wsStreamEvent: WsStreamEventWire;
  mqttStreamEvent: MqttStreamEventWire;
  grpcStreamEvent: GrpcStreamEventWire;
}

const handlers = new Map<string, Handler>();
let rafQueue: FrameRequestCallback[] = [];

/** Deliver a frame and flush the rAF commit, like a real frame tick. */
function emit<K extends keyof Frames>(type: K, event: Frames[K]): void {
  handlers.get(type)?.(event);
  const queue = rafQueue;
  rafQueue = [];
  for (const cb of queue) cb(0);
}

beforeEach(() => {
  handlers.clear();
  rafQueue = [];
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: Handler) => {
    handlers.set(type, handler);
    return vi.fn();
  });
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    rafQueue.push(cb);
    return rafQueue.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const HELD: LiveHeldBack = {
  heldBack: { scripts: [{ kind: 'ws-on-message', level: 'request', uid: 'wsrq0001', name: 'Live' }] },
  sentAsWritten: [
    {
      reference: 'vault.PAYMENTS_KEY',
      hint: 'Not read: this device has not trusted this request yet.',
      kind: 'held',
    },
  ],
};

describe('what a live feed keeps of the frame that says a hold', () => {
  it("a WebSocket session's feed keeps it off the frame that opens it, and no word from a frame that says none", () => {
    const { result } = renderHook(() => useLiveWsSession());
    act(() => result.current.beginSession('send-1'));
    expect(result.current.live?.open).toBeNull();
    act(() =>
      emit('wsStreamEvent', { sendId: 'send-1', seq: 0, kind: 'open', protocol: '', extensions: '', held: HELD }),
    );
    expect(result.current.live?.open?.held).toEqual(HELD);

    act(() => result.current.beginSession('send-2'));
    act(() => emit('wsStreamEvent', { sendId: 'send-2', seq: 0, kind: 'open', protocol: '', extensions: '' }));
    expect(result.current.live?.open).toEqual({ protocol: '', extensions: '' });
  });

  it("an MQTT session's feed keeps it off the frame that opens it, and no word from a frame that says none", () => {
    const { result } = renderHook(() => useLiveMqttSession());
    const open = { seq: 0, kind: 'open', sessionPresent: false, reasonCode: 0, clientId: 'oh-client' } as const;
    act(() => result.current.beginSession('send-1'));
    expect(result.current.live?.open).toBeNull();
    act(() => emit('mqttStreamEvent', { ...open, sendId: 'send-1', held: HELD }));
    expect(result.current.live?.open?.held).toEqual(HELD);

    act(() => result.current.beginSession('send-2'));
    act(() => emit('mqttStreamEvent', { ...open, sendId: 'send-2' }));
    expect(result.current.live?.open).toEqual({ sessionPresent: false, reasonCode: 0, clientId: 'oh-client' });
  });

  it("a gRPC streaming call's feed keeps it off its sent frame, before any head, and no word from one that says none", () => {
    const { result } = renderHook(() => useLiveGrpcStream());
    act(() => result.current.beginStream('send-1'));
    act(() => emit('grpcStreamEvent', { sendId: 'send-1', seq: 0, kind: 'sent', metadata: [], held: HELD }));
    expect(result.current.live?.held).toEqual(HELD);
    expect(result.current.live?.head).toBeNull();

    act(() => result.current.beginStream('send-2'));
    act(() => emit('grpcStreamEvent', { sendId: 'send-2', seq: 0, kind: 'sent', metadata: [] }));
    expect(result.current.live).not.toBeNull();
    expect(result.current.live).not.toHaveProperty('held');
  });
});
