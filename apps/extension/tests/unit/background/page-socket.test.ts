/**
 * The page's own open socket, reached by the debugger: found among the main
 * worlds of the session its row names, only where exactly one stands open at
 * the address, held for the row once found, and looked for once more when
 * what was held no longer takes a message.
 */

import type { JsContext } from '@openheaders/core/js-contexts';
import { SOCKET_SEND_FUNCTIONS, type SocketActConfig } from '@openheaders/rule-engine/content-scripts';
import { describe, expect, it, vi } from 'vitest';
import type { CdpSessionSender } from '@/background/correlator-host/cdp-session-sender';
import { createPageSockets } from '@/background/stream-send/page-socket';

const TAB = 7;
const ROW = 'page::41.2';
const SAY: SocketActConfig = { url: 'wss://live.openheaders.io/orders', to: 'server', text: '{"type":"say"}' };

function makeContext(contextKey: string, over: Partial<JsContext> = {}): JsContext {
  return {
    contextKey,
    origin: 'https://app.openheaders.io',
    name: '',
    isDefault: true,
    targetKind: 'page',
    worldType: 'default',
    ...over,
  };
}

interface Call {
  session: string;
  method: string;
  params: Record<string, unknown>;
}

/**
 * A debugger over worlds that each hold some open sockets at the address:
 * `open` by world id. A socket is handed back as `socket-<world>`, and takes
 * a message unless `refuses` names it.
 */
function makeDebugger(open: Record<number, number>, refuses: Set<string> = new Set()) {
  const calls: Call[] = [];
  const sendOnSession: CdpSessionSender['sendOnSession'] = async (_tabId, session, method, params = {}) => {
    calls.push({ session, method, params });
    if (method === 'Runtime.queryObjects') {
      return { objects: { objectId: String(params.prototypeObjectId).replace('prototype', 'list') } };
    }
    if (method !== 'Runtime.callFunctionOn') return {};
    const fn = params.functionDeclaration;
    if (fn === SOCKET_SEND_FUNCTIONS.prototype) {
      const world = Number(params.executionContextId);
      return world in open ? { result: { objectId: `prototype-${world}` } } : { result: { type: 'undefined' } };
    }
    const world = Number(String(params.objectId).split('-')[1]);
    if (fn === SOCKET_SEND_FUNCTIONS.openCount) return { result: { value: open[world] } };
    if (fn === SOCKET_SEND_FUNCTIONS.openOne) return { result: { objectId: `socket-${world}` } };
    return { result: { value: { done: !refuses.has(String(params.objectId)) } } };
  };
  return { calls, sender: { cdpAvailable: true, sendOnSession: vi.fn(sendOnSession) } };
}

const acts = (calls: Call[]) => calls.filter((call) => call.params.functionDeclaration === SOCKET_SEND_FUNCTIONS.act);
const finds = (calls: Call[]) => calls.filter((call) => call.method === 'Runtime.queryObjects');

describe('the page’s open socket', () => {
  const page = makeContext('page::3', { frameId: 'F-MAIN', isTopFrame: true });
  const frame = makeContext('page::12', { frameId: 'F-INNER' });

  it('acts on the one socket open at the address among the session’s main worlds, with the message as data', async () => {
    const { calls, sender } = makeDebugger({ 3: 0, 12: 1 });
    const sockets = createPageSockets({ contextsOf: () => [page, frame], sender });
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('done');
    expect(finds(calls)).toHaveLength(2);
    expect(acts(calls)).toHaveLength(1);
    expect(acts(calls)[0]).toMatchObject({
      session: 'page',
      params: { objectId: 'socket-12', arguments: [{ value: SAY }], returnByValue: true },
    });
  });

  it('asks each world for the prototype of its sockets, or — for a message that carries an event — of its event streams', async () => {
    const asked = (calls: Call[]) =>
      calls
        .filter((call) => call.params.functionDeclaration === SOCKET_SEND_FUNCTIONS.prototype)
        .map((call) => call.params.arguments);
    const forSocket = makeDebugger({ 3: 1 });
    await createPageSockets({ contextsOf: () => [page], sender: forSocket.sender }).act(TAB, 'page', ROW, SAY);
    expect(asked(forSocket.calls)).toEqual([[{ value: false }]]);

    const forStream = makeDebugger({ 3: 1 });
    const event: SocketActConfig = {
      url: 'https://live.openheaders.io/events',
      to: 'page',
      text: '{"total":129.5}',
      event: { type: 'order', id: '7' },
    };
    const streams = createPageSockets({ contextsOf: () => [page], sender: forStream.sender });
    await expect(streams.act(TAB, 'page', ROW, event)).resolves.toBe('done');
    expect(asked(forStream.calls)).toEqual([[{ value: true }]]);
    expect(acts(forStream.calls)[0]?.params.arguments).toEqual([{ value: event }]);
  });

  it('looks in no world of another session, and in none that is not a main world', async () => {
    const { calls, sender } = makeDebugger({ 3: 1, 5: 1, 9: 1 });
    const contexts = [
      page,
      makeContext('page::5', { frameId: 'F-MAIN', isDefault: false, worldType: 'isolated' }),
      makeContext('CHILD::9', { frameId: 'F-OTHER', targetKind: 'iframe' }),
    ];
    const sockets = createPageSockets({ contextsOf: () => contexts, sender });
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('done');
    expect(calls.every((call) => call.session === 'page')).toBe(true);
    expect(finds(calls)).toHaveLength(1);
    expect(acts(calls)[0]?.params.objectId).toBe('socket-3');
  });

  it('reaches a frame of another site and a worker on their own session', async () => {
    const { calls, sender } = makeDebugger({ 2: 1 });
    const worker = makeContext('WORKER::2', { targetKind: 'worker', worldType: 'worker' });
    const sockets = createPageSockets({ contextsOf: () => [page, worker], sender });
    await expect(sockets.act(TAB, 'WORKER', 'WORKER::8.1', SAY)).resolves.toBe('done');
    expect(calls.every((call) => call.session === 'WORKER')).toBe(true);
  });

  it('acts on nothing where no socket stands open at the address', async () => {
    const { calls, sender } = makeDebugger({ 3: 0, 12: 0 });
    const sockets = createPageSockets({ contextsOf: () => [page, frame], sender });
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('socket-not-found');
    expect(acts(calls)).toEqual([]);
  });

  it('acts on nothing where no world of the session is listed', async () => {
    const { calls, sender } = makeDebugger({ 3: 1 });
    const sockets = createPageSockets({ contextsOf: () => [], sender });
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('socket-not-found');
    expect(calls.filter((call) => call.method !== 'Runtime.releaseObjectGroup')).toEqual([]);
  });

  it.each([
    ['two in one world', { 3: 2, 12: 0 }],
    ['one in the page and one in its frame', { 3: 1, 12: 1 }],
  ])('acts on nothing where more than one stands open there: %s', async (_what, open) => {
    const { calls, sender } = makeDebugger(open);
    const sockets = createPageSockets({ contextsOf: () => [page, frame], sender });
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('several-sockets');
    expect(acts(calls)).toEqual([]);
  });

  it('holds the socket found for its row: the next message goes straight to it', async () => {
    const { calls, sender } = makeDebugger({ 3: 1 });
    const sockets = createPageSockets({ contextsOf: () => [page], sender });
    await sockets.act(TAB, 'page', ROW, SAY);
    await expect(sockets.act(TAB, 'page', ROW, { ...SAY, to: 'page' })).resolves.toBe('done');
    expect(finds(calls)).toHaveLength(1);
    expect(acts(calls).map((call) => call.params.objectId)).toEqual(['socket-3', 'socket-3']);
  });

  it('holds a socket for its own row alone', async () => {
    const { calls, sender } = makeDebugger({ 3: 1 });
    const sockets = createPageSockets({ contextsOf: () => [page], sender });
    await sockets.act(TAB, 'page', ROW, SAY);
    await sockets.act(TAB, 'page', 'page::44.1', { ...SAY, url: 'wss://live.openheaders.io/prices' });
    expect(finds(calls)).toHaveLength(2);
  });

  it('lets go of everything a tab held when its debugger leaves', async () => {
    const { calls, sender } = makeDebugger({ 3: 1 });
    const sockets = createPageSockets({ contextsOf: () => [page], sender });
    await sockets.act(TAB, 'page', ROW, SAY);
    sockets.forgetTab(TAB);
    await sockets.act(TAB, 'page', ROW, SAY);
    expect(finds(calls)).toHaveLength(2);
  });

  it('looks once more where the socket held no longer takes a message, and lets the old one go', async () => {
    const refuses = new Set<string>();
    const open: Record<number, number> = { 3: 1 };
    const { calls, sender } = makeDebugger(open, refuses);
    const sockets = createPageSockets({ contextsOf: () => [page, frame], sender });
    await sockets.act(TAB, 'page', ROW, SAY);
    // The page closed that socket and opened another at the address, in its frame.
    refuses.add('socket-3');
    open[3] = 0;
    open[12] = 1;
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('done');
    expect(acts(calls).map((call) => call.params.objectId)).toEqual(['socket-3', 'socket-3', 'socket-12']);
    const released = calls.filter((call) => call.method === 'Runtime.releaseObjectGroup');
    const heldFirst = calls.find((call) => call.params.functionDeclaration === SOCKET_SEND_FUNCTIONS.openOne);
    expect(released.map((call) => call.params.objectGroup)).toContain(heldFirst?.params.objectGroup);
  });

  it('says the page refused where the one socket found does not take the message, and holds nothing', async () => {
    const { calls, sender } = makeDebugger({ 3: 1 }, new Set(['socket-3']));
    const sockets = createPageSockets({ contextsOf: () => [page], sender });
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('page-refused');
    await sockets.act(TAB, 'page', ROW, SAY);
    expect(finds(calls)).toHaveLength(2);
    const picked = calls.find((call) => call.params.functionDeclaration === SOCKET_SEND_FUNCTIONS.openOne);
    const released = calls.filter((call) => call.method === 'Runtime.releaseObjectGroup');
    expect(released.map((call) => call.params.objectGroup)).toContain(picked?.params.objectGroup);
  });

  it('lets go of a socket held that no longer takes a message, even where no other is found', async () => {
    const refuses = new Set<string>();
    const open: Record<number, number> = { 3: 1 };
    const { calls, sender } = makeDebugger(open, refuses);
    const sockets = createPageSockets({ contextsOf: () => [page], sender });
    await sockets.act(TAB, 'page', ROW, SAY);
    refuses.add('socket-3');
    open[3] = 0;
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('socket-not-found');
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('socket-not-found');
    expect(acts(calls)).toHaveLength(2);
  });

  it.each([[1.5], [-1], ['1'], [null]])('counts a world that answers %j open sockets as none', async (count) => {
    const { calls, sender } = makeDebugger({ 3: 1 });
    const inner = sender.sendOnSession.getMockImplementation();
    sender.sendOnSession.mockImplementation(async (tabId, session, method, params) =>
      params?.functionDeclaration === SOCKET_SEND_FUNCTIONS.openCount
        ? { result: { value: count } }
        : inner?.(tabId, session, method, params),
    );
    const sockets = createPageSockets({ contextsOf: () => [page], sender });
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('socket-not-found');
    expect(acts(calls)).toEqual([]);
  });

  it.each([
    ['names its prototype', SOCKET_SEND_FUNCTIONS.prototype, { objectId: 'prototype-3' }, 'socket-not-found'],
    ['picks its socket', SOCKET_SEND_FUNCTIONS.openOne, { objectId: 'socket-3' }, 'socket-not-found'],
    ['acts', SOCKET_SEND_FUNCTIONS.act, { value: { done: true } }, 'page-refused'],
  ] as const)('takes nothing from a function that threw where it %s', async (_what, fn, result, outcome) => {
    const { sender } = makeDebugger({ 3: 1 });
    const inner = sender.sendOnSession.getMockImplementation();
    sender.sendOnSession.mockImplementation(async (tabId, session, method, params) =>
      params?.functionDeclaration === fn
        ? { result, exceptionDetails: { text: 'Uncaught' } }
        : inner?.(tabId, session, method, params),
    );
    const sockets = createPageSockets({ contextsOf: () => [page], sender });
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe(outcome);
  });

  it('reads what the act hands back as a stranger’s word', async () => {
    for (const value of [undefined, null, true, 'done', { done: 'yes' }, { did: true }]) {
      const { sender } = makeDebugger({ 3: 1 });
      const inner = sender.sendOnSession.getMockImplementation();
      sender.sendOnSession.mockImplementation(async (tabId, session, method, params) =>
        params?.functionDeclaration === SOCKET_SEND_FUNCTIONS.act
          ? { result: { value } }
          : inner?.(tabId, session, method, params),
      );
      const sockets = createPageSockets({ contextsOf: () => [page], sender });
      await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('page-refused');
    }
  });

  it('counts nothing for a world that goes away while it is looked in', async () => {
    const { sender } = makeDebugger({ 3: 1, 12: 1 });
    const inner = sender.sendOnSession.getMockImplementation();
    sender.sendOnSession.mockImplementation(async (tabId, session, method, params) => {
      if (params?.executionContextId === 12) throw new Error('Cannot find context with specified id');
      return inner?.(tabId, session, method, params);
    });
    const sockets = createPageSockets({ contextsOf: () => [page, frame], sender });
    await expect(sockets.act(TAB, 'page', ROW, SAY)).resolves.toBe('done');
  });

  it('releases what a look listed, whatever it found', async () => {
    const { calls, sender } = makeDebugger({ 3: 2 });
    const sockets = createPageSockets({ contextsOf: () => [page], sender });
    await sockets.act(TAB, 'page', ROW, SAY);
    const looked = calls.find((call) => call.method === 'Runtime.queryObjects')?.params.objectGroup;
    const released = calls.filter((call) => call.method === 'Runtime.releaseObjectGroup');
    expect(released.map((call) => call.params.objectGroup)).toEqual([looked]);
  });
});
