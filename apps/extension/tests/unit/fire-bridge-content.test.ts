/**
 * The relay beside the page's script: it takes one port, the page's script's, and hands on by
 * the background's own names what is told on it. Nothing else a page says
 * reaches the background, and a background that is gone is no error of the
 * page's.
 */

import { PAGE_REPORT, type PageReport, PORT_OFFERED } from '@openheaders/rule-engine/page-rules/relay';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { relayPageRules } from '@/background/page-rules-relay';
import { putSharedPorts } from '../helpers/shared-port';

const send = vi.mocked(chrome.runtime.sendMessage) as unknown as ReturnType<typeof vi.fn>;
const said = (): unknown[] => send.mock.calls.map(([message]) => message);

/** A port offered as the page's script does; whether it was taken. */
function offer(): { port: MessagePort; isTaken: boolean } {
  const { port2: port } = new MessageChannel();
  const event = new MessageEvent(PORT_OFFERED, { cancelable: true, data: false, ports: [port] });
  return { port, isTaken: !window.dispatchEvent(event) };
}
const tell = (port: MessagePort, data: unknown): boolean => port.dispatchEvent(new MessageEvent(PAGE_REPORT, { data }));

const takeSharedPortsAway = putSharedPorts();
relayPageRules({ isAtStart: true });
const { port, isTaken } = offer();

beforeEach(() => {
  send.mockReset();
  send.mockResolvedValue({ success: true });
});
afterAll(() => {
  send.mockReset();
  takeSharedPortsAway();
});

const at = { ruleUid: 'r1', url: 'https://openheaders.io/x' };

describe('the relay', () => {
  it('hands on a fire and each capture, at once', () => {
    expect(isTaken).toBe(true);
    const reports: PageReport[] = [
      { type: 'tabFire', ...at, t: 1 },
      { type: 'tabResponseOverride', ...at, method: 'GET', startedAt: 2, served: {} },
      { type: 'tabRequestOverride', ...at, method: 'POST', startedAt: 3, sent: {}, original: {} },
      { type: 'tabMessageCapture', ...at, t: 4, direction: 'send', op: 'dropped', original: 'm' },
    ];
    for (const report of reports) tell(port, report);
    expect(said()).toEqual(reports);
  });

  it('hands on nothing but those: the background takes more from the extension’s own scripts', () => {
    for (const type of ['deleteLocalCollection', 'constructor', undefined]) tell(port, { ...at, type });
    expect(send).not.toHaveBeenCalled();
  });

  it('does not hear what the page posts to itself', () => {
    for (const data of [{ type: 'tabFire', ...at, t: 1 }, { __ohFire: true, ...at, t: 1 }, 'text', null]) {
      window.dispatchEvent(new MessageEvent('message', { data, source: window }));
    }
    expect(send).not.toHaveBeenCalled();
  });

  it('takes one port: what the page offers later is the page’s own', () => {
    const later = offer();
    expect(later.isTaken).toBe(false);
    tell(later.port, { type: 'tabFire', ...at, t: 1 });
    expect(send).not.toHaveBeenCalled();
  });

  it('stands once in a page: put there again, it takes no port of the page’s', () => {
    relayPageRules({ isAtStart: true });
    expect(offer().isTaken).toBe(false);
  });

  it('is quiet when the background does not answer, or the extension is gone', async () => {
    send.mockRejectedValueOnce(new Error('Could not establish connection'));
    tell(port, { type: 'tabFire', ...at, t: 1 });
    send.mockImplementationOnce(() => {
      throw new Error('Extension context invalidated.');
    });
    expect(() => tell(port, { type: 'tabFire', ...at, t: 2 })).not.toThrow();
    await Promise.resolve();
  });
});
