/**
 * `ChromeWebRequestEventSource` and the `extraHeaders` opt-in: what each
 * host policy registers, and that a request delivered to both listeners
 * of an event reaches the pipeline once.
 */

import type { WebRequestEvent } from '@openheaders/oracle/correlator-heuristic';
import { beforeEach, describe, expect, it, type vi } from 'vitest';
import {
  ChromeWebRequestEventSource,
  type HeaderOptInPolicy,
} from '@/background/correlator-host/chrome-webrequest-source';
import type { HeaderOptInLedger } from '@/background/correlator-host/header-opt-in-ledger';
import { chrome as chromeMock } from '../../../__mocks__/chrome';

type Registration = [listener: (details: object) => void, filter: object, extraInfoSpec?: string[]];

function registrations(event: { addListener: unknown }): Registration[] {
  return (event.addListener as ReturnType<typeof vi.fn>).mock.calls as Registration[];
}

function specs(event: { addListener: unknown }): Array<string[] | undefined> {
  return registrations(event).map(([, , extraInfoSpec]) => extraInfoSpec);
}

function emptyLedger(): HeaderOptInLedger {
  return { read: async () => undefined, record: () => {}, clear: () => {} };
}

function ledgerWithPairLeftAt(position: number): HeaderOptInLedger {
  return { read: async () => position, record: () => {}, clear: () => {} };
}

function sendHeadersDetails(requestId: string, requestHeaders: Array<{ name: string; value: string }>): object {
  return {
    tabId: 7,
    requestId,
    url: 'https://api.openheaders.io/v1/users',
    method: 'GET',
    type: 'xmlhttprequest',
    timeStamp: 1_700_000_000_000,
    frameId: 0,
    requestHeaders,
  };
}

function startSource(headerOptIn: HeaderOptInPolicy) {
  const source = new ChromeWebRequestEventSource({ headerOptIn, headerOptInLedger: emptyLedger() });
  const events: WebRequestEvent[] = [];
  source.subscribe((event) => events.push(event));
  return { source, events };
}

describe('ChromeWebRequestEventSource header opt-in', () => {
  beforeEach(() => {
    for (const event of Object.values(chromeMock.webRequest)) {
      (event.addListener as ReturnType<typeof vi.fn>).mockClear();
      (event.removeListener as ReturnType<typeof vi.fn>).mockClear();
    }
  });

  it('takes the opt-in on both header events for good where the host takes it always', () => {
    startSource('always');
    expect(specs(chromeMock.webRequest.onSendHeaders)).toEqual([['requestHeaders', 'extraHeaders']]);
    expect(specs(chromeMock.webRequest.onHeadersReceived)).toEqual([['responseHeaders', 'extraHeaders']]);
    expect(specs(chromeMock.webRequest.onBeforeRedirect)).toEqual([['responseHeaders']]);
  });

  it('never names the opt-in where the host does not know it', () => {
    const { source } = startSource('unsupported');
    source.headerOptIn.hold('a Network list');
    expect(specs(chromeMock.webRequest.onSendHeaders)).toEqual([['requestHeaders']]);
    expect(specs(chromeMock.webRequest.onHeadersReceived)).toEqual([['responseHeaders']]);
  });

  it('registers no opt-in at its start where the host takes it on demand', async () => {
    const { source } = startSource('on-demand');
    await source.whenHeaderOptInReady();
    expect(specs(chromeMock.webRequest.onSendHeaders)).toEqual([['requestHeaders']]);
    expect(specs(chromeMock.webRequest.onHeadersReceived)).toEqual([['responseHeaders']]);
  });

  it('registers the opt-in pair beside the plain listeners while a hold stands, and removes it after', async () => {
    const { source } = startSource('on-demand');
    await source.whenHeaderOptInReady();
    const release = source.headerOptIn.hold('a Network list');
    expect(specs(chromeMock.webRequest.onSendHeaders)).toEqual([
      ['requestHeaders'],
      ['requestHeaders', 'extraHeaders'],
    ]);
    expect(specs(chromeMock.webRequest.onHeadersReceived)).toEqual([
      ['responseHeaders'],
      ['responseHeaders', 'extraHeaders'],
    ]);

    release();
    const [plainSend, optInSend] = registrations(chromeMock.webRequest.onSendHeaders);
    const [plainReceived, optInReceived] = registrations(chromeMock.webRequest.onHeadersReceived);
    plainSend[0](sendHeadersDetails('1', []));
    plainReceived[0]({ ...sendHeadersDetails('1', []), statusCode: 200 });
    expect(chromeMock.webRequest.onSendHeaders.removeListener).toHaveBeenCalledWith(optInSend[0]);
    expect(chromeMock.webRequest.onHeadersReceived.removeListener).toHaveBeenCalledWith(optInReceived[0]);
    expect(chromeMock.webRequest.onSendHeaders.removeListener).not.toHaveBeenCalledWith(plainSend[0]);
  });

  it('takes over the pair a stopped worker left, and gives it back when the worker’s start is over', async () => {
    const source = new ChromeWebRequestEventSource({
      headerOptIn: 'on-demand',
      headerOptInLedger: ledgerWithPairLeftAt(7),
    });
    source.subscribe(() => {});
    await source.whenHeaderOptInReady();
    expect(specs(chromeMock.webRequest.onSendHeaders)).toEqual([
      ['requestHeaders'],
      ['requestHeaders', 'extraHeaders'],
    ]);
    expect(specs(chromeMock.webRequest.onHeadersReceived)).toEqual([
      ['responseHeaders'],
      ['responseHeaders', 'extraHeaders'],
    ]);
    expect(chromeMock.webRequest.onSendHeaders.removeListener).not.toHaveBeenCalled();

    source.workerStartIsOver();
    const [, optInSend] = registrations(chromeMock.webRequest.onSendHeaders);
    const [, optInReceived] = registrations(chromeMock.webRequest.onHeadersReceived);
    expect(chromeMock.webRequest.onSendHeaders.removeListener).toHaveBeenCalledWith(optInSend[0]);
    expect(chromeMock.webRequest.onHeadersReceived.removeListener).toHaveBeenCalledWith(optInReceived[0]);
  });

  it('keeps the pair it took over for a reader that holds it when the start is over', async () => {
    const source = new ChromeWebRequestEventSource({
      headerOptIn: 'on-demand',
      headerOptInLedger: ledgerWithPairLeftAt(7),
    });
    source.subscribe(() => {});
    await source.whenHeaderOptInReady();
    source.headerOptIn.hold('a Network list');
    source.workerStartIsOver();
    expect(chromeMock.webRequest.onSendHeaders.removeListener).not.toHaveBeenCalled();
    expect(specs(chromeMock.webRequest.onSendHeaders)).toHaveLength(2);
  });

  it('passes a request delivered to both listeners once, with the headers the opt-in one was given', async () => {
    const { source, events } = startSource('on-demand');
    await source.whenHeaderOptInReady();
    source.headerOptIn.hold('a Network list');
    const [plain, optIn] = registrations(chromeMock.webRequest.onSendHeaders);
    const withheld = [{ name: 'Accept', value: '*/*' }];
    const whole = [...withheld, { name: 'Cookie', value: 'session=abc' }];

    plain[0](sendHeadersDetails('1', withheld));
    optIn[0](sendHeadersDetails('1', whole));
    plain[0](sendHeadersDetails('2', withheld));
    optIn[0](sendHeadersDetails('2', whole));

    expect(events.map((event) => [event.requestId, 'requestHeaders' in event && event.requestHeaders?.length])).toEqual(
      [
        ['1', 1],
        ['2', 2],
      ],
    );
  });
});
