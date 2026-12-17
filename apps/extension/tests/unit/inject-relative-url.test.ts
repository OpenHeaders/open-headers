/**
 * Relative-URL resolution for the rules that act inside a page.
 *
 * `fetch('/api/x')` and `xhr.open('GET', '/api/x')` hand a RELATIVE url to
 * the patched fetch/XHR. The rule's regexes are compiled from absolute
 * patterns (what the network layer — and the rule author — see), so the
 * page's script must resolve the request url against the page base before
 * matching.
 *
 * Regression: a mock scoped to an absolute pattern never fired on a
 * same-origin relative fetch — standard-mode mocking silently did nothing
 * (the request hit the network and the popup showed `matched-fallback`),
 * while CDP mode worked because it sees the resolved absolute URL.
 */

import type { ResponseRule } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { openPage, setPageRules, type TestPage } from '../helpers/page-rules';

const host = new URL(document.baseURI).host;

let page: TestPage;

beforeEach(() => {
  page = openPage(async () => new Response('PASSTHROUGH', { status: 200 }));
});

afterEach(() => page.close());

function mockRuleFor(pattern: string): ResponseRule {
  return {
    schemaVersion: 5,
    uid: 'mck00099',
    path: 'rules/response',
    name: 'Mock echo',
    type: 'response',
    enabled: true,
    conditions: [{ uid: 'tcd00070', type: 'url-filter', values: [pattern] }],
    action: {
      responseSource: 'mock',
      statusCode: 418,
      responseHeaders: {},
      responseBody: '{"oh":"mocked"}',
      contentType: 'application/json',
      bodyType: 'static',
      resourceType: 'rest',
    },
  };
}

describe('page rules — relative URL resolution', () => {
  it('intercepts a same-origin RELATIVE fetch against an absolute pattern', async () => {
    setPageRules([mockRuleFor(`*://${host}/echo/mocked*`)]);

    const res = await window.fetch('/echo/mocked?test=mock-fetch&run=abc');
    expect(res.status).toBe(418);
    expect(await res.text()).toBe('{"oh":"mocked"}');
    // The synthetic response short-circuits — the real fetch never runs.
    expect(page.server).not.toHaveBeenCalled();
  });

  it('passes a relative fetch that resolves to a NON-matching path through to the network', async () => {
    setPageRules([mockRuleFor(`*://${host}/echo/mocked*`)]);

    const res = await window.fetch('/echo/other?test=x');
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('PASSTHROUGH');
    expect(page.server).toHaveBeenCalledTimes(1);
  });

  it('still intercepts an absolute fetch (idempotent under resolution)', async () => {
    setPageRules([mockRuleFor(`*://${host}/echo/mocked*`)]);

    const res = await window.fetch(`http://${host}/echo/mocked?test=abs`);
    expect(res.status).toBe(418);
    expect(await res.text()).toBe('{"oh":"mocked"}');
  });

  it('intercepts a relative XHR too', async () => {
    setPageRules([mockRuleFor(`*://${host}/echo/mocked*`)]);

    const xhr = new XMLHttpRequest();
    const done = new Promise<void>((resolve) => {
      xhr.onload = () => resolve();
    });
    xhr.open('GET', '/echo/mocked?test=xhr');
    xhr.send();
    await done;

    expect(xhr.status).toBe(418);
    expect(xhr.responseText).toBe('{"oh":"mocked"}');
  });
});
