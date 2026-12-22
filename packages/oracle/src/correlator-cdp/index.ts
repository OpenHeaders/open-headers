/**
 * `@openheaders/oracle/correlator-cdp` — production implementation of
 * {@link RequestCorrelator} backed by a {@link CdpEventSource}.
 *
 * No chrome dependency lives here: implement {@link CdpEventSource} from
 * `chrome.debugger.onEvent` and pass it to {@link CdpCorrelator}. The
 * correlator owns a {@link CdpHarBuilder} that synthesizes per-hop
 * `InspectorHarEntry`s across the multi-event CDP request lifecycle.
 *
 * See the request-lifecycle design §6.2 and
 * the CDP-inspection plan.
 */

export { cdpBlockedReasonLabel } from './blocked-reason';
export type { CdpBodySourceRequest, CdpRawResponseBody } from './cdp-body-synth';
export {
  cdpBodyToHarBody,
  emptyCdpHarBody,
  isTextMimeType,
  MAX_CDP_RESPONSE_BODY_CHARS,
  streamedCdpBodyToHarBody,
} from './cdp-body-synth';
export type { InterruptedDocument } from './cdp-frame-load-tracker';
export { CdpFrameLoadTracker, MAX_FRAME_LOAD_DOC_CANDIDATES_PER_TAB } from './cdp-frame-load-tracker';
export type { CdpBodyFetchContext, CdpBodyRef } from './cdp-har-builder';
export {
  CDP_HAR_RETENTION_MS,
  CdpHarBuilder,
  MAX_CDP_BODY_REFS_PER_TAB,
  MAX_CDP_HAR_REQUESTS_PER_TAB,
} from './cdp-har-builder';
export type { HarTimings } from './cdp-har-synth';
export {
  cdpRequestToHar,
  cdpResponseToHar,
  cdpTimingToHar,
  headerRecordToHar,
  parseRequestCookies,
  parseResponseCookies,
  queryStringFromUrl,
  totalTimeMs,
  wallTimeToIso,
} from './cdp-har-synth';
export { CdpPageCorrelator, MAX_CDP_PAGE_DOC_REQUESTS_PER_TAB } from './cdp-page-correlator';
export type { CdpPageSignal } from './cdp-page-synth';
export { pageMilestoneMs, pageStartedAtMs } from './cdp-page-synth';
export { cdpEventToUpdates } from './cdp-to-update';
export type { CdpWallClockResolver } from './cdp-wall-clock';
export {
  CDP_WALL_RETENTION_MS,
  CdpWallClock,
  MAX_CDP_WALL_OFFSETS_PER_TAB,
  monotonicSecToWallMs,
} from './cdp-wall-clock';
export type {
  CdpAuthChallengeResponse,
  CdpBootstrapScript,
  CdpContinueRequest,
  CdpContinueResponse,
  CdpContinueWithAuth,
  CdpControlCommand,
  CdpEmulatedMedia,
  CdpFetchPattern,
  CdpFulfillResponse,
  CdpGetRequestPostData,
  CdpGetResponseBody,
  CdpHeaderEntry,
  CdpNetworkConditions,
  CdpRequestControlPort,
  CdpRequestPostData,
  CdpResponseBody,
  CdpSessionTarget,
  CdpSystemOverrides,
  CdpTabControlPort,
  CdpTabControlState,
} from './control-port';
export { EMPTY_TAB_CONTROL_STATE, reconcileTabControl, workerControlState } from './control-port';
export { CdpCorrelator } from './correlator';
export type { CdpEvalArg, CdpEvalOutcome, CdpEvalPort } from './eval-port';
export type {
  CdpAuthChallenge,
  CdpAuthRequired,
  CdpBufferedResponseBody,
  CdpCallFrame,
  CdpEventSource,
  CdpEventSourceMessageReceived,
  CdpFetchEvent,
  CdpHeldRequestBody,
  CdpInitiator,
  CdpLoadingFailed,
  CdpLoadingFinished,
  CdpNetworkEvent,
  CdpRequestParams,
  CdpRequestPaused,
  CdpRequestWillBeSent,
  CdpRequestWillBeSentExtraInfo,
  CdpResourceTiming,
  CdpResponseParams,
  CdpResponseReceived,
  CdpResponseReceivedExtraInfo,
  CdpServiceWorkerResponseSource,
  CdpStackTrace,
  CdpWebSocketClosed,
  CdpWebSocketCreated,
  CdpWebSocketFrame,
  CdpWebSocketFrameError,
  CdpWebSocketFrameReceived,
  CdpWebSocketFrameSent,
  CdpWebSocketHandshakeResponse,
  CdpWebSocketHandshakeResponseReceived,
  CdpWebSocketWillSendHandshakeRequest,
} from './events';
export { cdpStoreRequestId, cdpStoreSessionId } from './events';
export type {
  InMemoryRequestControlPort,
  InMemoryTabControlPort,
  RecordedReaction,
  RecordedTabControl,
} from './in-memory-control-port';
export { createInMemoryRequestControlPort, createInMemoryTabControlPort } from './in-memory-control-port';
export type { InMemoryEvalPort, RecordedEvalCall } from './in-memory-eval-port';
export { createInMemoryEvalPort } from './in-memory-eval-port';
export type {
  CdpDomContentEventFired,
  CdpFrameNavigated,
  CdpFrameStoppedLoading,
  CdpLoadEventFired,
  CdpPageEvent,
  CdpPageFrame,
} from './page-events';
