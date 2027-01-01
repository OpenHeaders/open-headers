/**
 * Whose send an id names — the owned list itself, and the two
 * registries built on it (the Stop hooks, the gRPC upstream handles)
 * asked by two people who name the same id.
 */

import {
  endActiveGrpcClientStream,
  registerActiveGrpcStream,
  sendActiveGrpcStreamMessage,
} from '@openheaders/oracle/live/grpc-exec/stream-plane';
import { createOwnedSends } from '@openheaders/oracle/live/owned-sends';
import { registerActiveSend, stopActiveSend } from '@openheaders/oracle/live/request-exec/send-stream';
import { describe, expect, it, vi } from 'vitest';

const JOHN = 'user-john-doe';
const JANE = 'user-jane-doe';

describe('createOwnedSends', () => {
  it("keeps an entry under its owner and its id, out of another owner's reach", () => {
    const sends = createOwnedSends<string>();
    sends.register('send-1', JOHN, 'john');
    expect(sends.get('send-1', JOHN)).toBe('john');
    expect(sends.get('send-1', JANE)).toBeUndefined();
    expect(sends.get('send-2', JOHN)).toBeUndefined();
  });

  it('holds two owners who name the same id side by side', () => {
    const sends = createOwnedSends<string>();
    sends.register('send-1', JOHN, 'john');
    sends.register('send-1', JANE, 'jane');
    expect(sends.get('send-1', JOHN)).toBe('john');
    expect(sends.get('send-1', JANE)).toBe('jane');
  });

  it("removes an owner's entry by its disposer and leaves the other owner's", () => {
    const sends = createOwnedSends<string>();
    sends.register('send-1', JOHN, 'john');
    const dropJane = sends.register('send-1', JANE, 'jane');
    dropJane();
    expect(sends.get('send-1', JANE)).toBeUndefined();
    expect(sends.get('send-1', JOHN)).toBe('john');
  });

  it("replaces an owner's entry when they name the id again, and the first disposer removes nothing", () => {
    const sends = createOwnedSends<string>();
    const dropFirst = sends.register('send-1', JOHN, 'first');
    sends.register('send-1', JOHN, 'second');
    expect(sends.get('send-1', JOHN)).toBe('second');
    dropFirst();
    expect(sends.get('send-1', JOHN)).toBe('second');
  });

  it("keeps the host's own person apart from every named person", () => {
    const sends = createOwnedSends<string>();
    sends.register('send-1', undefined, 'host');
    sends.register('send-2', JOHN, 'john');
    expect(sends.get('send-1', undefined)).toBe('host');
    expect(sends.get('send-1', JOHN)).toBeUndefined();
    expect(sends.get('send-2', undefined)).toBeUndefined();
  });
});

describe("active-send registry — a Stop is its owner's", () => {
  it("stops a person's send for that person and for nobody else", () => {
    const onStop = vi.fn();
    const unregister = registerActiveSend('owned-stop-1', onStop, JOHN);
    try {
      expect(stopActiveSend('owned-stop-1', JANE)).toBe(false);
      expect(stopActiveSend('owned-stop-1')).toBe(false);
      expect(onStop).not.toHaveBeenCalled();
      expect(stopActiveSend('owned-stop-1', JOHN)).toBe(true);
      expect(onStop).toHaveBeenCalledTimes(1);
    } finally {
      unregister();
    }
  });

  it("leaves a person's Stop in place when another person starts and settles a send under the same id", () => {
    const johnStop = vi.fn();
    const janeStop = vi.fn();
    const unregisterJohn = registerActiveSend('owned-stop-2', johnStop, JOHN);
    try {
      const unregisterJane = registerActiveSend('owned-stop-2', janeStop, JANE);
      expect(stopActiveSend('owned-stop-2', JANE)).toBe(true);
      expect(janeStop).toHaveBeenCalledTimes(1);
      expect(johnStop).not.toHaveBeenCalled();
      unregisterJane();
      expect(stopActiveSend('owned-stop-2', JOHN)).toBe(true);
      expect(johnStop).toHaveBeenCalledTimes(1);
    } finally {
      unregisterJohn();
    }
  });

  it("stops the host's own send only where no person is named", () => {
    const onStop = vi.fn();
    const unregister = registerActiveSend('owned-stop-3', onStop);
    try {
      expect(stopActiveSend('owned-stop-3', JOHN)).toBe(false);
      expect(onStop).not.toHaveBeenCalled();
      expect(stopActiveSend('owned-stop-3')).toBe(true);
    } finally {
      unregister();
    }
  });
});

describe("active gRPC stream registry — a stream is its owner's", () => {
  it("writes into and ends a person's stream for that person and for nobody else", () => {
    const send = vi.fn(() => ({ success: true }));
    const end = vi.fn();
    const unregister = registerActiveGrpcStream('owned-stream-1', { send, end }, JOHN);
    try {
      expect(sendActiveGrpcStreamMessage('owned-stream-1', '{"a":1}', JANE)).toEqual({
        success: false,
        error: 'No open gRPC stream with this id.',
      });
      expect(endActiveGrpcClientStream('owned-stream-1', JANE)).toBe(false);
      expect(endActiveGrpcClientStream('owned-stream-1')).toBe(false);
      expect(send).not.toHaveBeenCalled();
      expect(end).not.toHaveBeenCalled();

      expect(sendActiveGrpcStreamMessage('owned-stream-1', '{"a":1}', JOHN)).toEqual({ success: true });
      expect(send).toHaveBeenCalledWith('{"a":1}');
      expect(endActiveGrpcClientStream('owned-stream-1', JOHN)).toBe(true);
      expect(end).toHaveBeenCalledTimes(1);
    } finally {
      unregister();
    }
  });

  it("leaves a person's stream in place when another person opens and settles one under the same id", () => {
    const johnEnd = vi.fn();
    const janeEnd = vi.fn();
    const unregisterJohn = registerActiveGrpcStream(
      'owned-stream-2',
      { send: () => ({ success: true }), end: johnEnd },
      JOHN,
    );
    try {
      const unregisterJane = registerActiveGrpcStream(
        'owned-stream-2',
        { send: () => ({ success: true }), end: janeEnd },
        JANE,
      );
      unregisterJane();
      expect(endActiveGrpcClientStream('owned-stream-2', JOHN)).toBe(true);
      expect(johnEnd).toHaveBeenCalledTimes(1);
      expect(janeEnd).not.toHaveBeenCalled();
    } finally {
      unregisterJohn();
    }
  });
});
