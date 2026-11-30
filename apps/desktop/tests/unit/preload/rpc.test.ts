import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rpc } from '@/preload/rpc';

type Listener = (event: unknown, ...args: unknown[]) => void;

const wire = vi.hoisted(() => ({
  listeners: new Map<string, Set<(event: unknown, ...args: unknown[]) => void>>(),
  sent: [] as unknown[][],
  failNextSend: null as Error | null,
}));

vi.mock('electron', () => ({
  ipcRenderer: {
    on: (channel: string, listener: Listener) => {
      const bucket = wire.listeners.get(channel) ?? new Set<Listener>();
      bucket.add(listener);
      wire.listeners.set(channel, bucket);
    },
    removeListener: (channel: string, listener: Listener) => {
      wire.listeners.get(channel)?.delete(listener);
    },
    send: (...args: unknown[]) => {
      if (wire.failNextSend) {
        const error = wire.failNextSend;
        wire.failNextSend = null;
        throw error;
      }
      wire.sent.push(args);
    },
  },
}));

/** A message from main, to every listener of its channel. */
function arrive(channel: string, ...args: unknown[]): void {
  for (const listener of wire.listeners.get(channel) ?? []) listener({}, ...args);
}

function lastCallId(): number {
  return wire.sent[wire.sent.length - 1]?.[1] as number;
}

describe('preload rpc', () => {
  beforeEach(() => {
    wire.sent.length = 0;
  });

  it('sends a call under an id and resolves with the answer of that id', async () => {
    const first = rpc.invoke({ type: 'oh.sync.snapshot' });
    const firstId = lastCallId();
    const second = rpc.invoke({ type: 'oh.sync.apply' });
    const secondId = lastCallId();
    expect(wire.sent).toEqual([
      ['oh:rpc', firstId, { type: 'oh.sync.snapshot' }],
      ['oh:rpc', secondId, { type: 'oh.sync.apply' }],
    ]);
    expect(secondId).not.toBe(firstId);

    arrive('oh:rpc:answer', secondId, null, { ok: true });
    arrive('oh:rpc:answer', firstId, null, { entries: [] });
    await expect(first).resolves.toEqual({ entries: [] });
    await expect(second).resolves.toEqual({ ok: true });
  });

  it('rejects with the error main answered', async () => {
    const call = rpc.invoke({ type: 'oh.sync.apply' });
    arrive('oh:rpc:answer', lastCallId(), 'the store is closed', null);
    await expect(call).rejects.toThrow('the store is closed');
  });

  it('rejects a call that could not be sent', async () => {
    wire.failNextSend = new Error('An object could not be cloned.');
    await expect(rpc.invoke({ type: 'oh.sync.apply' })).rejects.toThrow('An object could not be cloned.');
  });

  it('ignores an answer to a call it does not hold', () => {
    expect(() => arrive('oh:rpc:answer', 999_999, null, { ok: true })).not.toThrow();
  });

  it('a broadcast that arrives before an answer reaches its handler before the call resolves', async () => {
    const seen: string[] = [];
    const off = rpc.onBroadcast((envelope) => seen.push(`broadcast ${envelope.type}`));
    const call = rpc.invoke({ type: 'oh.sync.apply' }).then(() => seen.push('answer'));
    arrive('oh:broadcast', { type: 'syncBroadcast', payload: {} });
    arrive('oh:rpc:answer', lastCallId(), null, { ok: true });
    await call;
    off();
    expect(seen).toEqual(['broadcast syncBroadcast', 'answer']);
  });
});
