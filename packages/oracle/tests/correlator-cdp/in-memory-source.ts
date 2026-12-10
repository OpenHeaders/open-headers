/**
 * In-memory implementation of `CdpEventSource` for tests. Real chrome
 * wiring is forbidden (see `CdpCorrelatorStub.fromChromeDebugger`).
 */

import type { CdpResponseBody } from '../../src/correlator-cdp/control-port';
import type {
  CdpBufferedResponseBody,
  CdpEventSource,
  CdpFetchEvent,
  CdpHeldRequestBody,
  CdpNetworkEvent,
} from '../../src/correlator-cdp/events';
import type { CdpPageEvent } from '../../src/correlator-cdp/page-events';

/** One recorded body-fetch call (either seam method), for assertions. */
export interface BodyFetchCall {
  readonly tabId: number;
  readonly sessionId: string;
  readonly rawRequestId: string;
}

export class InMemoryCdpSource implements CdpEventSource {
  private readonly listeners = new Set<(event: CdpNetworkEvent) => void>();
  private readonly pageListeners = new Set<(event: CdpPageEvent) => void>();
  private readonly fetchListeners = new Set<(event: CdpFetchEvent) => void>();
  /** Every `fetchResponseBody` call, in order — assert the resolved identity. */
  readonly bodyCalls: BodyFetchCall[] = [];
  /** Every `streamResponseBody` call, in order — assert the in-flight routing. */
  readonly streamCalls: BodyFetchCall[] = [];
  /**
   * Programmable body responder. Defaults to rejecting (an ask that itself
   * failed, which the correlator turns into an empty body); tests override
   * it to resolve a specific `{ body, base64Encoded }`, or `null` for a
   * body the browser refuses.
   */
  bodyResponder: (call: BodyFetchCall) => Promise<CdpResponseBody | null> = () => Promise.reject(new Error('no body'));
  /** As {@link bodyResponder}, for the in-flight streamed-body seam. */
  streamResponder: (call: BodyFetchCall) => Promise<CdpBufferedResponseBody | null> = () =>
    Promise.reject(new Error('no body'));

  /** Every `fetchRequestBody` call, in order. */
  readonly sentBodyCalls: BodyFetchCall[] = [];
  /** As {@link bodyResponder}, for the body a request was sent with. */
  sentBodyResponder: (call: BodyFetchCall) => Promise<CdpHeldRequestBody | null> = () =>
    Promise.reject(new Error('no body'));

  subscribe(listener: (event: CdpNetworkEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribePage(listener: (event: CdpPageEvent) => void): () => void {
    this.pageListeners.add(listener);
    return () => {
      this.pageListeners.delete(listener);
    };
  }

  subscribeFetch(listener: (event: CdpFetchEvent) => void): () => void {
    this.fetchListeners.add(listener);
    return () => {
      this.fetchListeners.delete(listener);
    };
  }

  fetchResponseBody(tabId: number, sessionId: string, rawRequestId: string): Promise<CdpResponseBody | null> {
    const call: BodyFetchCall = { tabId, sessionId, rawRequestId };
    this.bodyCalls.push(call);
    return this.bodyResponder(call);
  }

  streamResponseBody(tabId: number, sessionId: string, rawRequestId: string): Promise<CdpBufferedResponseBody | null> {
    const call: BodyFetchCall = { tabId, sessionId, rawRequestId };
    this.streamCalls.push(call);
    return this.streamResponder(call);
  }

  fetchRequestBody(tabId: number, sessionId: string, rawRequestId: string): Promise<CdpHeldRequestBody | null> {
    const call: BodyFetchCall = { tabId, sessionId, rawRequestId };
    this.sentBodyCalls.push(call);
    return this.sentBodyResponder(call);
  }

  emit(event: CdpNetworkEvent): void {
    for (const fn of this.listeners) fn(event);
  }

  emitPage(event: CdpPageEvent): void {
    for (const fn of this.pageListeners) fn(event);
  }

  emitFetch(event: CdpFetchEvent): void {
    for (const fn of this.fetchListeners) fn(event);
  }
}
