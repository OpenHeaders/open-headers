/**
 * The always-on relay: what a page's rules post reaches the background as a
 * message, whatever else the page posts does not, and a background that is gone
 * is no error of the page's.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/background/fire-bridge-content';

const send = vi.mocked(chrome.runtime.sendMessage) as unknown as ReturnType<typeof vi.fn>;

function post(data: unknown): void {
  window.dispatchEvent(new MessageEvent('message', { data, source: window }));
}

beforeEach(() => {
  send.mockReset();
  send.mockResolvedValue({ success: true });
});

afterEach(() => {
  send.mockReset();
});

describe('the relay', () => {
  it('hands on a fire and each capture, under the background’s own names', () => {
    const at = { ruleUid: 'r1', url: 'https://openheaders.io/x' };
    post({ __ohFire: true, ...at, kind: 'delay', t: 1 });
    post({ __ohResponseCapture: true, ...at, method: 'GET', startedAt: 2, served: {} });
    post({ __ohRequestCapture: true, ...at, method: 'POST', startedAt: 3, sent: {}, original: {} });
    post({ __ohMessageCapture: true, ...at, t: 4, direction: 'send', op: 'dropped', original: 'm' });

    expect(send.mock.calls.map(([message]) => message)).toEqual([
      { type: 'tabFire', ...at, t: 1 },
      { type: 'tabResponseOverride', ...at, method: 'GET', startedAt: 2, served: {} },
      { type: 'tabRequestOverride', ...at, method: 'POST', startedAt: 3, sent: {}, original: {} },
      { type: 'tabMessageCapture', ...at, t: 4, direction: 'send', op: 'dropped', original: 'm' },
    ]);
  });

  it('leaves the page’s own messages alone', () => {
    for (const data of [null, undefined, 'text', 7, { type: 'tabFire' }, { __ohFire: 'yes' }]) post(data);
    expect(send).not.toHaveBeenCalled();
  });

  it('is quiet when the background does not answer, or the extension is gone', async () => {
    send.mockRejectedValueOnce(new Error('Could not establish connection'));
    post({ __ohFire: true, ruleUid: 'r1', url: 'u', t: 1 });
    send.mockImplementationOnce(() => {
      throw new Error('Extension context invalidated.');
    });
    expect(() => post({ __ohFire: true, ruleUid: 'r1', url: 'u', t: 2 })).not.toThrow();
    await Promise.resolve();
  });
});
