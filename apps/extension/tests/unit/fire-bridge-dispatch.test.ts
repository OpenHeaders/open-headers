/**
 * How a page's rules report that they acted (E4). The background says with the
 * list whether the tab is in the debugger:
 *
 *   - it is not → the port it has with the relay, the always-on ISOLATED
 *     content script, where no one else in the page hears it;
 *   - it is (the background added `window[OH_BINDING]`) → that binding, so the
 *     fire reaches the debugger without ever touching the DOM (page-invisible).
 *
 * The binding is kept once taken, so a page overwriting the global cannot
 * redirect a real fire.
 */

import type { DelayRule } from '@openheaders/core/types';
import { OH_BINDING } from '@openheaders/rule-engine/page-rules';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openPage, setPageRules, type TestPage } from '../helpers/page-rules';

const rule: DelayRule = {
  schemaVersion: 5,
  uid: 'dly00001',
  path: 'rules/delay',
  name: 'Delay',
  type: 'delay',
  enabled: true,
  conditions: [{ uid: 'tcd00070', type: 'url-filter', values: ['/echo'] }],
  action: { delayMs: 0 },
};

const pageWindow = window as unknown as Record<string, unknown>;
let page: TestPage;

beforeEach(() => {
  page = openPage();
});

afterEach(() => {
  page.close();
  delete pageWindow[OH_BINDING];
});

describe('where a fire goes', () => {
  it('out of the debugger: its port, at once, with the address the network sees, and nothing is posted', async () => {
    const post = vi.spyOn(window, 'postMessage');
    setPageRules([rule]);
    const call = window.fetch('/echo?case=relative');
    expect(page.reports()).toEqual([
      {
        type: 'tabFire',
        ruleUid: 'dly00001',
        url: new URL('/echo?case=relative', document.baseURI).href,
        t: expect.any(Number),
      },
    ]);
    await call;
    expect(post).not.toHaveBeenCalled();
    post.mockRestore();
  });

  it('a page that puts its own in place of the browser’s dispatch later is not handed the reports', async () => {
    setPageRules([rule]);
    const seen = vi.spyOn(EventTarget.prototype, 'dispatchEvent');
    const made = vi.spyOn(window, 'MessageEvent');
    await window.fetch('/echo');
    expect([seen.mock.calls.length, made.mock.calls.length, page.fired()]).toEqual([0, 0, ['dly00001']]);
    seen.mockRestore();
    made.mockRestore();
  });

  it('in the debugger: its binding, and nothing the page can see', async () => {
    const binding = vi.fn<(payload: string) => void>();
    pageWindow[OH_BINDING] = binding;
    setPageRules([rule], { debugged: true });
    await window.fetch('/echo');

    expect(binding).toHaveBeenCalledTimes(1);
    expect(JSON.parse(binding.mock.calls[0]![0])).toMatchObject({ ruleUid: 'dly00001', kind: 'delay' });
    expect(page.reports()).toEqual([]);
  });

  it('a page that overwrites the binding later is not handed the fires, after an edit either', async () => {
    const real = vi.fn();
    const impostor = vi.fn();
    pageWindow[OH_BINDING] = real;
    setPageRules([rule], { debugged: true });
    pageWindow[OH_BINDING] = impostor;
    await window.fetch('/echo');
    setPageRules([rule], { debugged: true });
    await window.fetch('/echo');

    expect(real).toHaveBeenCalledTimes(2);
    expect(impostor).not.toHaveBeenCalled();
  });

  it('follows the tab into the debugger and out of it, with no reload (PE1)', async () => {
    const binding = vi.fn();
    setPageRules([rule]);
    pageWindow[OH_BINDING] = binding;
    await window.fetch('/echo');
    expect([page.fired().length, binding.mock.calls.length]).toEqual([1, 0]);

    setPageRules([rule], { debugged: true });
    await window.fetch('/echo');
    expect([page.fired().length, binding.mock.calls.length]).toEqual([1, 1]);

    // The debugger leaves; the global it put on the page stays, and reaches no one.
    setPageRules([rule]);
    await window.fetch('/echo');
    expect([page.fired().length, binding.mock.calls.length]).toEqual([2, 1]);
  });
});
