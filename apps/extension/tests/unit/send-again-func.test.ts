/**
 * Send again — the fixed function as the page runs it, and the run that
 * names one document of a tab.
 *
 * The function reaches the page as its own source text, so the cases run it
 * from that text: nothing of its module may be needed to make the request.
 */

import {
  buildSendAgainInjection,
  type FuncInjection,
  type SendAgainConfig,
  type SendAgainOutcome,
} from '@openheaders/rule-engine/content-scripts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { runInDocument } from '@openheaders/rule-engine/inject';

const CONFIG: SendAgainConfig = {
  url: 'https://api.openheaders.io/v2/orders',
  method: 'GET',
  headers: [['X-App', '1']],
  body: null,
  credentials: 'same-origin',
};

const pageFetch = vi.fn<typeof fetch>();
let realFetch: typeof window.fetch;

beforeEach(() => {
  realFetch = window.fetch;
  window.fetch = pageFetch;
});

afterEach(() => {
  window.fetch = realFetch;
  pageFetch.mockReset();
});

/** An argument as the browser hands it to the page: a `null` under a key is gone with its key, one in a list stays. */
function asHandedOver(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(asHandedOver);
  if (typeof value !== 'object' || value === null) return value;
  const kept = Object.entries(value).filter(([, each]) => each !== null);
  return Object.fromEntries(kept.map(([key, each]) => [key, asHandedOver(each)]));
}

/** Run the injection as the page does: from the function's source text, with its one argument. */
function runAsThePage(injection: FuncInjection): Promise<SendAgainOutcome> {
  const fromText = new Function(`return (${injection.func.toString()})`)() as (
    cfg: unknown,
  ) => Promise<SendAgainOutcome>;
  return fromText(asHandedOver(injection.args[0]));
}

describe('the send-again function', () => {
  it('makes the request through the page’s fetch and hands back the status alone', async () => {
    pageFetch.mockResolvedValue(new Response('{"orders":[]}', { status: 200 }));
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: true, status: 200 });
    expect(pageFetch).toHaveBeenCalledExactlyOnceWith('https://api.openheaders.io/v2/orders', {
      method: 'GET',
      headers: [['X-App', '1']],
      credentials: 'same-origin',
    });
  });

  it('sends a body only where there is one', async () => {
    pageFetch.mockResolvedValue(new Response(null, { status: 204 }));
    const text = (content: string): SendAgainConfig => ({ ...CONFIG, method: 'POST', body: { content, encoding: '' } });
    await runAsThePage(buildSendAgainInjection(text('{"user":"john.doe"}')));
    expect(pageFetch.mock.calls[0]?.[1]).toEqual({
      method: 'POST',
      headers: [['X-App', '1']],
      credentials: 'same-origin',
      body: '{"user":"john.doe"}',
    });
    await runAsThePage(buildSendAgainInjection(text('')));
    expect(pageFetch.mock.calls[1]?.[1]).toHaveProperty('body', '');
    // A request with none reaches the page with no `body` at all, not a null.
    expect(asHandedOver(CONFIG)).not.toHaveProperty('body');
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: true, status: 204 });
    expect(pageFetch.mock.calls[2]?.[1]).not.toHaveProperty('body');
  });

  it('asks under the cache mode it is handed, and under none where it is handed none', async () => {
    pageFetch.mockResolvedValue(new Response('', { status: 200 }));
    await runAsThePage(buildSendAgainInjection({ ...CONFIG, cache: 'no-cache' }));
    expect(pageFetch.mock.calls[0]?.[1]).toEqual({
      method: 'GET',
      headers: [['X-App', '1']],
      credentials: 'same-origin',
      cache: 'no-cache',
    });
    await runAsThePage(buildSendAgainInjection({ ...CONFIG, cache: 'no-store' }));
    expect(pageFetch.mock.calls[1]?.[1]).toHaveProperty('cache', 'no-store');
    // With none the page's fetch is given no `cache` at all: the browser's own default stands.
    await runAsThePage(buildSendAgainInjection(CONFIG));
    expect(pageFetch.mock.calls[2]?.[1]).not.toHaveProperty('cache');
  });

  describe('with a body of bytes', () => {
    // Twelve bytes, two of them no UTF-8.
    const BYTES: SendAgainConfig = {
      ...CONFIG,
      method: 'POST',
      body: { content: 'AP8QgEpvaG4gRG9l', encoding: 'base64' },
    };

    it('sends the bytes themselves, not their base64 and not a text of them', async () => {
      pageFetch.mockResolvedValue(new Response(null, { status: 204 }));
      await expect(runAsThePage(buildSendAgainInjection(BYTES))).resolves.toEqual({ sent: true, status: 204 });
      const sent = pageFetch.mock.calls[0]?.[1]?.body;
      expect(sent).toBeInstanceOf(Uint8Array);
      expect(Array.from(sent as Uint8Array)).toEqual([0x00, 0xff, 0x10, 0x80, ...new TextEncoder().encode('John Doe')]);
    });

    it('reads the bytes through the `atob` of its own world: a worker has one where it has no `window`', async () => {
      const workerFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
      const injection = buildSendAgainInjection(BYTES);
      const inWorker = new Function('self', 'window', `return (${injection.func.toString()})`)(
        { fetch: workerFetch, atob: (text: string) => atob(text) },
        undefined,
      ) as (cfg: unknown) => Promise<SendAgainOutcome>;
      await expect(inWorker(asHandedOver(injection.args[0]))).resolves.toEqual({ sent: true, status: 204 });
      const sent = workerFetch.mock.calls[0]?.[1]?.body;
      expect(Array.from(sent as Uint8Array)).toEqual([0x00, 0xff, 0x10, 0x80, ...new TextEncoder().encode('John Doe')]);
    });

    it('hands back not sent, and asks the page’s fetch for nothing, where the page’s atob throws', async () => {
      const realAtob = window.atob;
      window.atob = () => {
        throw new Error('the page’s own');
      };
      try {
        await expect(runAsThePage(buildSendAgainInjection(BYTES))).resolves.toEqual({ sent: false });
        expect(pageFetch).not.toHaveBeenCalled();
      } finally {
        window.atob = realAtob;
      }
    });
  });

  /** An answer of parts the case hands over one by one, and whether its end has been read. */
  function answerInParts(status: number) {
    let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>(
      {
        start(started) {
          controller = started;
        },
        pull() {
          pulls += 1;
        },
      },
      { highWaterMark: 0 },
    );
    const part = (text: string) => controller?.enqueue(new TextEncoder().encode(text));
    return { response: new Response(body, { status }), part, end: () => controller?.close(), pulls: () => pulls };
  }

  it('hands back when the answer begins, and goes on reading it to its end', async () => {
    const answer = answerInParts(200);
    pageFetch.mockResolvedValue(answer.response);
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: true, status: 200 });
    // Nothing of the answer has come yet: the function has handed back, and is waiting for a part.
    expect(answer.pulls()).toBe(1);
    answer.part('{"orders":');
    await vi.waitFor(() => expect(answer.pulls()).toBe(2));
    answer.part('[]}');
    await vi.waitFor(() => expect(answer.pulls()).toBe(3));
    answer.end();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(answer.pulls()).toBe(3);
    expect(answer.response.bodyUsed).toBe(true);
  });

  it('hands back the status where the answer breaks off before its end', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull() {
        throw new TypeError('network error');
      },
    });
    pageFetch.mockResolvedValue(new Response(body, { status: 502 }));
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: true, status: 502 });
  });

  it('hands back the status where the page’s own fetch has taken the answer already', async () => {
    const response = new Response('{"orders":[]}', { status: 200 });
    await response.text();
    pageFetch.mockResolvedValue(response);
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: true, status: 200 });
  });

  it('hands back the status where what the page put in place of fetch answers with nothing to read', async () => {
    pageFetch.mockResolvedValue({ status: 200 } as Response);
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: true, status: 200 });
  });

  it('hands back not sent where the page’s fetch fails', async () => {
    pageFetch.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: false });
  });

  it('hands back not sent where the page put something in place of fetch that throws, or answers with no promise', async () => {
    pageFetch.mockImplementation(() => {
      throw new Error('the page’s own');
    });
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: false });
    pageFetch.mockImplementation((() => 'no promise') as unknown as typeof fetch);
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: false });
  });

  it('names its world as `self`, which a worker has where it has no `window`', async () => {
    const workerFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response('', { status: 200 }));
    const injection = buildSendAgainInjection(CONFIG);
    const inWorker = new Function('self', 'window', `return (${injection.func.toString()})`)(
      { fetch: workerFetch, atob },
      undefined,
    ) as (cfg: unknown) => Promise<SendAgainOutcome>;
    await expect(inWorker(asHandedOver(injection.args[0]))).resolves.toEqual({ sent: true, status: 200 });
    expect(workerFetch).toHaveBeenCalledOnce();
    expect(pageFetch).not.toHaveBeenCalled();
  });

  it('leaves nothing behind in the page', async () => {
    pageFetch.mockResolvedValue(new Response('', { status: 200 }));
    const before = Object.getOwnPropertyNames(window).sort();
    await runAsThePage(buildSendAgainInjection(CONFIG));
    expect(Object.getOwnPropertyNames(window).sort()).toEqual(before);
    expect(window.fetch).toBe(pageFetch);
  });
});

describe('runInDocument', () => {
  const executeScript = vi.fn();
  const scriptingApi = chrome as unknown as { scripting?: { executeScript: typeof executeScript } };
  let realScripting: typeof scriptingApi.scripting;

  beforeEach(() => {
    realScripting = scriptingApi.scripting;
    scriptingApi.scripting = { executeScript };
  });

  afterEach(() => {
    scriptingApi.scripting = realScripting;
    executeScript.mockReset();
  });

  it('runs the function in the named document of the tab, in the page’s own world, and hands back its result', async () => {
    executeScript.mockResolvedValue([{ result: { sent: true, status: 200 } }]);
    const injection = buildSendAgainInjection(CONFIG);
    await expect(runInDocument(7, 'DOC-FIRST', injection)).resolves.toEqual({ sent: true, status: 200 });
    expect(executeScript).toHaveBeenCalledExactlyOnceWith({
      target: { tabId: 7, documentIds: ['DOC-FIRST'] },
      func: injection.func,
      args: [CONFIG],
      world: 'MAIN',
      injectImmediately: true,
    });
  });

  it('rejects where the browser finds no such document', async () => {
    executeScript.mockRejectedValue(new Error('No document with id DOC-FIRST in tab with id 7'));
    await expect(runInDocument(7, 'DOC-FIRST', buildSendAgainInjection(CONFIG))).rejects.toThrow('No document');
  });

  it('hands back nothing where the function ran in no frame', async () => {
    executeScript.mockResolvedValue([]);
    await expect(runInDocument(7, 'DOC-FIRST', buildSendAgainInjection(CONFIG))).resolves.toBeUndefined();
  });
});
