/**
 * Send again, the background's part: the request comes from the record of
 * the row the ask names, goes to the document that made it, and what comes
 * back from the page is read as a stranger's word.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { MergedFire } from '@openheaders/core/rule-fire-stream';
import type { InspectorHarEntry } from '@openheaders/core/types';
import type { FuncInjection, SendAgainConfig } from '@openheaders/rule-engine/content-scripts';
import { describe, expect, it, type Mock, vi } from 'vitest';
import { createSendAgain, ruleWrittenRequestHeaders, type SendAgainDeps } from '@/background/send-again/send-again';

type HarRequest = NonNullable<InspectorHarEntry['request']>;

function makeLifecycle(overrides: Partial<RequestLifecycle> = {}, request: Partial<HarRequest> = {}): RequestLifecycle {
  return {
    tabId: 7,
    requestId: 'r1',
    url: 'https://api.openheaders.io/v2/orders',
    method: 'GET',
    resourceType: 'xmlhttprequest',
    documentId: 'DOC-FIRST',
    phase: 'completed',
    redirectHopCount: 0,
    redirectHops: [],
    startedAtMs: 1000,
    hopStartedAtMs: 1000,
    har: [
      {
        startedDateTime: '2026-12-09T10:00:00.000Z',
        request: {
          method: 'GET',
          url: 'https://api.openheaders.io/v2/orders',
          headers: [],
          queryString: [],
          ...request,
        },
        _ohHeaderCapture: { request: 'effective', response: 'raw' },
      },
    ],
    harBodyByHop: [],
    ...overrides,
  };
}

function makeFire(requestId: string, headerName: string, direction: 'request' | 'response' = 'request'): MergedFire {
  return {
    authoritative: true,
    record: {
      ruleUid: 'hd000001',
      url: 'https://api.openheaders.io/v2/orders',
      pattern: '*://api.openheaders.io/*',
      resourceType: 'xmlhttprequest',
      t: 1000,
      evidence: 'confirmed',
      requestId,
      ruleSnapshot: {
        ruleUid: 'hd000001',
        name: 'Env header',
        type: 'header',
        enabled: true,
        headerMods: [{ direction, operation: 'override', headerName, valueResolved: 'staging' }],
      },
    },
  };
}

type DepMocks = { [K in keyof SendAgainDeps]: Mock<SendAgainDeps[K]> };

function makeDeps(rows: RequestLifecycle[], overrides: Partial<DepMocks> = {}): DepMocks {
  return {
    lifecycleOf: vi.fn<SendAgainDeps['lifecycleOf']>((tabId, requestId) =>
      rows.find((row) => row.tabId === tabId && row.requestId === requestId),
    ),
    firesOf: vi.fn<SendAgainDeps['firesOf']>(() => []),
    debugged: vi.fn<SendAgainDeps['debugged']>(() => true),
    isMainFrame: vi.fn<SendAgainDeps['isMainFrame']>(() => true),
    documentShown: vi.fn<SendAgainDeps['documentShown']>(async () => 'DOC-SHOWN'),
    loaderShown: vi.fn<SendAgainDeps['loaderShown']>(async () => 'LOADER-1'),
    heldBody: vi.fn<SendAgainDeps['heldBody']>(async () => null),
    runInDocument: vi.fn<SendAgainDeps['runInDocument']>(async () => ({ sent: true, status: 200 })),
    runInFrame: vi.fn<SendAgainDeps['runInFrame']>(async () => ({ sent: true, status: 200 })),
    runInWorker: vi.fn<SendAgainDeps['runInWorker']>(async () => ({ sent: true, status: 200 })),
    ...overrides,
  };
}

const handedOver = (deps: DepMocks): SendAgainConfig => {
  const injection: FuncInjection | undefined = deps.runInDocument.mock.calls[0]?.[2];
  if (!injection) throw new Error('nothing was run in the page');
  return injection.args[0] as SendAgainConfig;
};

describe('createSendAgain', () => {
  it('answers a row it has no record of, and runs nothing', async () => {
    const deps = makeDeps([]);
    await expect(createSendAgain(deps)(7, 'nope', true)).resolves.toEqual({ ok: false, reason: 'unknown-request' });
    expect(deps.runInDocument).not.toHaveBeenCalled();
  });

  it('runs the recorded request in the document the row names, and answers the status', async () => {
    const deps = makeDeps([makeLifecycle({}, { headers: [{ name: 'X-App', value: '1' }] })]);
    await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: true, status: 200 });
    expect(deps.runInDocument).toHaveBeenCalledExactlyOnceWith(
      7,
      'DOC-FIRST',
      expect.objectContaining({ kind: 'func' }),
    );
    expect(handedOver(deps)).toEqual({
      url: 'https://api.openheaders.io/v2/orders',
      method: 'GET',
      headers: [['X-App', '1']],
      body: null,
      credentials: 'same-origin',
    });
    // A row that names its own document is never tied to whatever the tab shows now.
    expect(deps.documentShown).not.toHaveBeenCalled();
    expect(deps.loaderShown).not.toHaveBeenCalled();
  });

  it('hands the page no cookie', async () => {
    const deps = makeDeps([
      makeLifecycle(
        {},
        {
          headers: [
            { name: 'Cookie', value: 'sid=only-the-browser-reads-this' },
            { name: 'Authorization', value: 'Bearer page-token' },
          ],
        },
      ),
    ]);
    await createSendAgain(deps)(7, 'r1', false);
    expect(JSON.stringify(handedOver(deps))).not.toContain('only-the-browser-reads-this');
    expect(handedOver(deps).headers).toEqual([['Authorization', 'Bearer page-token']]);
    expect(handedOver(deps).credentials).toBe('include');
  });

  it('hands the page none of the headers only the wire held, and the cache mode the browser wrote one of them for', async () => {
    const row = makeLifecycle(
      {},
      {
        headers: [
          { name: 'Accept', value: '*/*' },
          { name: 'Cache-Control', value: 'max-age=0' },
          { name: 'Content-Type', value: 'text/plain; charset=UTF-8' },
          { name: 'If-None-Match', value: '"v1"' },
        ],
      },
    );
    const entry = row.har[0];
    if (!entry) throw new Error('the row holds its entry');
    entry._ohWireOnlyRequestHeaders = ['accept', 'cache-control', 'if-none-match'];
    const deps = makeDeps([row]);
    await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: true, status: 200 });
    expect(handedOver(deps)).toEqual({
      url: 'https://api.openheaders.io/v2/orders',
      method: 'GET',
      headers: [['Content-Type', 'text/plain; charset=UTF-8']],
      body: null,
      credentials: 'same-origin',
      cache: 'no-cache',
    });
  });

  it('leaves out a header a rule wrote on this request, and keeps one a rule wrote on another', async () => {
    const row = makeLifecycle(
      {},
      {
        headers: [
          { name: 'X-Env', value: 'staging' },
          { name: 'X-Other', value: 'kept' },
        ],
      },
    );
    const deps = makeDeps([row], {
      firesOf: vi.fn<SendAgainDeps['firesOf']>(() => [makeFire('r1', 'x-env'), makeFire('r2', 'x-other')]),
    });
    await createSendAgain(deps)(7, 'r1', false);
    expect(handedOver(deps).headers).toEqual([['X-Other', 'kept']]);
    expect(deps.firesOf).toHaveBeenCalledWith(7);
  });

  it('passes on what the record itself refuses', async () => {
    const deps = makeDeps([makeLifecycle({ phase: 'pending', har: [] })]);
    await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: false, reason: 'in-flight' });
    expect(deps.runInDocument).not.toHaveBeenCalled();
  });

  it('sends a request whose answer has begun and not ended', async () => {
    const deps = makeDeps([makeLifecycle({ phase: 'headers-received' })]);
    await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: true, status: 200 });
    expect(deps.runInDocument).toHaveBeenCalledTimes(1);
  });

  describe('a request that may change something', () => {
    const post = () =>
      makeLifecycle(
        { method: 'POST' },
        {
          method: 'POST',
          headers: [{ name: 'Content-Length', value: '2' }],
          postData: { mimeType: 'application/json', text: '{}' },
        },
      );

    it('is not sent without the person’s yes', async () => {
      const deps = makeDeps([post()]);
      await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'needs-asking' });
      expect(deps.runInDocument).not.toHaveBeenCalled();
    });

    it('is sent with it, body and all', async () => {
      const deps = makeDeps([post()]);
      await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: true, status: 200 });
      expect(handedOver(deps)).toMatchObject({ method: 'POST', body: { content: '{}', encoding: '' } });
    });
  });

  describe('a row the debugger captured', () => {
    const debugged = (overrides: Partial<RequestLifecycle> = {}) =>
      makeLifecycle({ documentId: undefined, loaderId: 'LOADER-1', frameId: 'FRAME-MAIN', ...overrides });

    it('runs in the document shown now where the tab still shows the row’s loader', async () => {
      const deps = makeDeps([debugged()]);
      await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: true, status: 200 });
      expect(deps.isMainFrame).toHaveBeenCalledWith(7, 'FRAME-MAIN');
      expect(deps.runInDocument).toHaveBeenCalledExactlyOnceWith(7, 'DOC-SHOWN', expect.anything());
    });

    it('reads the document before the loader', async () => {
      const order: string[] = [];
      const deps = makeDeps([debugged()], {
        documentShown: vi.fn<SendAgainDeps['documentShown']>(async () => {
          order.push('document');
          return 'DOC-SHOWN';
        }),
        loaderShown: vi.fn<SendAgainDeps['loaderShown']>(async () => {
          order.push('loader');
          return 'LOADER-1';
        }),
      });
      await createSendAgain(deps)(7, 'r1', false);
      expect(order).toEqual(['document', 'loader']);
    });

    it.each([
      ['the tab shows another loader', { loaderShown: vi.fn<SendAgainDeps['loaderShown']>(async () => 'LOADER-2') }],
      [
        'no debugger is on the tab any more',
        { loaderShown: vi.fn<SendAgainDeps['loaderShown']>(async () => undefined) },
      ],
      [
        'the browser names no document',
        { documentShown: vi.fn<SendAgainDeps['documentShown']>(async () => undefined) },
      ],
    ])('is not sent where %s: the page is gone', async (_why, overrides) => {
      const deps = makeDeps([debugged()], overrides);
      await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'page-gone' });
      expect(deps.runInDocument).not.toHaveBeenCalled();
    });

    it('is not sent where no debugger is on the tab: nothing ties the row to the page shown', async () => {
      const deps = makeDeps([debugged()], { debugged: vi.fn<SendAgainDeps['debugged']>(() => false) });
      await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'debugger-off' });
      expect(deps.debugged).toHaveBeenCalledWith(7);
      expect(deps.isMainFrame).not.toHaveBeenCalled();
      expect(deps.documentShown).not.toHaveBeenCalled();
      expect(deps.runInDocument).not.toHaveBeenCalled();
    });

    describe('made by a frame inside the page', () => {
      const inner = { isMainFrame: vi.fn<SendAgainDeps['isMainFrame']>(() => false) };
      const byFrame = (overrides: Partial<RequestLifecycle> = {}) => debugged({ frameId: 'FRAME-INNER', ...overrides });

      it('runs in that frame, held to the row’s loader, and answers the status', async () => {
        const deps = makeDeps([byFrame()], inner);
        await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: true, status: 200 });
        expect(deps.runInFrame).toHaveBeenCalledExactlyOnceWith(
          7,
          'FRAME-INNER',
          'LOADER-1',
          expect.objectContaining({ kind: 'func' }),
        );
        // Nothing of the tab's own page is read, and nothing runs in it.
        expect(deps.documentShown).not.toHaveBeenCalled();
        expect(deps.runInDocument).not.toHaveBeenCalled();
      });

      it('answers the page gone where the frame no longer shows that loader', async () => {
        const deps = makeDeps([byFrame()], {
          ...inner,
          runInFrame: vi.fn<SendAgainDeps['runInFrame']>(async () => {
            throw new Error('the frame shows another document');
          }),
        });
        await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'page-gone' });
        expect(deps.runInDocument).not.toHaveBeenCalled();
      });

      it('is not sent where no debugger is on the tab', async () => {
        const deps = makeDeps([byFrame()], { ...inner, debugged: vi.fn<SendAgainDeps['debugged']>(() => false) });
        await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'debugger-off' });
        expect(deps.runInFrame).not.toHaveBeenCalled();
      });

      it('is not sent where its row names no frame', async () => {
        const deps = makeDeps([byFrame({ frameId: undefined })], inner);
        await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'not-the-page' });
        expect(deps.runInFrame).not.toHaveBeenCalled();
      });

      it('reads what the frame hands back as a stranger’s word', async () => {
        const deps = makeDeps([byFrame()], {
          ...inner,
          runInFrame: vi.fn<SendAgainDeps['runInFrame']>(async () => ({ sent: true, status: 'OK' })),
        });
        await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'page-refused' });
      });
    });

    describe('made by a dedicated worker', () => {
      const byWorker = (overrides: Partial<RequestLifecycle> = {}) =>
        debugged({ loaderId: undefined, frameId: undefined, workerTargetId: 'WORKER-1', ...overrides });

      it('runs in that worker, and answers the status', async () => {
        const deps = makeDeps([byWorker()]);
        await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: true, status: 200 });
        expect(deps.runInWorker).toHaveBeenCalledExactlyOnceWith(
          7,
          'WORKER-1',
          expect.objectContaining({ kind: 'func' }),
        );
        expect(deps.isMainFrame).not.toHaveBeenCalled();
        expect(deps.runInDocument).not.toHaveBeenCalled();
        expect(deps.runInFrame).not.toHaveBeenCalled();
      });

      it('answers that the worker is gone where it has ended', async () => {
        const deps = makeDeps([byWorker()], {
          runInWorker: vi.fn<SendAgainDeps['runInWorker']>(async () => {
            throw new Error('no such worker is watched');
          }),
        });
        await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'worker-gone' });
        expect(deps.runInDocument).not.toHaveBeenCalled();
      });

      it('is not sent where no debugger is on the tab', async () => {
        const deps = makeDeps([byWorker()], { debugged: vi.fn<SendAgainDeps['debugged']>(() => false) });
        await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'debugger-off' });
        expect(deps.runInWorker).not.toHaveBeenCalled();
      });
    });

    describe('with a body the record does not hold', () => {
      const TYPE = 'multipart/form-data; boundary=----x';
      // Twelve bytes, two of them no UTF-8.
      const BYTES = { content: 'AP8QgEpvaG4gRG9l', encoding: 'base64' } as const;
      const upload = (overrides: Partial<RequestLifecycle> = {}): RequestLifecycle => {
        const row = debugged({ method: 'POST', ...overrides });
        const request = {
          method: 'POST',
          url: 'https://api.openheaders.io/v2/orders',
          queryString: [],
          headers: [
            { name: 'Content-Type', value: TYPE },
            { name: 'Content-Length', value: '12' },
          ],
        };
        return {
          ...row,
          har: [{ ...row.har[0], startedDateTime: '2026-12-10T10:00:00.000Z', request, _ohRequestHasBody: true }],
        };
      };
      const holding = (held: Awaited<ReturnType<SendAgainDeps['heldBody']>>) =>
        makeDeps([upload()], { heldBody: vi.fn<SendAgainDeps['heldBody']>(async () => held) });

      it('asks the debugger that watched it and sends what it hands back, with the page’s own type', async () => {
        const deps = holding(BYTES);
        await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: true, status: 200 });
        expect(deps.heldBody).toHaveBeenCalledExactlyOnceWith(7, 'r1');
        expect(handedOver(deps)).toEqual({
          url: 'https://api.openheaders.io/v2/orders',
          method: 'POST',
          headers: [['Content-Type', TYPE]],
          body: BYTES,
          credentials: 'same-origin',
        });
      });

      it('sends a text as the text it is', async () => {
        const deps = holding({ content: 'Jöhn Dœ 12', encoding: '' });
        await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: true, status: 200 });
        expect(handedOver(deps).body).toEqual({ content: 'Jöhn Dœ 12', encoding: '' });
      });

      it('is not sent where the debugger hands nothing back', async () => {
        const deps = holding(null);
        await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: false, reason: 'body-not-kept' });
        expect(deps.runInDocument).not.toHaveBeenCalled();
      });

      it('is not sent where what comes back is not the length the wire declared', async () => {
        const deps = holding({ content: 'AP8QgEpvaG4=', encoding: 'base64' });
        await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: false, reason: 'body-not-kept' });
        expect(deps.runInDocument).not.toHaveBeenCalled();
      });

      it('asks for no body before the person’s yes, nor for a page that is gone', async () => {
        const unasked = holding(BYTES);
        await expect(createSendAgain(unasked)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'needs-asking' });
        expect(unasked.heldBody).not.toHaveBeenCalled();
        const gone = makeDeps([upload()], {
          heldBody: vi.fn<SendAgainDeps['heldBody']>(async () => BYTES),
          loaderShown: vi.fn<SendAgainDeps['loaderShown']>(async () => 'LOADER-2'),
        });
        await expect(createSendAgain(gone)(7, 'r1', true)).resolves.toEqual({ ok: false, reason: 'page-gone' });
        expect(gone.heldBody).not.toHaveBeenCalled();
      });

      it('says the body was not kept where no debugger is on the tab: Debug mode would not bring it back', async () => {
        const deps = makeDeps([upload()], {
          heldBody: vi.fn<SendAgainDeps['heldBody']>(async () => BYTES),
          debugged: vi.fn<SendAgainDeps['debugged']>(() => false),
        });
        await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: false, reason: 'body-not-kept' });
        expect(deps.heldBody).not.toHaveBeenCalled();
        expect(deps.runInDocument).not.toHaveBeenCalled();
      });

      it('asks for none where the record holds the body', async () => {
        const deps = makeDeps([debugged()]);
        await createSendAgain(deps)(7, 'r1', false);
        expect(deps.heldBody).not.toHaveBeenCalled();
      });
    });
  });

  it('is not sent where the row names no document at all', async () => {
    const deps = makeDeps([makeLifecycle({ documentId: undefined })]);
    await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'not-the-page' });
    expect(deps.runInDocument).not.toHaveBeenCalled();
  });

  describe('a row a frame inside the page made, captured with no debugger', () => {
    const byFrame = () => makeLifecycle({ documentId: undefined, frameDocumentId: 'DOC-FRAME' });

    it('runs in the frame’s own document, whatever the tab shows now', async () => {
      const deps = makeDeps([byFrame()]);
      await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: true, status: 200 });
      expect(deps.runInDocument).toHaveBeenCalledExactlyOnceWith(7, 'DOC-FRAME', expect.anything());
      expect(deps.debugged).not.toHaveBeenCalled();
      expect(deps.documentShown).not.toHaveBeenCalled();
    });

    it('answers the page gone where the frame has loaded another document since', async () => {
      const deps = makeDeps([byFrame()], {
        runInDocument: vi.fn<SendAgainDeps['runInDocument']>(async () => {
          throw new Error('No document with id DOC-FRAME in tab with id 7');
        }),
      });
      await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'page-gone' });
    });
  });

  it('answers the page gone where the browser finds no such document', async () => {
    const deps = makeDeps([makeLifecycle()], {
      runInDocument: vi.fn<SendAgainDeps['runInDocument']>(async () => {
        throw new Error('No document with id DOC-FIRST in tab with id 7');
      }),
    });
    await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'page-gone' });
  });

  it.each([
    [undefined],
    [null],
    ['sent'],
    [{ sent: false }],
    [{ sent: true }],
    [{ sent: true, status: '200' }],
    [{ sent: true, status: 200.5 }],
    [{ sent: true, status: -1 }],
    [{ sent: true, status: 1000 }],
    [{ sent: 'true', status: 200 }],
  ])('reads %j from the page as not sent', async (outcome) => {
    const deps = makeDeps([makeLifecycle()], {
      runInDocument: vi.fn<SendAgainDeps['runInDocument']>(async () => outcome),
    });
    await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'page-refused' });
  });

  it('answers nothing but the status, whatever else the page hands back', async () => {
    const deps = makeDeps([makeLifecycle()], {
      runInDocument: vi.fn<SendAgainDeps['runInDocument']>(async () => ({
        sent: true,
        status: 204,
        body: 'secret',
        ok: 'forged',
      })),
    });
    await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: true, status: 204 });
  });
});

describe('ruleWrittenRequestHeaders', () => {
  it('names, in lower case, the request headers of the rules that fired on the request', () => {
    const fires = [makeFire('r1', 'X-Env'), makeFire('r1', 'X-Served', 'response'), makeFire('r2', 'X-Other')];
    expect([...ruleWrittenRequestHeaders(fires, 'r1')]).toEqual(['x-env']);
  });

  it('names none for a silent match: its request never reached the network, so no rule wrote on it', () => {
    const matched = makeFire('r1', 'X-Env');
    const fires = [{ authoritative: false, record: { ...matched.record, evidence: 'silent' as const } }];
    expect([...ruleWrittenRequestHeaders(fires, 'r1')]).toEqual([]);
  });

  it('names none for a fire that carries no snapshot of its rule', () => {
    const bare = makeFire('r1', 'X-Env');
    const fires = [{ ...bare, record: { ...bare.record, ruleSnapshot: undefined } }];
    expect([...ruleWrittenRequestHeaders(fires, 'r1')]).toEqual([]);
  });
});

describe('createSendAgain, for a request with no answer yet', () => {
  const BODY = '{"name":"John Doe"}';
  /** The debugger's row once the request has left: no entry, the wire's own headers, its document by the loader. */
  const unanswered = (overrides: Partial<RequestLifecycle> = {}): RequestLifecycle =>
    makeLifecycle({
      method: 'POST',
      phase: 'pending',
      har: [],
      documentId: undefined,
      loaderId: 'LOADER-1',
      frameId: 'FRAME-MAIN',
      requestHeaders: [
        { name: 'Content-Type', value: 'application/json' },
        { name: 'Content-Length', value: String(BODY.length) },
      ],
      requestHeadersProvisional: false,
      ...overrides,
    });
  const holding = (held: Awaited<ReturnType<SendAgainDeps['heldBody']>>) =>
    makeDeps([unanswered()], { heldBody: vi.fn<SendAgainDeps['heldBody']>(async () => held) });

  it('asks the debugger for the body, and has the page make the request with it', async () => {
    const deps = holding({ content: BODY, encoding: '' });
    await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: true, status: 200 });
    expect(deps.heldBody).toHaveBeenCalledExactlyOnceWith(7, 'r1');
    expect(deps.runInDocument).toHaveBeenCalledExactlyOnceWith(
      7,
      'DOC-SHOWN',
      expect.objectContaining({ kind: 'func' }),
    );
    expect(handedOver(deps)).toEqual({
      url: 'https://api.openheaders.io/v2/orders',
      method: 'POST',
      headers: [['Content-Type', 'application/json']],
      body: { content: BODY, encoding: '' },
      credentials: 'same-origin',
    });
  });

  it.each([[null], [{ content: '{"name":"John"}', encoding: '' as const }]])(
    'sends nothing where the debugger does not hand the body back whole',
    async (held) => {
      const deps = holding(held);
      await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: false, reason: 'body-not-kept' });
      expect(deps.runInDocument).not.toHaveBeenCalled();
    },
  );

  it('asks nothing of the debugger without the person’s yes', async () => {
    const deps = holding({ content: BODY, encoding: '' });
    await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: false, reason: 'needs-asking' });
    expect(deps.heldBody).not.toHaveBeenCalled();
    expect(deps.runInDocument).not.toHaveBeenCalled();
  });

  describe('captured with no debugger', () => {
    const plain = (overrides: Partial<RequestLifecycle> = {}): RequestLifecycle =>
      makeLifecycle({
        phase: 'pending',
        har: [],
        requestHeaders: [{ name: 'X-App', value: '1' }],
        requestHeadersProvisional: true,
        ...overrides,
      });

    it('has the document its row names make a GET again, with the headers it went out with', async () => {
      const deps = makeDeps([plain()]);
      await expect(createSendAgain(deps)(7, 'r1', false)).resolves.toEqual({ ok: true, status: 200 });
      expect(deps.runInDocument).toHaveBeenCalledExactlyOnceWith(
        7,
        'DOC-FIRST',
        expect.objectContaining({ kind: 'func' }),
      );
      expect(handedOver(deps)).toMatchObject({ method: 'GET', headers: [['X-App', '1']], body: null });
    });

    it('passes on that a body was never held', async () => {
      const deps = makeDeps([plain({ method: 'POST' })]);
      await expect(createSendAgain(deps)(7, 'r1', true)).resolves.toEqual({ ok: false, reason: 'body-never-held' });
      expect(deps.runInDocument).not.toHaveBeenCalled();
    });
  });
});
