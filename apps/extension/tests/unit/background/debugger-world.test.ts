/**
 * Send again, by the debugger: a frame inside the page is reached through its
 * own main world and held to the loader its row names, a dedicated worker
 * through the session that watches its target, and every way either can fail
 * is a rejection — nothing is run anywhere else.
 */

import type { JsContext } from '@openheaders/core/js-contexts';
import { buildSendAgainInjection } from '@openheaders/rule-engine/content-scripts';
import { describe, expect, it, vi } from 'vitest';
import type { CdpSessionSender } from '@/background/correlator-host/cdp-session-sender';
import { createDebuggerWorldRunner } from '@/background/send-again/debugger-world';

const TAB = 7;
const INJECTION = buildSendAgainInjection({
  url: 'https://api.openheaders.io/v2/orders',
  method: 'GET',
  headers: [],
  body: null,
  credentials: 'same-origin',
});
const SENT = { sent: true, status: 200 };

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

/** The frame tree a session answers with: the tab's main frame, and one frame inside it. */
const tree = (innerLoader: string) => ({
  frameTree: {
    frame: { id: 'F-MAIN', loaderId: 'L-MAIN' },
    childFrames: [{ frame: { id: 'F-INNER', loaderId: innerLoader } }],
  },
});

type Send = CdpSessionSender['sendOnSession'];

function makeRunner(contexts: JsContext[], send: Send, workers: Record<string, string> = {}) {
  const sendOnSession = vi.fn<Send>(send);
  const runner = createDebuggerWorldRunner({
    contextsOf: (tabId) => (tabId === TAB ? contexts : []),
    workerSessionOf: (tabId, targetId) => (tabId === TAB ? workers[targetId] : undefined),
    sender: { cdpAvailable: true, sendOnSession },
  });
  return { runner, sendOnSession };
}

const answering =
  (innerLoader: string, result: unknown = { result: { value: SENT } }): Send =>
  async (_tabId, _sessionId, method) =>
    method === 'Page.getFrameTree' ? tree(innerLoader) : result;

describe('a frame inside the page', () => {
  const frameWorld = makeContext('page::12', { frameId: 'F-INNER' });

  it('runs the function in the frame’s own main world, with its one argument, once the loader is the row’s', async () => {
    const { runner, sendOnSession } = makeRunner(
      [makeContext('page::3', { frameId: 'F-MAIN', isTopFrame: true }), frameWorld],
      answering('L-INNER'),
    );
    await expect(runner.runInFrame(TAB, 'F-INNER', 'L-INNER', INJECTION)).resolves.toEqual(SENT);
    expect(sendOnSession.mock.calls.map(([, sessionId, method]) => [sessionId, method])).toEqual([
      ['page', 'Page.getFrameTree'],
      ['page', 'Runtime.callFunctionOn'],
    ]);
    expect(sendOnSession.mock.calls[1]?.[3]).toEqual({
      functionDeclaration: String(INJECTION.func),
      executionContextId: 12,
      arguments: [{ value: INJECTION.args[0] }],
      awaitPromise: true,
      returnByValue: true,
    });
  });

  it('reaches a frame of another site on that frame’s own session', async () => {
    const elsewhere = makeContext('child-iframe-1::4', { frameId: 'F-OUT', targetKind: 'iframe' });
    const { runner, sendOnSession } = makeRunner([frameWorld, elsewhere], async (_tabId, _sessionId, method) =>
      method === 'Page.getFrameTree'
        ? { frameTree: { frame: { id: 'F-OUT', loaderId: 'L-OUT' } } }
        : { result: { value: SENT } },
    );
    await expect(runner.runInFrame(TAB, 'F-OUT', 'L-OUT', INJECTION)).resolves.toEqual(SENT);
    expect(sendOnSession.mock.calls.map(([, sessionId]) => sessionId)).toEqual(['child-iframe-1', 'child-iframe-1']);
    expect(sendOnSession.mock.calls[1]?.[3]).toMatchObject({ executionContextId: 4 });
  });

  it('runs nothing where the frame shows another document: it kept its id, and that document made no such request', async () => {
    const { runner, sendOnSession } = makeRunner([frameWorld], answering('L-NEXT'));
    await expect(runner.runInFrame(TAB, 'F-INNER', 'L-INNER', INJECTION)).rejects.toThrow('another document');
    expect(sendOnSession.mock.calls.map(([, , method]) => method)).toEqual(['Page.getFrameTree']);
  });

  it('takes the world listed last for the frame: the one of the document it shows now', async () => {
    const { runner, sendOnSession } = makeRunner(
      [frameWorld, makeContext('page::19', { frameId: 'F-INNER' })],
      answering('L-INNER'),
    );
    await runner.runInFrame(TAB, 'F-INNER', 'L-INNER', INJECTION);
    expect(sendOnSession.mock.calls[1]?.[3]).toMatchObject({ executionContextId: 19 });
  });

  it.each<[string, JsContext[]]>([
    ['the debugger lists no world for the frame', [makeContext('page::3', { frameId: 'F-MAIN' })]],
    ['its only world is one the page’s code does not run in', [{ ...frameWorld, isDefault: false }]],
    ['the world named is a worker’s', [{ ...frameWorld, targetKind: 'worker' }]],
    ['no world is listed at all', []],
  ])('runs nothing where %s', async (_where, contexts) => {
    const { runner, sendOnSession } = makeRunner(contexts, answering('L-INNER'));
    await expect(runner.runInFrame(TAB, 'F-INNER', 'L-INNER', INJECTION)).rejects.toThrow('no such world');
    expect(sendOnSession).not.toHaveBeenCalled();
  });

  it('rejects where the session went away mid-call, and where the function threw', async () => {
    const gone = makeRunner([frameWorld], async (_tabId, _sessionId, method) => {
      if (method === 'Page.getFrameTree') return tree('L-INNER');
      throw new Error('Cannot find context with specified id');
    });
    await expect(gone.runner.runInFrame(TAB, 'F-INNER', 'L-INNER', INJECTION)).rejects.toThrow('Cannot find context');
    const threw = makeRunner([frameWorld], answering('L-INNER', { exceptionDetails: { text: 'Uncaught' } }));
    await expect(threw.runner.runInFrame(TAB, 'F-INNER', 'L-INNER', INJECTION)).rejects.toThrow('threw');
  });
});

describe('a dedicated worker', () => {
  const workerWorld = makeContext('child-worker-1::2', { targetKind: 'worker', worldType: 'worker' });
  const watched = { 'WORKER-1': 'child-worker-1' };

  it('runs the function on the session that watches the worker’s target', async () => {
    const { runner, sendOnSession } = makeRunner(
      [makeContext('page::3', { frameId: 'F-MAIN' }), workerWorld],
      async () => ({ result: { value: SENT } }),
      watched,
    );
    await expect(runner.runInWorker(TAB, 'WORKER-1', INJECTION)).resolves.toEqual(SENT);
    expect(sendOnSession).toHaveBeenCalledExactlyOnceWith(TAB, 'child-worker-1', 'Runtime.callFunctionOn', {
      functionDeclaration: String(INJECTION.func),
      executionContextId: 2,
      arguments: [{ value: INJECTION.args[0] }],
      awaitPromise: true,
      returnByValue: true,
    });
  });

  it('runs nothing where no worker with that target is watched: it has ended', async () => {
    const { runner, sendOnSession } = makeRunner([workerWorld], async () => ({ result: { value: SENT } }), {});
    await expect(runner.runInWorker(TAB, 'WORKER-1', INJECTION)).rejects.toThrow('no such worker');
    expect(sendOnSession).not.toHaveBeenCalled();
  });

  it('runs nothing in another worker’s world, nor in a frame’s on the same session', async () => {
    const others = [
      makeContext('child-worker-2::2', { targetKind: 'worker', worldType: 'worker' }),
      makeContext('child-worker-1::5', { targetKind: 'iframe', frameId: 'F-OUT' }),
    ];
    const { runner, sendOnSession } = makeRunner(others, async () => ({ result: { value: SENT } }), watched);
    await expect(runner.runInWorker(TAB, 'WORKER-1', INJECTION)).rejects.toThrow('no such world');
    expect(sendOnSession).not.toHaveBeenCalled();
  });

  it('rejects where the worker ended mid-call', async () => {
    const { runner } = makeRunner(
      [workerWorld],
      async () => {
        throw new Error('Session with given id not found.');
      },
      watched,
    );
    await expect(runner.runInWorker(TAB, 'WORKER-1', INJECTION)).rejects.toThrow('Session with given id not found');
  });
});
