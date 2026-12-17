/**
 * Block rules beat the rules that act inside a page.
 *
 * DNR resolves conflicts by priority with terminal actions winning; a page's
 * rules act BEFORE DNR, so their list carries the effective block rules' gates
 * and they stand down on requests a block owns (no action, no fire). Pins:
 *
 *   - compilePageBlocks folds only block rules a page can judge
 *     (URL, method; resource-types only when it takes xhr);
 *   - a delay does not hold a blocked request;
 *   - a mock response does not serve a body for a blocked
 *     request (a mock never touches the network — without arbitration
 *     it silently defeats the block);
 *   - a request-body rule does not rewrite a blocked request;
 *   - non-blocked requests behave exactly as before.
 */

import type { BlockRule, DelayRule, RequestBodyRule, ResponseRule, Rule, RuleCondition } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { compilePageBlocks, type PageBlock } from '@openheaders/rule-engine/page-rules';
import { openPage, setPageRules, type TestPage } from '../helpers/page-rules';

const BLOCKED_URL = 'https://api.openheaders.io/blocked/data';
const OPEN_URL = 'https://api.openheaders.io/open/data';

function blockRule(overrides: Partial<BlockRule> = {}): BlockRule {
  return {
    schemaVersion: 5,
    uid: 'blk00001',
    path: 'rules/block',
    name: 'Block /blocked',
    type: 'block',
    enabled: true,
    published: true,
    conditions: [{ uid: 'bcd00001', type: 'url-filter', values: ['*://api.openheaders.io/blocked/*'] }],
    action: {},
    ...overrides,
  };
}

function delayRule(): DelayRule {
  return {
    schemaVersion: 5,
    uid: 'dly00001',
    path: 'rules/delay',
    name: 'Delay api',
    type: 'delay',
    enabled: true,
    published: true,
    conditions: [{ uid: 'dcd00001', type: 'url-filter', values: ['*://api.openheaders.io/*'] }],
    action: { delayMs: 1000 },
  };
}

function mockResponseRule(): ResponseRule {
  return {
    schemaVersion: 5,
    uid: 'rsp00001',
    path: 'rules/response',
    name: 'Mock api',
    type: 'response',
    enabled: true,
    published: true,
    conditions: [{ uid: 'rcd00001', type: 'url-filter', values: ['*://api.openheaders.io/*'] }],
    action: {
      responseSource: 'mock',
      bodyType: 'static',
      responseBody: '{"mocked":true}',
      statusCode: 200,
      contentType: 'application/json',
      responseHeaders: {},
    },
  };
}

function requestBodyRule(): RequestBodyRule {
  return {
    schemaVersion: 5,
    uid: 'bdy00001',
    path: 'rules/request-body',
    name: 'Rewrite api bodies',
    type: 'request-body',
    enabled: true,
    published: true,
    conditions: [{ uid: 'ycd00001', type: 'url-filter', values: ['*://api.openheaders.io/*'] }],
    action: { bodyType: 'static', requestBody: '{"rewritten":true}', resourceType: 'rest' },
  };
}

/** Whether any gate's URL part takes `url`. */
function takes(blocks: PageBlock[], url: string): boolean {
  return blocks.some(({ gate }) => gate.regexSources.some((source) => new RegExp(source, 'i').test(url)));
}

describe('compilePageBlocks — eligibility', () => {
  it('folds URL-conditioned block rules and ignores non-block types', () => {
    const gates = compilePageBlocks([blockRule(), delayRule() as Rule]);
    expect(gates).toHaveLength(1);
    expect(takes(gates, BLOCKED_URL)).toBe(true);
    expect(takes(gates, OPEN_URL)).toBe(false);
  });

  it('folds a resource-types condition only when it takes xhr', () => {
    const withXhr = blockRule({
      conditions: [
        { uid: 'bcd00001', type: 'url-filter', values: ['*://api.openheaders.io/blocked/*'] },
        { uid: 'bcd00002', type: 'resource-types', values: ['xhr', 'script'] },
      ],
    });
    const withoutXhr = blockRule({
      conditions: [
        { uid: 'bcd00001', type: 'url-filter', values: ['*://api.openheaders.io/blocked/*'] },
        { uid: 'bcd00002', type: 'resource-types', values: ['image'] },
      ],
    });
    expect(compilePageBlocks([withXhr])).toHaveLength(1);
    expect(compilePageBlocks([withoutXhr])).toHaveLength(0);
  });

  it('carries what a block asks of the page, and skips one that asks something of the reply', () => {
    const gatedBy = (condition: RuleCondition) =>
      compilePageBlocks([
        blockRule({
          conditions: [
            { uid: 'bcd00001', type: 'url-filter', values: ['*://api.openheaders.io/blocked/*'] },
            condition,
          ],
        }),
      ]);
    expect(gatedBy({ uid: 'c', type: 'initiator-domains', values: ['app.openheaders.io'] })).toMatchObject([
      { initiators: ['app.openheaders.io'] },
    ]);
    expect(gatedBy({ uid: 'c', type: 'domain-type', values: ['thirdParty'] })).toMatchObject([
      { gate: { party: 'thirdParty' } },
    ]);
    expect(gatedBy({ uid: 'c', type: 'response-header', headerName: 'X-Flag', values: [] })).toEqual([]);
  });

  it('carries the block rule’s methods', () => {
    const [block] = compilePageBlocks([
      blockRule({
        conditions: [
          { uid: 'bcd00001', type: 'url-filter', values: ['*://api.openheaders.io/blocked/*'] },
          { uid: 'bcd00002', type: 'request-methods', values: ['post'] },
        ],
      }),
    ]);
    expect(block?.gate.methods).toEqual(['POST']);
  });

  it('folds excluded domains — the page’s rule still acts on a request the block leaves alone', () => {
    const gates = compilePageBlocks([
      blockRule({
        conditions: [
          { uid: 'bcd00001', type: 'url-filter', values: ['/blocked/'] },
          { uid: 'bcd00002', type: 'exclude-request-domains', values: ['cdn.openheaders.io'] },
        ],
      }),
    ]);
    expect(takes(gates, BLOCKED_URL)).toBe(true);
    expect(takes(gates, 'https://cdn.openheaders.io/blocked/data')).toBe(false);
  });

  it('skips an exclude-resource-types condition that excludes xhr', () => {
    const excludesXhr = blockRule({
      conditions: [
        { uid: 'bcd00001', type: 'url-filter', values: ['*://api.openheaders.io/blocked/*'] },
        { uid: 'bcd00002', type: 'exclude-resource-types', values: ['xhr'] },
      ],
    });
    expect(compilePageBlocks([excludesXhr])).toHaveLength(0);
  });
});

describe('page rules stand down on a block’s request', () => {
  let page: TestPage;

  beforeEach(() => {
    page = openPage(async () => new Response('PASSTHROUGH', { status: 200 }));
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    page.close();
  });

  const blocked = () => ({ blocks: compilePageBlocks([blockRule()]) });

  it('delay: a blocked request passes through with no timer', async () => {
    setPageRules([delayRule()], blocked());
    const p = window.fetch(BLOCKED_URL);
    expect(page.server).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    await expect(p).resolves.toBeInstanceOf(Response);
  });

  it('delay: a non-blocked request still waits the configured delay', async () => {
    setPageRules([delayRule()], blocked());
    void window.fetch(OPEN_URL);
    expect(page.server).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(page.server).toHaveBeenCalledTimes(1);
  });

  it('mock response: a blocked request reaches the network instead of the mock', async () => {
    setPageRules([mockResponseRule()], blocked());
    const res = await window.fetch(BLOCKED_URL);
    expect(page.server).toHaveBeenCalledTimes(1);
    await expect(res.text()).resolves.toBe('PASSTHROUGH');
  });

  it('mock response: a non-blocked request is still mocked without touching the network', async () => {
    setPageRules([mockResponseRule()], blocked());
    const res = await window.fetch(OPEN_URL);
    expect(page.server).not.toHaveBeenCalled();
    await expect(res.text()).resolves.toBe('{"mocked":true}');
  });

  it('request-body: a blocked request keeps its original body', async () => {
    setPageRules([requestBodyRule()], blocked());
    await window.fetch(BLOCKED_URL, { method: 'POST', body: '{"original":true}' });
    expect(page.server).toHaveBeenCalledTimes(1);
    const init = page.server.mock.calls[0]![1];
    expect(init?.body).toBe('{"original":true}');
  });

  it('request-body: a non-blocked request is still rewritten', async () => {
    setPageRules([requestBodyRule()], blocked());
    await window.fetch(OPEN_URL, { method: 'POST', body: '{"original":true}' });
    const init = page.server.mock.calls[0]![1];
    expect(init?.body).toBe('{"rewritten":true}');
  });

  it('a block that is for other pages, or for the other party, is not this page’s', async () => {
    const [block] = compilePageBlocks([blockRule()]);
    const { gate } = block!;
    const { hostname } = new URL(document.baseURI);
    for (const [other, isBlocked] of [
      [{ gate, initiators: ['elsewhere.openheaders.io'] }, false],
      [{ gate, excludedInitiators: [hostname] }, false],
      [{ gate: { ...gate, party: 'firstParty' } }, false],
      [{ gate: { ...gate, party: 'thirdParty' }, initiators: [hostname] }, true],
    ] as [PageBlock, boolean][]) {
      setPageRules([mockResponseRule()], { blocks: [other] });
      const reply = await window.fetch(BLOCKED_URL);
      expect(await reply.text()).toBe(isBlocked ? 'PASSTHROUGH' : '{"mocked":true}');
    }
  });

  it('with no block rule the rule acts', async () => {
    setPageRules([mockResponseRule()]);
    const res = await window.fetch(BLOCKED_URL);
    expect(page.server).not.toHaveBeenCalled();
    await expect(res.text()).resolves.toBe('{"mocked":true}');
  });
});
