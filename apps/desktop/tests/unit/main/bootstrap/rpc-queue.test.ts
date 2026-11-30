import { ipcMain } from 'electron';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngineReadiness } from '@/main/bootstrap/engine-readiness';
import { installRpcQueue } from '@/main/bootstrap/rpc-queue';
import type { OhRpcDispatcher } from '@/main/install-rpc-host';

const engine = vi.hoisted(() => ({ dispatcher: null as OhRpcDispatcher | null }));

vi.mock('@/main/install-rpc-host', () => ({
  getOhRpcDispatcher: () => engine.dispatcher,
}));

type RpcListener = (event: { sender: FakeSender }, id: number, raw: unknown) => void;

interface FakeSender {
  isDestroyed(): boolean;
  send(channel: string, id: number, error: string | null, value: unknown): void;
}

function makeSender(overrides: Partial<FakeSender> = {}) {
  const sent: unknown[][] = [];
  const sender: FakeSender = {
    isDestroyed: () => false,
    send: (...args) => {
      sent.push(args);
    },
    ...overrides,
  };
  return { sender, sent };
}

function installQueue() {
  let listener: RpcListener | undefined;
  vi.spyOn(ipcMain, 'on').mockImplementation(((channel: string, fn: RpcListener) => {
    if (channel === 'oh:rpc') listener = fn;
  }) as unknown as typeof ipcMain.on);
  const readiness = createEngineReadiness();
  installRpcQueue(readiness);
  if (!listener) throw new Error('oh:rpc listener was not registered');
  const registered = listener;
  return { readiness, call: (sender: FakeSender, id: number, raw: unknown) => registered({ sender }, id, raw) };
}

describe('rpc queue', () => {
  beforeEach(() => {
    engine.dispatcher = null;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('holds a call that arrives before the engine and answers it once the boot settles', async () => {
    const { readiness, call } = installQueue();
    const { sender, sent } = makeSender();
    call(sender, 1, { type: 'oh.sync.snapshot' });

    await Promise.resolve();
    expect(sent).toEqual([]);

    engine.dispatcher = async (raw) => ({ echoed: raw });
    readiness.signalReady();
    await vi.waitFor(() =>
      expect(sent).toEqual([['oh:rpc:answer', 1, null, { echoed: { type: 'oh.sync.snapshot' } }]]),
    );
  });

  it('answers on the sender’s send, each call under its own id', async () => {
    const { call } = installQueue();
    const { sender, sent } = makeSender();
    engine.dispatcher = async (raw) => ({ type: (raw as { type: string }).type });
    call(sender, 7, { type: 'oh.sync.apply' });
    call(sender, 8, { type: 'oh.sync.snapshot' });
    await vi.waitFor(() =>
      expect(sent).toEqual([
        ['oh:rpc:answer', 7, null, { type: 'oh.sync.apply' }],
        ['oh:rpc:answer', 8, null, { type: 'oh.sync.snapshot' }],
      ]),
    );
  });

  it('sends what the dispatcher sent to the window during a call before the call’s answer', async () => {
    const { call } = installQueue();
    const { sender, sent } = makeSender();
    engine.dispatcher = async () => {
      sender.send('oh:broadcast', 0, null, { type: 'syncBroadcast' });
      return { ok: true };
    };
    call(sender, 3, { type: 'oh.sync.apply' });
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(sent.map(([channel]) => channel)).toEqual(['oh:broadcast', 'oh:rpc:answer']);
  });

  it('answers with an error when the boot settled without a dispatcher', async () => {
    const { readiness, call } = installQueue();
    const { sender, sent } = makeSender();
    call(sender, 2, { type: 'oh.sync.snapshot' });
    readiness.signalReady();
    await vi.waitFor(() =>
      expect(sent).toEqual([
        ['oh:rpc:answer', 2, null, { __error: 'desktop main: oh:rpc dispatcher unavailable after engine boot' }],
      ]),
    );
  });

  it('answers a dispatch that threw with its message', async () => {
    const { call } = installQueue();
    const { sender, sent } = makeSender();
    engine.dispatcher = async () => {
      throw new Error('the store is closed');
    };
    call(sender, 4, { type: 'oh.sync.apply' });
    await vi.waitFor(() => expect(sent).toEqual([['oh:rpc:answer', 4, 'the store is closed', null]]));
  });

  it('answers with an error when the value cannot be sent', async () => {
    const { call } = installQueue();
    const sent: unknown[][] = [];
    const { sender } = makeSender({
      send: (...args) => {
        if (args[2] === null) throw new Error('An object could not be cloned.');
        sent.push(args);
      },
    });
    engine.dispatcher = async () => ({ ok: true });
    call(sender, 5, { type: 'oh.sync.apply' });
    await vi.waitFor(() => expect(sent).toEqual([['oh:rpc:answer', 5, 'An object could not be cloned.', null]]));
  });

  it('sends nothing to a window that is gone', async () => {
    const { call } = installQueue();
    const dispatched = vi.fn(async () => ({ ok: true }));
    const { sender, sent } = makeSender({ isDestroyed: () => true });
    engine.dispatcher = dispatched;
    call(sender, 6, { type: 'oh.sync.apply' });
    await vi.waitFor(() => expect(dispatched).toHaveBeenCalled());
    await Promise.resolve();
    expect(sent).toEqual([]);
  });
});
