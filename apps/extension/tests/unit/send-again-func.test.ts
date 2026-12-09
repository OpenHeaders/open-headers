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

/** Run the injection as the page does: from the function's source text, with its one argument. */
function runAsThePage(injection: FuncInjection): Promise<SendAgainOutcome> {
  const fromText = new Function(`return (${injection.func.toString()})`)() as (
    cfg: unknown,
  ) => Promise<SendAgainOutcome>;
  return fromText(injection.args[0]);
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
    await runAsThePage(buildSendAgainInjection({ ...CONFIG, method: 'POST', body: '{"user":"john.doe"}' }));
    expect(pageFetch.mock.calls[0]?.[1]).toEqual({
      method: 'POST',
      headers: [['X-App', '1']],
      credentials: 'same-origin',
      body: '{"user":"john.doe"}',
    });
    await runAsThePage(buildSendAgainInjection({ ...CONFIG, method: 'POST', body: '' }));
    expect(pageFetch.mock.calls[1]?.[1]).toHaveProperty('body', '');
    await runAsThePage(buildSendAgainInjection(CONFIG));
    expect(pageFetch.mock.calls[2]?.[1]).not.toHaveProperty('body');
  });

  it('reads the answer to its end before it hands back', async () => {
    const response = new Response('{"orders":[]}', { status: 200 });
    pageFetch.mockResolvedValue(response);
    await runAsThePage(buildSendAgainInjection(CONFIG));
    expect(response.bodyUsed).toBe(true);
  });

  it('hands back the status where the answer cannot be read to its end', async () => {
    const response = new Response('x', { status: 502 });
    vi.spyOn(response, 'arrayBuffer').mockRejectedValue(new TypeError('network error'));
    pageFetch.mockResolvedValue(response);
    await expect(runAsThePage(buildSendAgainInjection(CONFIG))).resolves.toEqual({ sent: true, status: 502 });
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
