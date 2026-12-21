/**
 * Edit and send, the background's part: the read hands back what a row
 * would be sent again as, and a request changed by hand has its references
 * filled in, is judged, then sent only in the document that made the row's
 * own.
 */

import type { EditedRequest, RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { InspectorHarEntry } from '@openheaders/core/types';
import type { FuncInjection, SendAgainConfig } from '@openheaders/rule-engine/content-scripts';
import { describe, expect, it, type Mock, vi } from 'vitest';
import { createEditAndSend } from '@/background/send-again/edit-and-send';
import type { FillReferences } from '@/background/send-again/edited-request-references';
import type { SendAgainDeps } from '@/background/send-again/send-again';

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
        startedDateTime: '2026-12-10T10:00:00.000Z',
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

const debugged = (overrides: Partial<RequestLifecycle> = {}, request: Partial<HarRequest> = {}): RequestLifecycle =>
  makeLifecycle({ documentId: undefined, loaderId: 'LOADER-1', frameId: 'FRAME-MAIN', ...overrides }, request);

/** A debugger's row whose twelve-byte body the record left with the debugger. */
function upload(): RequestLifecycle {
  const row = debugged({ method: 'POST' });
  const request = {
    method: 'POST',
    url: 'https://api.openheaders.io/v2/orders',
    queryString: [],
    headers: [
      { name: 'Content-Type', value: 'application/octet-stream' },
      { name: 'Content-Length', value: '12' },
    ],
  };
  return {
    ...row,
    har: [{ ...row.har[0], startedDateTime: '2026-12-10T10:00:00.000Z', request, _ohRequestHasBody: true }],
  };
}

const BYTES = { content: 'AP8QgEpvaG4gRG9l', encoding: 'base64' } as const;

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

const edited = (overrides: Partial<EditedRequest> = {}): EditedRequest => ({
  url: 'https://api.openheaders.io/v2/orders?state=closed',
  method: 'GET',
  headers: [['X-App', '2']],
  body: null,
  ...overrides,
});

/** A request that holds no reference: nothing is filled in. */
const asWritten: FillReferences = async (request) => ({ request, sent: () => undefined });

const acts = (deps: SendAgainDeps, fill: FillReferences = asWritten) => createEditAndSend(deps, fill);

/** How a send of `edited()` as it stands went. */
const SENT = { ok: true, status: 200, url: 'https://api.openheaders.io/v2/orders?state=closed' };

describe('the read', () => {
  it('answers a row it has no record of', async () => {
    const deps = makeDeps([]);
    await expect(acts(deps).read(7, 'nope')).resolves.toEqual({ ok: false, reason: 'unknown-request' });
  });

  it('hands back the request the row would be sent again as, and runs nothing in the page', async () => {
    const deps = makeDeps([
      makeLifecycle(
        {},
        {
          headers: [
            { name: 'X-App', value: '1' },
            { name: 'Cookie', value: 'sid=1' },
          ],
        },
      ),
    ]);
    await expect(acts(deps).read(7, 'r1')).resolves.toEqual({
      ok: true,
      request: {
        url: 'https://api.openheaders.io/v2/orders',
        method: 'GET',
        headers: [['X-App', '1']],
        body: null,
        credentials: 'include',
      },
    });
    expect(deps.runInDocument).not.toHaveBeenCalled();
  });

  it('asks nobody’s yes: a request that may change something is read as any other', async () => {
    const post = makeLifecycle(
      { method: 'POST' },
      {
        method: 'POST',
        headers: [{ name: 'Content-Length', value: '2' }],
        postData: { mimeType: 'application/json', text: '{}' },
      },
    );
    await expect(acts(makeDeps([post])).read(7, 'r1')).resolves.toMatchObject({
      ok: true,
      request: { method: 'POST', body: { content: '{}', encoding: '' } },
    });
  });

  it('asks the debugger for a body the record left with it, and hands it back whole', async () => {
    const deps = makeDeps([upload()], { heldBody: vi.fn<SendAgainDeps['heldBody']>(async () => BYTES) });
    await expect(acts(deps).read(7, 'r1')).resolves.toMatchObject({ ok: true, request: { body: BYTES } });
    expect(deps.heldBody).toHaveBeenCalledExactlyOnceWith(7, 'r1');
  });

  it('says the body was not kept where the debugger hands back another length', async () => {
    const deps = makeDeps([upload()], {
      heldBody: vi.fn<SendAgainDeps['heldBody']>(async () => ({ content: 'AP8QgEpvaG4=', encoding: 'base64' })),
    });
    await expect(acts(deps).read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'body-not-kept' });
  });

  it('passes on what the record itself refuses', async () => {
    const deps = makeDeps([makeLifecycle({ resourceType: 'image' })]);
    await expect(acts(deps).read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'not-page-code' });
  });

  it('reads nothing from a row of a page the tab has left', async () => {
    const deps = makeDeps([upload()], {
      heldBody: vi.fn<SendAgainDeps['heldBody']>(async () => BYTES),
      loaderShown: vi.fn<SendAgainDeps['loaderShown']>(async () => 'LOADER-2'),
    });
    await expect(acts(deps).read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'page-gone' });
    expect(deps.heldBody).not.toHaveBeenCalled();
  });
});

describe('the send', () => {
  it('answers a row it has no record of, and runs nothing', async () => {
    const deps = makeDeps([]);
    await expect(acts(deps).send(7, 'nope', edited(), true)).resolves.toEqual({
      ok: false,
      reason: 'unknown-request',
    });
    expect(deps.runInDocument).not.toHaveBeenCalled();
  });

  it('runs the request as changed in the document the row names, and answers the status', async () => {
    const deps = makeDeps([makeLifecycle({}, { headers: [{ name: 'X-App', value: '1' }] })]);
    await expect(acts(deps).send(7, 'r1', edited(), false)).resolves.toEqual(SENT);
    expect(deps.runInDocument).toHaveBeenCalledExactlyOnceWith(
      7,
      'DOC-FIRST',
      expect.objectContaining({ kind: 'func' }),
    );
    expect(handedOver(deps)).toEqual({
      url: 'https://api.openheaders.io/v2/orders?state=closed',
      method: 'GET',
      headers: [['X-App', '2']],
      body: null,
      credentials: 'same-origin',
    });
  });

  it('answers the status the page handed back, whatever it is', async () => {
    const deps = makeDeps([makeLifecycle()], {
      runInDocument: vi.fn<SendAgainDeps['runInDocument']>(async () => ({ sent: true, status: 404 })),
    });
    await expect(acts(deps).send(7, 'r1', edited(), false)).resolves.toEqual({ ...SENT, status: 404 });
  });

  it('hands the page no cookie typed by hand', async () => {
    const deps = makeDeps([makeLifecycle()]);
    await acts(deps).send(
      7,
      'r1',
      edited({
        headers: [
          ['Cookie', 'sid=stolen'],
          ['X-App', '2'],
        ],
      }),
      false,
    );
    expect(handedOver(deps).headers).toEqual([['X-App', '2']]);
  });

  it('sends a GET changed into a POST only with the person’s yes', async () => {
    const post = edited({ method: 'POST', body: { content: '{"total":0}', encoding: '' } });
    const unasked = makeDeps([makeLifecycle()]);
    await expect(acts(unasked).send(7, 'r1', post, false)).resolves.toEqual({
      ok: false,
      reason: 'needs-asking',
    });
    expect(unasked.runInDocument).not.toHaveBeenCalled();
    const asked = makeDeps([makeLifecycle()]);
    await expect(acts(asked).send(7, 'r1', post, true)).resolves.toEqual(SENT);
    expect(handedOver(asked)).toMatchObject({ method: 'POST', body: { content: '{"total":0}', encoding: '' } });
  });

  it('sends a POST changed into a GET with no yes, and with no body', async () => {
    const row = makeLifecycle(
      { method: 'POST' },
      {
        method: 'POST',
        headers: [{ name: 'Content-Length', value: '2' }],
        postData: { mimeType: 'application/json', text: '{}' },
      },
    );
    const deps = makeDeps([row]);
    const get = edited({ body: { content: '{}', encoding: '' } });
    await expect(acts(deps).send(7, 'r1', get, false)).resolves.toEqual(SENT);
    expect(handedOver(deps)).toMatchObject({ method: 'GET', body: null });
  });

  it.each([
    ['an address that is no web address', { url: 'javascript:alert(1)' }],
    ['a method a page may not use', { method: 'CONNECT' }],
    ['a header that breaks the line', { headers: [['X-App', '1\r\nCookie: sid=1']] as const }],
  ])('refuses %s before any page is asked', async (_what, overrides) => {
    const deps = makeDeps([makeLifecycle()]);
    await expect(acts(deps).send(7, 'r1', edited(overrides), true)).resolves.toEqual({
      ok: false,
      reason: 'edit-not-sendable',
    });
    expect(deps.documentShown).not.toHaveBeenCalled();
    expect(deps.runInDocument).not.toHaveBeenCalled();
  });

  it('sends nothing from a row that cannot be sent again', async () => {
    const deps = makeDeps([makeLifecycle({ resourceType: 'image' })]);
    await expect(acts(deps).send(7, 'r1', edited(), true)).resolves.toEqual({
      ok: false,
      reason: 'not-page-code',
    });
    expect(deps.runInDocument).not.toHaveBeenCalled();
  });

  it('sends cookies to another site only where the first request carried them there', async () => {
    const carried = makeLifecycle({}, { headers: [{ name: 'Cookie', value: 'sid=1' }] });
    const same = makeDeps([carried]);
    await acts(same).send(7, 'r1', edited(), false);
    expect(handedOver(same).credentials).toBe('include');
    const elsewhere = makeDeps([carried]);
    await acts(elsewhere).send(7, 'r1', edited({ url: 'https://billing.openheaders.io/v2/orders' }), false);
    expect(handedOver(elsewhere).credentials).toBe('same-origin');
  });

  describe('from a row the debugger captured', () => {
    it('runs in the document shown now where the tab still shows the row’s loader', async () => {
      const deps = makeDeps([debugged()]);
      await expect(acts(deps).send(7, 'r1', edited(), false)).resolves.toEqual(SENT);
      expect(deps.isMainFrame).toHaveBeenCalledWith(7, 'FRAME-MAIN');
      expect(deps.runInDocument).toHaveBeenCalledExactlyOnceWith(7, 'DOC-SHOWN', expect.anything());
    });

    it.each([
      [
        'the tab has left the page',
        { loaderShown: vi.fn<SendAgainDeps['loaderShown']>(async () => 'LOADER-2') },
        'page-gone',
      ],
      ['no debugger is on the tab', { debugged: vi.fn<SendAgainDeps['debugged']>(() => false) }, 'debugger-off'],
    ] as const)('is not sent where %s', async (_where, overrides, reason) => {
      const deps = makeDeps([debugged()], overrides);
      await expect(acts(deps).send(7, 'r1', edited(), false)).resolves.toEqual({ ok: false, reason });
      expect(deps.runInDocument).not.toHaveBeenCalled();
    });

    it('has a frame inside the page send it, held to the row’s loader', async () => {
      const deps = makeDeps([debugged({ frameId: 'FRAME-INNER' })], {
        isMainFrame: vi.fn<SendAgainDeps['isMainFrame']>(() => false),
      });
      await expect(acts(deps).send(7, 'r1', edited(), false)).resolves.toEqual(SENT);
      expect(deps.runInFrame).toHaveBeenCalledExactlyOnceWith(7, 'FRAME-INNER', 'LOADER-1', expect.anything());
      expect(deps.runInDocument).not.toHaveBeenCalled();
    });

    it('has the dedicated worker that made the row’s request send it, and says so where it has ended', async () => {
      const byWorker = debugged({ loaderId: undefined, frameId: undefined, workerTargetId: 'WORKER-1' });
      const deps = makeDeps([byWorker]);
      await expect(acts(deps).send(7, 'r1', edited(), false)).resolves.toEqual(SENT);
      expect(deps.runInWorker).toHaveBeenCalledExactlyOnceWith(7, 'WORKER-1', expect.anything());
      const ended = makeDeps([byWorker], {
        runInWorker: vi.fn<SendAgainDeps['runInWorker']>(async () => {
          throw new Error('no such worker is watched');
        }),
      });
      await expect(acts(ended).send(7, 'r1', edited(), false)).resolves.toEqual({ ok: false, reason: 'worker-gone' });
    });

    it('asks the debugger for no body: the changed request carries its own', async () => {
      const deps = makeDeps([upload()], { heldBody: vi.fn<SendAgainDeps['heldBody']>(async () => BYTES) });
      const own = edited({ method: 'POST', body: { content: 'typed', encoding: '' } });
      await expect(acts(deps).send(7, 'r1', own, true)).resolves.toEqual(SENT);
      expect(deps.heldBody).not.toHaveBeenCalled();
      expect(handedOver(deps).body).toEqual({ content: 'typed', encoding: '' });
    });
  });

  describe('with references', () => {
    const typed = edited({ url: 'https://{{HOST}}/v2/orders', headers: [['X-App', '{{APP}}']] });
    const made = edited({ url: 'https://api.openheaders.io/v2/orders', headers: [['X-App', '{{APP}}']] });

    const filling = (over: { request?: EditedRequest; sent?: () => void } = {}) =>
      vi.fn<FillReferences>(async () => ({
        request: over.request ?? made,
        sent: over.sent ?? (() => undefined),
      }));

    it('hands the page what the values made of it, and answers the address it went to', async () => {
      const deps = makeDeps([makeLifecycle()]);
      const fill = filling();
      await expect(acts(deps, fill).send(7, 'r1', typed, false)).resolves.toEqual({
        ok: true,
        status: 200,
        url: 'https://api.openheaders.io/v2/orders',
      });
      expect(fill).toHaveBeenCalledExactlyOnceWith(typed);
      expect(handedOver(deps)).toMatchObject({
        url: 'https://api.openheaders.io/v2/orders',
        headers: [['X-App', '{{APP}}']],
      });
    });

    it('judges what the values made of it: a value that breaks the line is not sent', async () => {
      const deps = makeDeps([makeLifecycle()]);
      const fill = filling({ request: edited({ headers: [['X-App', '1\r\nCookie: sid=1']] }) });
      await expect(acts(deps, fill).send(7, 'r1', typed, false)).resolves.toEqual({
        ok: false,
        reason: 'edit-not-sendable',
      });
      expect(deps.runInDocument).not.toHaveBeenCalled();
    });

    it('sends nothing where the references refuse, and answers the line they refuse in', async () => {
      const deps = makeDeps([makeLifecycle()]);
      const fill = vi.fn<FillReferences>(async () => ({ refusal: 'Request has unresolved variables.' }));
      await expect(acts(deps, fill).send(7, 'r1', typed, true)).resolves.toEqual({
        ok: false,
        reason: 'references-refused',
        message: 'Request has unresolved variables.',
      });
      expect(deps.documentShown).not.toHaveBeenCalled();
      expect(deps.runInDocument).not.toHaveBeenCalled();
    });

    it('reads no reference for a row that cannot be sent again', async () => {
      const fill = filling();
      await acts(makeDeps([makeLifecycle({ resourceType: 'image' })]), fill).send(7, 'r1', typed, false);
      expect(fill).not.toHaveBeenCalled();
    });

    it('says its codes are used once the page sent it, and not where the page did not', async () => {
      const sent = vi.fn();
      await acts(makeDeps([makeLifecycle()]), filling({ sent })).send(7, 'r1', typed, false);
      expect(sent).toHaveBeenCalledTimes(1);

      const notSent = vi.fn();
      const refusing = makeDeps([makeLifecycle()], {
        runInDocument: vi.fn<SendAgainDeps['runInDocument']>(async () => ({ sent: false })),
      });
      await expect(acts(refusing, filling({ sent: notSent })).send(7, 'r1', typed, false)).resolves.toEqual({
        ok: false,
        reason: 'page-refused',
        url: 'https://api.openheaders.io/v2/orders',
      });
      expect(notSent).not.toHaveBeenCalled();
    });
  });

  it('answers the page gone where the browser finds no such document', async () => {
    const deps = makeDeps([makeLifecycle()], {
      runInDocument: vi.fn<SendAgainDeps['runInDocument']>(async () => {
        throw new Error('No document with id DOC-FIRST in tab with id 7');
      }),
    });
    await expect(acts(deps).send(7, 'r1', edited(), false)).resolves.toEqual({
      ok: false,
      reason: 'page-gone',
    });
  });

  it.each([
    [undefined],
    [null],
    ['sent'],
    [{ sent: false }],
    [{ sent: true, status: '200' }],
    [{ sent: true, status: 2000 }],
  ])('reads %j from the page as not sent, and says the address it went to', async (outcome) => {
    const deps = makeDeps([makeLifecycle()], {
      runInDocument: vi.fn<SendAgainDeps['runInDocument']>(async () => outcome),
    });
    await expect(acts(deps).send(7, 'r1', edited(), false)).resolves.toEqual({
      ok: false,
      reason: 'page-refused',
      url: SENT.url,
    });
  });
});
