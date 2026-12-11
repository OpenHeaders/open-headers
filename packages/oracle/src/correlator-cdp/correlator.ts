/**
 * `CdpCorrelator` — production implementation of {@link RequestCorrelator}
 * backed by a {@link CdpEventSource}. Projects CDP `Network.*` events into
 * lifecycle updates and synthesizes per-hop `InspectorHarEntry`s so the
 * panel's rich columns populate without the heuristic webRequest + HAR
 * pipeline.
 *
 * Construction is dependency-injected: the caller passes a
 * {@link CdpEventSource}. This module names no chrome API — the
 * chrome-backed source (`chrome.debugger.onEvent`) lives in the extension
 * SW one layer out (Slice 2); tests pass an in-memory source. The class
 * stays host-neutral.
 *
 * Shape mirrors {@link HeuristicCorrelator} (sibling module): a per-tab
 * `attached` gate, a listener set, and stateful helpers it owns. Here the
 * single helper is {@link CdpHarBuilder}, which accumulates HAR across the
 * multi-event request lifecycle. Each event is mapped twice: the pure
 * {@link cdpEventToUpdates} emits `started`/`redirect`/`phase` (lifecycle
 * spine), then the builder emits any completed `har-attached` — pure
 * first, so `started` precedes its `har-attached`.
 */

import type {
  RequestCorrelator,
  RequestLifecycleListener,
  RequestLifecycleUpdate,
  Unsubscribe,
} from '@openheaders/core/request-lifecycle';
import type { InspectorHarBody } from '@openheaders/core/types';

import { cdpBodyToHarBody, emptyCdpHarBody, streamedCdpBodyToHarBody, unwatchedCdpHarBody } from './cdp-body-synth';
import { CdpFrameLoadTracker } from './cdp-frame-load-tracker';
import { type CdpBodyFetchContext, CdpHarBuilder } from './cdp-har-builder';
import { cdpEventToUpdates } from './cdp-to-update';
import { CdpWallClock } from './cdp-wall-clock';
import { type CdpEventSource, type CdpHeldRequestBody, type CdpNetworkEvent, cdpStoreRequestId } from './events';
import type { CdpPageEvent } from './page-events';

/** Placeholder descriptor for a body whose request ref is no longer known. */
const UNKNOWN_BODY_SOURCE = { method: '', url: '', startedDateTime: '' };

export class CdpCorrelator implements RequestCorrelator {
  private readonly listeners = new Set<RequestLifecycleListener>();
  private readonly attached = new Set<number>();
  private readonly wallClock = new CdpWallClock();
  /** Stable resolver handed to the pure mapper + the HAR builder (no
   *  per-event allocation). Declared before `harBuilder` so the field
   *  initializer below can hand it to the builder's constructor. */
  private readonly toWallMs = (tabId: number, sessionId: string, requestId: string, monotonicSec: number): number =>
    this.wallClock.toWallMs(tabId, sessionId, requestId, monotonicSec);
  private readonly harBuilder = new CdpHarBuilder(this.toWallMs);
  private readonly frameLoadTracker = new CdpFrameLoadTracker();
  /**
   * Per tab, the hops whose body was handed over as the bytes so far. A
   * later ask for the whole that finds nothing must not take those away.
   */
  private readonly soFarBodies = new Map<number, Set<string>>();
  private readonly source: CdpEventSource;
  private readonly sourceUnsubscribe: () => void;
  private readonly pageUnsubscribe: () => void;

  constructor(source: CdpEventSource) {
    this.source = source;
    this.sourceUnsubscribe = source.subscribe((event) => this.onEvent(event));
    this.pageUnsubscribe = source.subscribePage((event) => this.onPageEvent(event));
  }

  attachTab(tabId: number): void {
    this.attached.add(tabId);
  }

  detachTab(tabId: number): void {
    this.attached.delete(tabId);
    this.harBuilder.forgetTab(tabId);
    this.wallClock.forgetTab(tabId);
    this.frameLoadTracker.forgetTab(tabId);
    this.soFarBodies.delete(tabId);
  }

  /**
   * The debugger is leaving the tab, and with it the only source of how a
   * request in flight ends: each is stamped as let go of, then the tab is
   * forgotten.
   */
  releaseTab(tabId: number, atMs: number): void {
    if (!this.attached.has(tabId)) return;
    for (const requestId of this.harBuilder.inFlightRequestIds(tabId)) {
      this.emit({ kind: 'phase', tabId, requestId, patch: { unwatchedAtMs: atMs } });
    }
    this.detachTab(tabId);
  }

  subscribe(listener: RequestLifecycleListener): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Lazy, on-demand response-body fetch for one hop. The panel asks once
   * per `(requestId, hopIndex)` when the user opens that row's
   * Response/Preview tab; the body is never fetched eagerly (a per-request
   * round-trip would tax the attached session). We resolve the raw CDP
   * identity from the builder, command the fetch on its session, and emit
   * the result as an ordinary `body-attached` refinement into the same
   * `harBodyByHop` slot the heuristic path fills eagerly — the store is the
   * single downstream either way.
   *
   * The command is picked by terminal state, mirroring the browser's own
   * Response tab: a finished request's body lives behind `getResponseBody`;
   * an in-flight one — including a request canceled mid-stream, which never
   * gets a terminal event — only behind `streamResourceContent`, whose
   * buffered bytes-so-far become the body. Each state has exactly one
   * command that can serve it; a stream the browser refuses because the
   * request finished meanwhile is that state changing, and is read as the
   * finished request it now is.
   *
   * A tab not attached to this correlator (heuristic-owned, where the body
   * is already eager) is a no-op. A request this correlator is not
   * watching — it was made before the attach, or has since been let go —
   * is answered as `unwatched`, and so is a body the browser refuses: it
   * let go of it when the tab loaded another page, or evicted it. Only an
   * ask that itself failed resolves to an empty body. Either way the panel
   * leaves its indefinite "loading" state rather than spinning forever.
   *
   * A body read in flight is the bytes so far, and marked so; the panel asks
   * again once the request has ended. That second answer replaces the first
   * only if it has content: bytes already shown are not traded for nothing.
   */
  async requestBody(tabId: number, requestId: string, hopIndex: number): Promise<void> {
    if (!this.attached.has(tabId)) return;
    const context = this.harBuilder.bodyContext(tabId, requestId);
    const body =
      context === undefined
        ? unwatchedCdpHarBody(UNKNOWN_BODY_SOURCE)
        : await this.fetchBody(tabId, requestId, context);
    const hop = `${requestId}:${hopIndex}`;
    const shownSoFar = this.soFarBodies.get(tabId);
    if (body.content === '' && shownSoFar?.has(hop) === true) return;
    if (body.soFar === true) {
      if (shownSoFar === undefined) this.soFarBodies.set(tabId, new Set([hop]));
      else shownSoFar.add(hop);
    }
    this.emit({ kind: 'body-attached', tabId, requestId, hopIndex, body });
  }

  private async fetchBody(tabId: number, requestId: string, context: CdpBodyFetchContext): Promise<InspectorHarBody> {
    try {
      if (context.inFlight) {
        const streamed = await this.source.streamResponseBody(tabId, context.sessionId, context.rawRequestId);
        if (streamed !== null) {
          return streamedCdpBodyToHarBody(context, streamed.bufferedData, context.mimeType, context.charset);
        }
        // Refused as a stream. Still in flight here, it is a request the
        // browser no longer holds; finished meanwhile, it is read as finished.
        if (this.harBuilder.bodyContext(tabId, requestId)?.inFlight !== false) return unwatchedCdpHarBody(context);
      }
      const raw = await this.source.fetchResponseBody(tabId, context.sessionId, context.rawRequestId);
      return raw === null ? unwatchedCdpHarBody(context) : cdpBodyToHarBody(context, raw);
    } catch {
      return emptyCdpHarBody(context);
    }
  }

  /**
   * The body a request was sent with, asked of the browser on demand: the
   * record keeps a body only where its request event carried it. `null`
   * where there is none to hand over — the tab is not attached here, this
   * attachment did not watch the request (it was made under an earlier one,
   * whose bodies the browser let go of with it), the browser refuses, or the
   * ask itself failed.
   */
  async requestSentBody(tabId: number, requestId: string): Promise<CdpHeldRequestBody | null> {
    if (!this.attached.has(tabId)) return null;
    const context = this.harBuilder.bodyContext(tabId, requestId);
    if (context === undefined) return null;
    try {
      return await this.source.fetchRequestBody(tabId, context.sessionId, context.rawRequestId);
    } catch {
      return null;
    }
  }

  /** Stop processing events from the source. Tests use this to tear down. */
  dispose(): void {
    this.sourceUnsubscribe();
    this.pageUnsubscribe();
    this.listeners.clear();
    this.attached.clear();
    this.harBuilder.clear();
    this.wallClock.clear();
    this.frameLoadTracker.clear();
    this.soFarBodies.clear();
  }

  private onEvent(event: CdpNetworkEvent): void {
    if (!this.attached.has(event.tabId)) return;
    // Capture the wall↔monotonic offset before mapping, so the terminal
    // events the mapper converts (loadingFinished/loadingFailed) resolve
    // against an offset this request's `requestWillBeSent` already recorded.
    this.wallClock.observe(event);
    this.frameLoadTracker.observeNetwork(event);
    // Lifecycle spine first (started/redirect/phase), then the HAR the
    // builder completed from this event — so `started` always precedes
    // its `har-attached`.
    for (const update of cdpEventToUpdates(event, this.toWallMs)) this.emit(update);
    for (const update of this.harBuilder.observe(event)) this.emit(update);
  }

  /**
   * Page-stream fold: the frame-load tracker turns a main-frame stop that
   * caught its document request still in flight into the request's
   * `loadingStoppedAtMs` fact — the only record of a document canceled
   * mid-stream, which never gets a Network terminal (see
   * {@link CdpFrameLoadTracker}). Page timing itself is the page
   * correlator's concern, not this one's.
   */
  private onPageEvent(event: CdpPageEvent): void {
    if (!this.attached.has(event.tabId)) return;
    const interrupted = this.frameLoadTracker.observePage(event);
    if (interrupted === null || event.method !== 'Page.frameStoppedLoading') return;
    this.emit({
      kind: 'phase',
      tabId: event.tabId,
      requestId: cdpStoreRequestId(interrupted.sessionId, interrupted.requestId),
      patch: { loadingStoppedAtMs: event.atWallMs },
    });
  }

  private emit(update: RequestLifecycleUpdate): void {
    for (const listener of this.listeners) listener(update);
  }
}
