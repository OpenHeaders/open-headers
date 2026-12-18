/**
 * `ChromeWebRequestEventSource` and the `extraHeaders` opt-in: what each
 * host policy registers, when a hold is in force, and that a request
 * delivered to both listeners of an event reaches the pipeline once.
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

function requestDetails(requestId: string, timeStamp = 1_700_000_000_000): object {
  return {
    tabId: 7,
    requestId,
    url: 'https://api.openheaders.io/v1/users',
    method: 'GET',
    type: 'xmlhttprequest',
    timeStamp,
    frameId: 0,
  };
}

function sendHeadersDetails(requestId: string, requestHeaders: Array<{ name: string; value: string }>): object {
  return { ...requestDetails(requestId, 1_700_000_000_001), requestHeaders };
}

function callOrder(mock: unknown): number[] {
  return (mock as ReturnType<typeof vi.fn>).mock.invocationCallOrder;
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
    (chromeMock.runtime.getPlatformInfo as ReturnType<typeof vi.fn>).mockClear();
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

  it('says a hold is in force once the browser has answered a call made after the pair was registered', async () => {
    const { source } = startSource('on-demand');
    source.headerOptIn.hold('one of our own sends');
    await source.whenHeaderOptInReady();
    const [asked] = callOrder(chromeMock.runtime.getPlatformInfo);
    expect(asked).toBeGreaterThan(callOrder(chromeMock.webRequest.onSendHeaders.addListener).at(-1) ?? 0);
    expect(asked).toBeGreaterThan(callOrder(chromeMock.webRequest.onHeadersReceived.addListener).at(-1) ?? 0);
    expect(specs(chromeMock.webRequest.onSendHeaders)).toHaveLength(2);
  });

  it('asks the browser nothing where no pair is registered', async () => {
    const { source } = startSource('on-demand');
    await source.whenHeaderOptInReady();
    await startSource('always').source.whenHeaderOptInReady();
    expect(chromeMock.runtime.getPlatformInfo).not.toHaveBeenCalled();
  });

  it('passes a request delivered to both listeners once: with the headers the opt-in one was given when it started under a hold in force', async () => {
    const { source, events } = startSource('on-demand');
    source.headerOptIn.hold('a Network list');
    const [started] = registrations(chromeMock.webRequest.onBeforeRequest);
    started![0](requestDetails('in flight'));
    await source.whenHeaderOptInReady();
    const [plain, optIn] = registrations(chromeMock.webRequest.onSendHeaders);
    const withheld = [{ name: 'Accept', value: '*/*' }];
    const whole = [...withheld, { name: 'Cookie', value: 'session=abc' }];

    started![0](requestDetails('the first after'));
    plain![0](sendHeadersDetails('in flight', withheld));
    optIn![0](sendHeadersDetails('in flight', whole));
    plain![0](sendHeadersDetails('the first after', withheld));
    optIn![0](sendHeadersDetails('the first after', whole));

    const sent = events.filter((event) => event.method_kind === 'onSendHeaders');
    expect(sent.map((event) => [event.requestId, event.requestHeaders?.length])).toEqual([
      ['in flight', 1],
      ['the first after', 2],
    ]);
  });

  it('gives a request back to the plain listener when the pair is removed while it is in flight', async () => {
    const { source, events } = startSource('on-demand');
    const release = source.headerOptIn.hold('one of our own sends');
    await source.whenHeaderOptInReady();
    const [started] = registrations(chromeMock.webRequest.onBeforeRequest);
    const [plainSend, optInSend] = registrations(chromeMock.webRequest.onSendHeaders);
    const [plainReceived, optInReceived] = registrations(chromeMock.webRequest.onHeadersReceived);

    started![0](requestDetails('a stream'));
    plainSend![0](sendHeadersDetails('a stream', []));
    optInSend![0](sendHeadersDetails('a stream', []));
    release();
    expect(chromeMock.webRequest.onHeadersReceived.removeListener).toHaveBeenCalledWith(optInReceived![0]);
    plainReceived![0]({ ...requestDetails('a stream', 1_700_000_000_002), statusCode: 200 });

    expect(events.map((event) => event.method_kind)).toEqual(['onBeforeRequest', 'onSendHeaders', 'onHeadersReceived']);
  });
});
