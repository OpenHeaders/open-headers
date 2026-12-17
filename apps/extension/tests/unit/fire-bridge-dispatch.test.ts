/**
 * How a page's rules report that they acted (E4). The background says with the
 * list whether the tab is in the debugger:
 *
 *   - it is not → `window.postMessage`, which the always-on ISOLATED fire-bridge
 *     content script relays;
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
  it('out of the debugger: a posted message, with the address the network sees', async () => {
    setPageRules([rule]);
    await window.fetch('/echo?case=relative');

    const [[payload, target]] = vi.mocked(window.postMessage).mock.calls as unknown as [
      [Record<string, unknown>, string],
    ];
    expect(payload).toMatchObject({
      __ohFire: true,
      ruleUid: 'dly00001',
      url: new URL('/echo?case=relative', document.baseURI).href,
      kind: 'delay',
    });
    expect(typeof payload.t).toBe('number');
    expect(target).toBe('*');
  });

  it('in the debugger: its binding, and nothing the page can see', async () => {
    const binding = vi.fn<(payload: string) => void>();
    pageWindow[OH_BINDING] = binding;
    setPageRules([rule], { debugged: true });
    await window.fetch('/echo');

    expect(binding).toHaveBeenCalledTimes(1);
    expect(JSON.parse(binding.mock.calls[0]![0])).toMatchObject({ ruleUid: 'dly00001', kind: 'delay' });
    expect(window.postMessage).not.toHaveBeenCalled();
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
