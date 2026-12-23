import { hasCapability } from '@openheaders/core/capabilities';
import { type InspectorOverrideBody, scrubLifecycleUpdate } from '@openheaders/core/request-lifecycle';
import type { CdpScopeMode, RequestRecord, Rule } from '@openheaders/core/types';
import { isRuleEffective, matchRuleUrl } from '@openheaders/core/utils';
import { ConsoleStreamHub } from '@openheaders/oracle/console-stream-hub';
import {
  type CdpTabControlState,
  cdpStoreRequestId,
  EMPTY_TAB_CONTROL_STATE,
} from '@openheaders/oracle/correlator-cdp';
import { getPausedUids } from '@openheaders/oracle/entity/pause-markers-store';
import { getRules } from '@openheaders/oracle/entity/rule-store';
import { JsContextHub } from '@openheaders/oracle/js-context-hub';
import { PageStreamHub } from '@openheaders/oracle/page-stream-hub';
import { RequestLifecycleHub } from '@openheaders/oracle/request-lifecycle-hub';
import { resolveRulesForCompile } from '@openheaders/oracle/rule-engine/variables-resolver';
import { RuleFireHub } from '@openheaders/oracle/rule-fire-hub';
import { TabLifecycleBus } from '@openheaders/oracle/tab-lifecycle-bus';
import { runInDocument } from '@openheaders/rule-engine/inject';
import { logger } from '@utils/logger';
import { startCaptureFeedbackHost } from '../capture-feedback-host';
import { startConsoleStreamPortHost } from '../console-stream-port-host';
import type { CdpAttachObservable, CdpControlReplay, InspectorWindowOpenResult } from '../correlator-host';
import {
  BrowserTargetAttachController,
  CdpAttachController,
  ChromeBrowserTargetSource,
  ChromeCdpEvalPort,
  ChromeCdpRequestControlPort,
  ChromeCdpTabControlPort,
  createBodyFetchRouter,
  createCdpActiveTab,
  createCdpControlReplay,
  createConsoleEval,
  createSessionCdpAnswers,
  createTabSessionSources,
  deriveTabControlState,
  installCdpTabCloseCleanup,
  originOfTab,
  ROOT_SESSION_ID,
  startBrowserTargetFanout,
  startBrowserTargetNetwork,
  startCdpFetchInterceptor,
  startCdpTabDocument,
  startDevtoolsPortPresence,
  startExtensionTrafficLifecycles,
  startInspectorWindow,
  startLifecycleHost,
  startOwnBundleTerminalFloor,
  startTabInFront,
} from '../correlator-host';
import { isMainFrame, mainFrameUrlOf } from '../correlator-host/main-frame-registry';
import { messageCaptureSource } from '../correlator-host/message-capture-source';
import { startDevtoolsSessionCoordinator } from '../devtools-session-coordinator';
import { getRulesPaused, registerCdpRulesReplay } from '../dnr-manager';
import { refreshPageRulesForTab, setCdpControlQuery } from '../inject-manager';
import { startJsContextPortHost } from '../js-context-port-host';
import { createPersistentWatchSessionFloors, startLifecyclePortHost } from '../lifecycle-port-host';
import { registerConsoleEval } from '../modules/console-eval-access';
import { isCacheBypassActive, registerCacheBypassReplay } from '../modules/net/cache-bypass';
import { getNetworkConditionsForTab, registerNetworkConditionsReplay } from '../modules/net/network-conditions';
import { judgeWorkerAnswersForRulesInForce, startSiteWorkerAnswers } from '../modules/net/site-worker-answers';
import {
  isSiteWorkerBypassActive,
  noteSiteWorkerAnswered,
  noteSiteWorkerTabLetGo,
  registerSiteWorkerBypassReplay,
  retainSiteWorkerAnswered,
  setSiteWorkerBypassStopped,
} from '../modules/net/site-worker-bypass';
import { canTellWorkerCopies, startSiteWorkerCopies, sweepForRulesInForce } from '../modules/net/site-worker-copies';
import { isSiteWorkerOff, onSiteWorkerOffChanged, siteOf } from '../modules/net/site-worker-off';
import { startSiteWorkerRequests } from '../modules/net/site-worker-requests';
import { onSiteWorkerStateChanged, tellSiteWorkerStateChanged } from '../modules/net/site-worker-told';
import { registerExtensionTrafficSource } from '../modules/request-executor/wire-capture';
import { setupOnRuleMatchedDebugBridge } from '../modules/rules/on-rule-matched-debug';
import { registerSetCookieConditionHold } from '../modules/rules/set-cookie-condition-hold';
import { knownSecretValues } from '../modules/secret-manager/secret-value-registry';
import { registerStorageCdpAccess } from '../modules/storage-inspector';
import { getTabOverridesForTab, registerTabOverridesReplay } from '../modules/tabs/tab-overrides';
import { startTabTelemetryFiresBridge } from '../modules/tabs/tab-telemetry-fires-bridge';
import { normalizeUrlForTracking } from '../modules/url-utils';
import { startCdpPageBridge, startDevtoolsPageNavBridge, startPagePortHost } from '../page-port-host';
import { readPageRulesScript } from '../page-rules-script';
import { startResourceTimingRelay } from '../resource-timing-relay';
import { startRuleEngineDriver } from '../rule-engine-driver';
import {
  recordAnsweredBySiteWorker,
  recordFireAtNetworkLayer,
  recordFiresForReport,
} from '../rule-engine-driver/fire-recorder';
import { startRuleFirePortHost } from '../rule-fire-port-host';
import { createDebuggerWorldRunner } from '../send-again/debugger-world';
import { createEditAndSend, type EditAndSend } from '../send-again/edit-and-send';
import { fillReferences } from '../send-again/edited-request-references';
import { createSendAgain, type SendAgain, type SendAgainDeps } from '../send-again/send-again';
import { documentShown, loaderShown } from '../send-again/shown-document';
import { createReadSentBody, type ReadSentBody } from '../sent-body/read-sent-body';
import { createPageSockets } from '../stream-send/page-socket';
import { createStreamSend, type StreamSend } from '../stream-send/stream-send';
import { startTabGroupReactor } from '../tab-group-reactor';
import { startTabTelemetrySource } from '../tab-telemetry-source';
import { startTelemetryStreamHost } from '../telemetry-stream-host';
import { startTelemetryConsoleHost } from '../telemetry-stream-host/console-host';
import { startTelemetryStorageHost } from '../telemetry-stream-host/storage-host';
import { startTabInventoryHost } from '../telemetry-stream-host/tab-inventory';
import { debouncedUpdateBadge } from './badge-update';
import { setCdpMasterSwitch } from './cdp-master-switch';
import { readCdpScopeMode, subscribeCdpScopeMode, writeCdpScopeMode } from './cdp-scope-mode';

/** Pairing window between a capture's page clock and the lifecycle's host
 *  clock — the same posture as the fire hub's translation window. */
const MESSAGE_CAPTURE_JOIN_SLACK_MS = 5_000;

interface LifecyclePipelineHandles {
  lifecycleStore: ReturnType<typeof startLifecycleHost>['store'];
  /**
   * Drive the opt-in CDP master switch. `background.ts` seeds this with
   * `getSetting('inspection.cdpEnabled')` once settings are ready, then
   * feeds every `subscribeKey('inspection.cdpEnabled')` change. With it
   * OFF (the default) the reconciler's intersection is ∅ and nothing
   * attaches.
   */
  setCdpEnabled: (enabled: boolean) => void;
  /**
   * Read/observe the reconciler's effective state. Wired by `background.ts`
   * into the `cdp` Status reporter (gated on the host having CDP) — the
   * read-side mirror of `setCdpEnabled`'s write side.
   */
  cdpAttach: CdpAttachObservable;
  /**
   * Drive the CDP attach-scope mode. `background.ts` seeds this with
   * `getSetting('inspection.cdpScope')` once settings are ready, then feeds
   * every change. Chooses which driver sets the reconciler honours
   * (DevTools ports / the active tab / both); default `devtools` reproduces
   * the original DevTools-bound behaviour.
   */
  setCdpScopeMode: (mode: CdpScopeMode) => void;
  /**
   * Pin / unpin a tab into the CDP scope — the explicit per-tab overlay on
   * top of the scope mode (§2 banner consent). A pinned tab joins the
   * desired set regardless of mode, focus, or DevTools; the footer "include
   * this tab" control (Slice 2) drives these.
   */
  pinCdpTab: (tabId: number) => void;
  unpinCdpTab: (tabId: number) => void;
  /**
   * Take back the user's Cancel for a tab the browser's debugging bar
   * paused — the Debug mode surfaces' Resume drives this.
   */
  resumeCdpTab: (tabId: number) => void;
  /**
   * Open the panel in a window of its own on a tab — the popup's "Inspect
   * this tab". The window's hold on the tab is the background's.
   */
  openInspectorWindow: (tabId: number) => Promise<InspectorWindowOpenResult>;
  /**
   * Turn the Inspect window's following of the tab in front on or off —
   * taken only from the tab that shows the window.
   */
  setInspectorWindowFollow: (askingTabId: number | undefined, follow: boolean) => Promise<boolean>;
  /**
   * Say whether the Inspect window's page holds an edit not yet saved —
   * taken only from the tab that shows the window.
   */
  setInspectorWindowUnsaved: (askingTabId: number | undefined, unsaved: boolean) => Promise<boolean>;
  /** Have a listed request made again by the page that made it — a panel's "Send again". */
  sendRequestAgain: SendAgain;
  /** Read a listed request to change it by hand, and have its page send it as changed. */
  editAndSend: EditAndSend;
  /** Read the body a listed request was sent with, where its record left it with the debugger. */
  readSentBody: ReadSentBody;
  /** Pass a message written by hand on a listed socket: to its server, or to the page. */
  sendStreamMessage: StreamSend;
  /**
   * Say that the worker's start is over. What the worker before this one
   * left of the headers opt-in is given back then, unless a reader took
   * it again during the start.
   */
  noteStartIsOver: () => void;
}

export function startLifecyclePipeline(): LifecyclePipelineHandles {
  const tabLifecycleBus = new TabLifecycleBus();
  // Every plane's rows pass the secret scrub at the store's intake — a
  // value a secret manager handed this worker never becomes a row.
  const lifecycleHost = startLifecycleHost({
    bus: tabLifecycleBus,
    redact: (update) => scrubLifecycleUpdate(update, knownSecretValues()),
  });
  // The headers the browser gives a listener only on request cost every
  // page while they are taken, so nothing holds them for the worker's life.
  // Each reader takes them for as long as it reads: a Network list while
  // it is connected, one of our own sends for its capture's window, a rule
  // whose reply-header condition names `Set-Cookie` while it is in force.
  const { headerOptIn } = lifecycleHost.webRequestSource;
  // The executor's wire capture (Set-Cookie / remote IP) reads the
  // adapter's extension-traffic channel — the SW's own fetches, which
  // the lifecycle pipeline itself never consumes.
  registerExtensionTrafficSource((listener) => lifecycleHost.webRequestSource.subscribeExtensionTraffic(listener), {
    hold: () => headerOptIn.hold('one of our own sends'),
    whenReady: () => lifecycleHost.webRequestSource.whenHeaderOptInReady(),
  });
  registerSetCookieConditionHold(() => headerOptIn.hold('a rule that reads Set-Cookie'));
  // The same channel also mints lifecycle ROWS for the extension's own
  // pages: a second heuristic correlator re-keys each self-traffic event
  // (telemetry beacons, request-editor sends — `tabId === -1` on the wire)
  // to every tab whose main frame lives on our extension origin, so the
  // workbench's inspected tab shows the worker-initiated exchanges the
  // browser's own network panel shows (gear rows). Same store, disjoint
  // request-id space — the per-tab router invariant is untouched.
  startExtensionTrafficLifecycles({
    subscribeExtensionTraffic: (listener) => lifecycleHost.webRequestSource.subscribeExtensionTraffic(listener),
    subscribeHar: (listener) => lifecycleHost.harSource.subscribe(listener),
    apply: (update) => lifecycleHost.store.apply(update),
  });
  // Tab-bound loads of our own packaged assets (a dedicated worker's main
  // script on the workbench) get no completion events from webRequest and
  // are invisible to the devtools HAR join — floor them to the browser's
  // status-less "Finished" at the send.
  startOwnBundleTerminalFloor({
    subscribe: (listener) => lifecycleHost.webRequestSource.subscribe(listener),
    apply: (update) => lifecycleHost.store.apply(update),
  });
  startRuleEngineDriver({ store: lifecycleHost.store, updateBadge: debouncedUpdateBadge, bus: tabLifecycleBus });
  startTabTelemetrySource({ store: lifecycleHost.store, bus: tabLifecycleBus });

  // Opt-in CDP attach reconciler: attached = { tabs with a live DevTools
  // port } ∩ { master switch ON }. The DevTools-port presence observer
  // feeds the first input; `setCdpEnabled` (returned below, driven by
  // `background.ts`'s `subscribeKey('inspection.cdpEnabled')`) feeds the
  // master switch. Default OFF → the intersection is ∅, nothing attaches,
  // and the heuristic path is byte-for-byte unchanged.
  // Control plane (T2): the declarative standing-state port + the imperative
  // per-request port, both over the debugger source's session sender, and the
  // replay seam that re-applies a tab's derived CDP state on every (re-)attach.
  const tabControlPort = new ChromeCdpTabControlPort(lifecycleHost.debuggerSource);
  const requestControlPort = new ChromeCdpRequestControlPort(lifecycleHost.debuggerSource);
  // D2b-2: the host eval seam — runs a dynamic rule's user JS in the request
  // frame's isolated world so its body computes at the network layer.
  const evalPort = new ChromeCdpEvalPort(lifecycleHost.debuggerSource);
  // Phase D/E: `deriveState` compiles the standing CDP control state for any
  // tab that is IN SCOPE — the network plane (`Fetch.enable` patterns from the
  // Fetch-realizable rules) AND the delivery plane (document-bootstrap sources
  // from the residual wrappers, Phase E1b) — both replayed together. There is
  // no observe-vs-control split: a tab the reconciler attached (via its scope
  // mode or an explicit pin) gets the full control suite, and what each rule
  // does is the rule's own job. The controller owns the scope derivation but
  // is constructed below (it needs the replay), so the gate reads it through
  // a small forward ref; `deriveState` only ever runs from `replay`, which
  // fires after attach, so the ref is always set by then.
  let isTabInScope: (tabId: number) => boolean = () => false;
  // `{{…}}` is resolved here (env / collection / workspace vars + vault) the
  // same way the DNR/injection compile path resolves it — so a templated
  // response body, body rewrite, or auth credential ships its literal value over CDP,
  // not the raw template. The resolve is cheap (no I/O) and passes a strict
  // subset of the store's rules, so it never clobbers the DNR snapshot memo.
  const liveRules = (): Rule[] =>
    resolveRulesForCompile(getRules().filter((rule) => isRuleEffective(rule, getPausedUids(), getRulesPaused())));
  // Cache, conditions, and overrides are the three standing-state inputs that
  // are NOT rule-derived: the per-tab "disable cache" toggle (DNR cache-bypass
  // module), the per-tab throttle profile (network-conditions module), and the
  // per-tab system overrides (tab-overrides module) — read here and threaded
  // into the derive so each joins the all-empty guard. The DNR cache rule stays
  // installed as the un-armed/detached fallback; throttle and overrides have NO
  // such fallback, so they only live while the tab is in scope.
  // The text of the page's script (read once, below) is what a bootstrap
  // source puts into a page before the page's own code.
  let pageScript = '';
  // The tab's current main-frame URL rides along too: the `bypassCsp` facet
  // URL-matches against it (PE2 — `Page.setBypassCSP` is tab-wide, so the
  // gate lives in the derive), read fresh from the frame registry on every
  // derive — never cached across navigations. The registry is seeded before
  // the attach resolves, so the first replay already sees it; the
  // `Page.frameNavigated` hook below re-derives on every navigation.
  const deriveState = (tabId: number): CdpTabControlState =>
    isTabInScope(tabId)
      ? deriveTabControlState(liveRules(), {
          cacheDisabled: isCacheBypassActive(tabId),
          bypassServiceWorker: isSiteWorkerBypassActive(tabId),
          networkConditions: getNetworkConditionsForTab(tabId),
          overrides: getTabOverridesForTab(tabId),
          tabUrl: mainFrameUrlOf(tabId) ?? null,
          pageScript,
        })
      : EMPTY_TAB_CONTROL_STATE;
  // Authoritative fire sink for D2 fulfill/rewrite. Resolved to the fires
  // bridge below (constructed after the rule-fire hub); a fulfill only fires
  // once a tab is armed and traffic flows, so the ref is always set by then.
  let reportFire: (tabId: number, record: RequestRecord) => void = () => {};
  const cdpControlReplay = createCdpControlReplay({
    tabControlPort,
    deriveState,
    childSessionsOf: (tabId) => lifecycleHost.debuggerSource.childSessionsOf(tabId),
  });
  // Fan the tab's standing CDP state onto child sessions (workers / OOPIFs)
  // as they attach/detach during its lifetime, so Fetch interception reaches
  // worker- and iframe-originated requests, not just the root page target.
  lifecycleHost.debuggerSource.onChildAttached((tabId, sessionId, kind) =>
    cdpControlReplay.applyChild(tabId, sessionId, kind),
  );
  lifecycleHost.debuggerSource.onChildDetached((tabId, sessionId) => cdpControlReplay.forgetChild(tabId, sessionId));
  // Apply-now for a live throttle change: the panel only lets a user set a
  // profile on an in-scope (attached) tab, so re-derive + re-apply that tab's
  // standing state immediately rather than waiting for the next re-attach.
  // Raw replay (no injection refresh) — throttle is orthogonal to injection.
  registerNetworkConditionsReplay((tabId) => cdpControlReplay.replay(tabId));
  // Apply-now for a live override change — same seam as throttle: overrides are
  // CDP-only and set on an in-scope tab, so re-derive + re-apply immediately.
  registerTabOverridesReplay((tabId) => cdpControlReplay.replay(tabId));
  // Apply-now for a live "disable cache" toggle — same raw seam: the DNR
  // revalidation hint already applied, but the CDP-exact `Network.setCacheDisabled`
  // would lag to the next re-attach, so re-derive + re-apply it now. Cache is
  // orthogonal to injection, so no refresh.
  registerCacheBypassReplay((tabId) => cdpControlReplay.replay(tabId));
  // A site’s service worker that answers a request itself leaves a rule nothing
  // to act on. `network` is the worker’s own request, which a rule does reach.
  const isMatchedByLiveRule = (url: string): boolean => {
    const normalized = normalizeUrlForTracking(url);
    return liveRules().some((rule) => matchRuleUrl(normalized, rule) !== null);
  };
  registerSiteWorkerBypassReplay((tabId) => cdpControlReplay.replay(tabId));
  // A rule the worker holds back is counted out of the rules that apply on the tab.
  onSiteWorkerStateChanged(() => debouncedUpdateBadge());
  // The person's word for a site reaches every open tab of it the worker answered on.
  onSiteWorkerOffChanged((_site, off, tabIds) => {
    for (const tabId of tabIds) setSiteWorkerBypassStopped(tabId, off);
  });
  lifecycleHost.debuggerSource.subscribe((event) => {
    if (event.method !== 'Network.responseReceived') return;
    const { fromServiceWorker, serviceWorkerResponseSource, url } = event.response;
    if (fromServiceWorker !== true || serviceWorkerResponseSource === 'network') return;
    if (!isMatchedByLiveRule(url)) return;
    const { tabId } = event;
    // On a site the person turned off the tab starts not sent past its worker.
    void isSiteWorkerOff(siteOf(mainFrameUrlOf(tabId))).then((off) => noteSiteWorkerAnswered(tabId, url, off));
    // The match noted when the request began was of a request that never left the browser.
    recordAnsweredBySiteWorker(event.tabId, cdpStoreRequestId(event.sessionId, event.requestId));
  });
  // Precedence (D4): the list a page is given reads the router (the single
  // source of tab ownership), and the page is given a new one in lock-step with
  // the control-plane replay/release. When a tab's ownership flips — attach
  // commits it to 'cdp', any detach (incl. banner-cancel) routes it back to
  // 'heuristic' — `refreshPageRulesForTab` takes the realizable debug-tier
  // rules CDP now owns out of the list (or puts them back), with no page
  // reload. Child-session apply/forget never change tab ownership, so they keep
  // using the raw replay above.
  setCdpControlQuery((tabId) => lifecycleHost.router.ownerOf(tabId) === 'cdp');
  // What is said of a tab's site worker depends on who holds the tab. Taken
  // by the debugger, what was said without it no longer holds; let go, the
  // tab goes past no worker, and nothing says who answers there any more.
  const replayWithInjectionRefresh: CdpControlReplay = {
    replay(tabId) {
      cdpControlReplay.replay(tabId);
      void refreshPageRulesForTab(tabId);
      tellSiteWorkerStateChanged(tabId);
    },
    release(tabId) {
      cdpControlReplay.release(tabId);
      void refreshPageRulesForTab(tabId);
      noteSiteWorkerTabLetGo(tabId);
    },
  };
  const cdpAttachController = new CdpAttachController({
    source: lifecycleHost.debuggerSource,
    router: lifecycleHost.router,
    replay: replayWithInjectionRefresh,
    answers: createSessionCdpAnswers(),
  });
  isTabInScope = (tabId) => cdpAttachController.isInScope(tabId);
  // Storage inspector's CDP tier (storage-key stamping + storage
  // tracking invalidations + Cache Storage reads): asks the committed
  // attach state and rides the root-session sender + event fan — never
  // attaches itself.
  registerStorageCdpAccess({
    isAttached: (tabId) => cdpAttachController.getState().attachedTabs.includes(tabId),
    send: (tabId, method, params) => lifecycleHost.debuggerSource.sendOnSession(tabId, ROOT_SESSION_ID, method, params),
    subscribeStorageUpdated: (listener) => lifecycleHost.debuggerSource.subscribeStorageTracking(listener),
    onDetach: (listener) => lifecycleHost.debuggerSource.onDetach((tabId) => listener(tabId)),
  });
  // Rule changes replay the standing CDP state onto every attached tab —
  // bootstrap scripts and Fetch patterns re-derive from the new rule set.
  // Raw replay (no injection refresh): the current document is given the new
  // list by inject-manager's own push.
  const replayAttachedTabs = (): void => {
    for (const tabId of cdpAttachController.getState().attachedTabs) {
      retainSiteWorkerAnswered(tabId, isMatchedByLiveRule);
      cdpControlReplay.replay(tabId);
    }
  };
  // A tab not under the debugger cannot go past its site's worker: there the
  // copies the worker kept from before a rule are deleted instead, once the
  // browser has the rule, and an answer the worker makes itself is said. That
  // one is told from an answer the worker asked the network for by the
  // worker's own requests, which have no tab.
  if (canTellWorkerCopies()) {
    const isUnderDebugger = (tabId: number): boolean => lifecycleHost.router.ownerOf(tabId) === 'cdp';
    startSiteWorkerCopies({ liveRules, isUnderDebugger });
    startSiteWorkerRequests((listener) => lifecycleHost.webRequestSource.subscribeSiteRequests(listener));
    startSiteWorkerAnswers({ liveRules, isUnderDebugger });
  }
  registerCdpRulesReplay(() => {
    replayAttachedTabs();
    void sweepForRulesInForce();
    judgeWorkerAnswersForRulesInForce();
  });
  // Until the page's script is read, a page opened on an attached tab has it
  // from the commit, as on any other tab.
  void readPageRulesScript().then(
    (text) => {
      pageScript = text;
      replayAttachedTabs();
    },
    (error: unknown) => logger.warn('LifecyclePipeline', 'the page’s script could not be read', error),
  );
  // Rule-driven interceptor (D2): each `Fetch.requestPaused` is re-checked
  // against the live rules and answered — static `response` → fulfill, static
  // `request-body` → request-body rewrite, everything else → pass-through —
  // with a fulfill/rewrite reported as an authoritative fire.
  startCdpFetchInterceptor({
    subscribeFetch: (listener) => lifecycleHost.debuggerSource.subscribeFetch(listener),
    requestControlPort,
    evalPort,
    getRules: liveRules,
    reportFire: (tabId, record) => reportFire(tabId, record),
    // Control-plane → observation seam (D4c): record the interception hold onto
    // the request's lifecycle so the inspector attributes it to debug mode, not
    // the server. The store is the same in-process intake the correlators feed;
    // a pause whose lifecycle has not `started` yet is dropped (rare, cosmetic).
    reportPause: (tabId, requestId, pausedMs) =>
      lifecycleHost.store.apply({ kind: 'phase', tabId, requestId, patch: { pausedByDebugMs: pausedMs } }),
    // Control-plane twin of the standard-mode injection relay: feed the
    // interceptor's two-sided captures into the store so the inspector's
    // Served | Original (response) and Original | Sent (request) views have
    // their data in Debug mode, where injection is suppressed.
    reportResponseOverride: (tabId, requestId, override) =>
      lifecycleHost.store.apply({ kind: 'response-override-attached', tabId, requestId, override }),
    reportRequestOverride: (tabId, requestId, override) =>
      lifecycleHost.store.apply({ kind: 'request-override-attached', tabId, requestId, override }),
  });
  // Private fire-bridge (E4): residual in-page wrappers on a CDP-attached tab
  // report via Runtime.addBinding (page-invisible) instead of the script's port.
  // Route those binding fires into the SAME tab-telemetry plane the un-armed
  // path (`tabFire`) feeds — keyed by the tab the binding fired on.
  lifecycleHost.debuggerSource.subscribeBinding((fire) =>
    recordFiresForReport(fire.tabId, fire.ruleUid, fire.url, fire.t),
  );
  // Page-relayed ws frame / sse event captures: join each to the open
  // stream's lifecycle by (tab, resolved endpoint URL, lifetime window).
  // Never guessed — an ambiguous join (two same-URL streams alive inside
  // the window) drops the capture rather than polluting another stream's
  // list. Slack mirrors the fire hub's translation window: the capture
  // is stamped on the page clock, the lifecycle on the host clock.
  messageCaptureSource.subscribe(({ tabId, url, capture }) => {
    const candidates = lifecycleHost.store.snapshotTab(tabId).filter((lc) => {
      if (lc.resourceType !== 'websocket' && lc.resourceType !== 'eventsource') return false;
      if (lc.url !== url) return false;
      if (capture.atMs < lc.startedAtMs - MESSAGE_CAPTURE_JOIN_SLACK_MS) return false;
      return lc.completedAtMs == null || capture.atMs <= lc.completedAtMs + MESSAGE_CAPTURE_JOIN_SLACK_MS;
    });
    if (candidates.length !== 1) return;
    lifecycleHost.store.apply({
      kind: 'message-capture-appended',
      tabId,
      requestId: candidates[0].requestId,
      capture,
    });
  });
  // A tab's sessions are named by DevTools open on it and by the Inspect
  // window held on it; the reconciler takes them as one list.
  const tabSessions = createTabSessionSources((tabId, sessions) =>
    cdpAttachController.noteDevtoolsSessions(tabId, sessions),
  );
  startDevtoolsPortPresence({ onSessions: tabSessions.source() });
  const inspectorWindowSessions = tabSessions.source();
  // Active-tab input for the `active` / `both` scope modes — the current
  // attachable tab, derived from the tab in front. Always running so a mode
  // switch reconciles against a current value; the controller ignores it in
  // `devtools` mode.
  const cdpActiveTab = createCdpActiveTab({ onActiveTab: (tabId) => cdpAttachController.noteActiveTab(tabId) });
  // A tab the browser refused, or let go of, is tried again when it loads a
  // new page the debugger may enter.
  startCdpTabDocument({ onDocument: (tabId) => cdpAttachController.noteDocument(tabId) });
  // What the user decided about a tab — its pin, its answers to the debugging
  // bar — has no self-clearing input (the port/active-tab inputs fan their
  // own teardown on close), so drop it on tab-forgotten — else a pin lingers
  // in the roster and the next reconcile tries to re-attach a dead tab.
  installCdpTabCloseCleanup({ bus: tabLifecycleBus, controller: cdpAttachController });

  // Browser-scoped service-worker targets: the second chrome.debugger plane,
  // keyed by targetId (JS contexts Phase B founded it; SW-network Phase A
  // rides the same attachments). Its reconciler mirrors the tab one —
  // attachedTargets = { targets whose owner-set ∩ cdp-attached tabs ≠ ∅ }
  // ∩ { master switch ON } — with owners resolved by origin match between the
  // worker script URL and each attached tab's main-frame URL (`getTargets`
  // gives a worker no tabId). Discovery is a poll (no push over
  // chrome.debugger), re-run on tab attach-set changes, main-frame
  // navigations, and a low-frequency interval.
  const browserTargetSource = new ChromeBrowserTargetSource();
  const browserTargetController = new BrowserTargetAttachController({
    source: browserTargetSource,
    originOf: originOfTab,
  });
  // SW-network plane (Phase A): the worker's own network requests — the
  // browser's gear-prefixed rows — fan per owner tab into a dedicated CDP
  // correlator instance over the `target:<id>` synthetic session, landing in
  // the SAME store (`target:`-prefixed request ids, disjoint by construction
  // from page-session and webRequest rows).
  const browserTargetNetwork = startBrowserTargetNetwork({
    source: browserTargetSource,
    controller: browserTargetController,
    apply: (update) => lifecycleHost.store.apply(update),
  });

  // Watch-session floors persist per-tab so a panel reconnect/remount (or
  // an SW restart) restores the session rather than dropping in-flight rows.
  const sessionFloors = createPersistentWatchSessionFloors();
  const lifecycleHub = new RequestLifecycleHub({
    store: lifecycleHost.store,
    bus: tabLifecycleBus,
    sessionFloors,
  });
  const lifecycleBodyFetcher = createBodyFetchRouter(browserTargetNetwork, lifecycleHost.cdpCorrelator);
  startLifecyclePortHost({
    hub: lifecycleHub,
    ready: sessionFloors.ready,
    provenance: lifecycleHost.router,
    // On-demand response bodies, routed by store-id prefix so exactly one
    // correlator instance answers (`target:` → the SW plane, everything else
    // → the tab plane — see the clobber trap on `createBodyFetchRouter`).
    // Each instance still gates on its own attach set, so a heuristic-owned
    // tab is a clean no-op.
    bodyFetcher: lifecycleBodyFetcher,
    holdHeaderOptIn: () => headerOptIn.hold('a Network list'),
  });
  // Console capture (Phase G): a CDP-attached tab's console output + uncaught
  // exceptions ride E4's standing Runtime.enable — already arriving, formerly
  // dropped, now un-dropped in the debugger source's Runtime.* router and fanned
  // here as host-neutral ConsoleEntry. The hub holds a bounded per-tab log
  // (replay source) and broadcasts live to oh-console:<tabId> ports; tab-cleared
  // is bus-driven on tab close (mirror of the page + rule-fire hubs).
  // Observation-only — no page effect, no oracle/control involvement.
  // Constructed here, before the telemetry hosts, so the desktop console
  // watch registers ahead of the stream host's `host ready` announce.
  const consoleStreamHub = new ConsoleStreamHub({ bus: tabLifecycleBus });
  startConsoleStreamPortHost({ hub: consoleStreamHub });
  lifecycleHost.debuggerSource.subscribeConsole((tabId, entry) => consoleStreamHub.recordEntry(tabId, entry));

  // Desktop storage plane (the observability plan Phase 3): the DevTools-
  // bridge storage/cookie verbs relayed over the backend wire, plus
  // per-consumer invalidation watches; loopback wires only. Started
  // BEFORE the stream host so its inbound handlers are registered when
  // the stream host's `host ready` announce triggers the daemon's
  // re-join (which re-subscribes storage watches too).
  startTelemetryStorageHost();
  // Desktop console plane (the observability plan Phase 4): the SAME
  // console hub streamed over the backend wire, per-consumer sessions,
  // view-only (no eval verbs cross this seam); loopback wires only.
  // Same start-order law as the storage host — before the announce.
  startTelemetryConsoleHost({ hub: consoleStreamHub });
  // In-browser capture feedback (the agent-traffic plan §4): while a tab
  // is capture-armed (connected AI agents can read its traffic), it
  // rides in a blue "OpenHeaders AI" tab group; a workbench live view
  // never badges. Reactor first so the captured-tab ledger's first
  // transition already has its subscriber; feature-detected — browsers
  // without tab groups get a silent no-op.
  startTabGroupReactor();
  // The feedback host feeds the ledger from the desktop's pushed
  // capture state (full-set frames, loopback wires only) and pulls the
  // current set on wires already up (the cold-SW hello closer).
  startCaptureFeedbackHost();
  // Desktop live-view plane (the observability plan Phase 1): the same
  // hub + floors + provenance + body fetcher served over the backend
  // wire — a forwarded workbench subscribe raises the tracking ref and
  // streams tick-batched lifecycle envelopes; loopback wires only.
  // Debug-mode seam for the desktop's per-tab fidelity affordance:
  // state + pins feed off the ONE attach reconciler; the master
  // switch writes through the SETTING so every surface reflects it.
  // Omitted where the browser has no CDP — the hosts then report
  // `available: false` and drop control commands. Shared by the stream
  // host (control replies + inventory reads) and the inventory watch
  // (whose `onChange` pushes converge the desktop's Debug indicators
  // the moment an attach commits).
  const telemetryDebugSeam = hasCapability('cdpInspection')
    ? {
        getState: () => {
          const state = cdpAttachController.getState();
          return {
            available: true,
            enabled: state.enabled,
            attachedTabs: [...state.attachedTabs],
            pinnedTabs: [...state.pinnedTabs],
            scope: readCdpScopeMode(),
          };
        },
        setPin: (tabId: number, pinned: boolean) =>
          pinned ? cdpAttachController.notePinned(tabId) : cdpAttachController.noteUnpinned(tabId),
        setEnabled: (enabled: boolean) => setCdpMasterSwitch(enabled),
        setScope: (scope: CdpScopeMode) => writeCdpScopeMode(scope),
        // A scope change that attaches nothing new is still a change the
        // desktop shows, so it pushes like an attach does.
        onChange: (listener: () => void) => {
          const offAttach = cdpAttachController.onChange(() => listener());
          const offScope = subscribeCdpScopeMode(listener);
          return () => {
            offAttach();
            offScope();
          };
        },
      }
    : undefined;
  startTelemetryStreamHost({
    hub: lifecycleHub,
    ready: sessionFloors.ready,
    provenance: lifecycleHost.router,
    bodyFetcher: lifecycleBodyFetcher,
    debug: telemetryDebugSeam,
    holdHeaderOptIn: () => headerOptIn.hold('a desktop watch'),
  });
  // The push half of the inventory plane: while the desktop's Sources
  // rail is open the daemon holds a tabs subscription here, and every
  // tab/Debug/consent change lands as a debounced snapshot push — the
  // rail updates the instant a tab opens or closes, no manual refresh.
  startTabInventoryHost({ debug: telemetryDebugSeam });

  // Page stream: two sources, one per tab-owner (same ownership the request
  // correlators route on). CDP-owned tabs take pages from the CDP
  // Page-domain feed (Chrome-exact timings); heuristic tabs from the
  // Performance-API nav bridge, which is suppressed for CDP-owned tabs.
  const pageHub = new PageStreamHub({ bus: tabLifecycleBus });
  startPagePortHost({ hub: pageHub });
  startDevtoolsPageNavBridge({
    hub: pageHub,
    isCdpOwned: (tabId) => lifecycleHost.router.ownerOf(tabId) === 'cdp',
  });
  startCdpPageBridge({ source: lifecycleHost.debuggerSource, hub: pageHub, bus: tabLifecycleBus });

  // Memory-cache rows: renderer cache hits never reach `webRequest`/HAR,
  // so they ride a separate Resource Timing snapshot feed reconciled
  // panel-local (`oh-rt:<tabId>`).
  const resourceTimingHost = startResourceTimingRelay({ bus: tabLifecycleBus });

  // Per-DevTools-session reset: a genuine reopen advances the lifecycle
  // floor and drops the prior session's cached Resource Timing groups, so
  // close/reopen in the same browser tab starts a clean log (Chrome parity).
  const devtoolsSessions = startDevtoolsSessionCoordinator({
    hub: lifecycleHub,
    relay: resourceTimingHost.relay,
    pageHub,
  });
  // The Inspect window: its hold is a session of its tab, as DevTools open
  // there is — for the reconciler above, and for the tab's watch here.
  const inspectorWindow = startInspectorWindow({
    bus: tabLifecycleBus,
    onSessions: inspectorWindowSessions,
    onFollowed: (followed) => cdpAttachController.noteFollowedTab(followed),
    onSessionStart: (tabId, token, openedAtWallMs) => devtoolsSessions.noteSession(tabId, token, openedAtWallMs),
  });
  // The one tab in front feeds both its readers: the focused-tab scope's
  // rule, and the Inspect window's following.
  startTabInFront({
    onEvent: (front, event) => {
      cdpActiveTab.note(front, event);
      inspectorWindow.noteTabInFront(front);
    },
  });

  const ruleFireHub = new RuleFireHub({ bus: tabLifecycleBus });
  startRuleFirePortHost({ hub: ruleFireHub });
  const firesBridge = startTabTelemetryFiresBridge({
    hub: ruleFireHub,
    isCdpOwned: (tabId) => lifecycleHost.router.ownerOf(tabId) === 'cdp',
    secretValues: knownSecretValues,
  });
  // Counted for the popup first: the panel's hub then has the record to mark.
  reportFire = (tabId, record) => {
    recordFireAtNetworkLayer(tabId, record);
    firesBridge.notifyNetworkFire(tabId, record);
  };

  // The body a request was sent with, asked of the debugger that watched it.
  const heldBody = async (tabId: number, requestId: string): Promise<InspectorOverrideBody | null> => {
    const held = await lifecycleHost.cdpCorrelator.requestSentBody(tabId, requestId);
    return held && { content: held.postData, encoding: held.base64Encoded ? 'base64' : '' };
  };

  // JS-contexts registry (JS contexts Phase A): the live execution-context
  // set of a CDP-attached tab, from the executionContext* events the standing
  // Runtime.enable already delivers (formerly dropped). Replace semantics —
  // live state, not a log: the set self-seeds on attach (the enable replays
  // live contexts), a session's subset drops when it clears or detaches, and
  // the whole set dies with the attachment (tab-detached → forgetTab).
  const jsContextHub = new JsContextHub({ bus: tabLifecycleBus });
  startJsContextPortHost({ hub: jsContextHub });

  // Send again: what is sent comes from this pipeline's own record of the row
  // and of the rules that fired on it, never from the asker. A frame inside
  // the page and a dedicated worker are reached through the debugger's worlds.
  const debuggerWorlds = createDebuggerWorldRunner({
    contextsOf: (tabId) => jsContextHub.snapshotTab(tabId),
    workerSessionOf: (tabId, targetId) => lifecycleHost.debuggerSource.workerSessionOf(tabId, targetId),
    sender: lifecycleHost.debuggerSource,
  });
  const sendAgainDeps: SendAgainDeps = {
    lifecycleOf: (tabId, requestId) => lifecycleHost.store.get(tabId, requestId),
    firesOf: (tabId) => ruleFireHub.snapshotTab(tabId),
    debugged: (tabId) => lifecycleHost.router.ownerOf(tabId) === 'cdp',
    isMainFrame,
    documentShown,
    loaderShown: (tabId) => loaderShown(lifecycleHost.debuggerSource, tabId),
    heldBody,
    runInDocument,
    runInFrame: debuggerWorlds.runInFrame,
    runInWorker: debuggerWorlds.runInWorker,
  };
  const sendRequestAgain = createSendAgain(sendAgainDeps);

  // Edit and send: a request changed by hand goes out from the same record, under the same walls.
  const editAndSend = createEditAndSend(sendAgainDeps, fillReferences);

  // Send message: a message written by hand goes on the page's own open socket, found through the
  // debugger's worlds from this pipeline's record of its row. One handed to the page is listed here.
  const pageSockets = createPageSockets({
    contextsOf: (tabId) => jsContextHub.snapshotTab(tabId),
    sender: lifecycleHost.debuggerSource,
  });
  lifecycleHost.debuggerSource.onDetach((tabId) => pageSockets.forgetTab(tabId));
  const sendStreamMessage = createStreamSend({
    lifecycleOf: (tabId, requestId) => lifecycleHost.store.get(tabId, requestId),
    debugged: (tabId) => lifecycleHost.router.ownerOf(tabId) === 'cdp',
    sockets: pageSockets,
    listHanded: (tabId, requestId, { text, encoding, event }) =>
      lifecycleHost.store.apply({
        kind: 'message-capture-appended',
        tabId,
        requestId,
        capture: {
          direction: 'receive',
          op: 'injected',
          delivered: text,
          ...(encoding !== undefined ? { deliveredEncoding: encoding } : {}),
          atMs: Date.now(),
          ...(event !== undefined ? { eventName: event.type || 'message' } : {}),
          ...(event?.id ? { eventId: event.id } : {}),
        },
      }),
  });

  // The same body read for a page that shows it: named by its row, as the send is.
  const readSentBody = createReadSentBody({
    lifecycleOf: (tabId, requestId) => lifecycleHost.store.get(tabId, requestId),
    heldBody,
  });

  lifecycleHost.debuggerSource.subscribeContexts((event) => {
    switch (event.kind) {
      case 'context-created':
        jsContextHub.recordCreated(event.tabId, event.context);
        break;
      case 'context-destroyed':
        jsContextHub.recordDestroyed(event.tabId, event.contextKey);
        break;
      case 'session-cleared':
        jsContextHub.clearSession(event.tabId, event.sessionKey);
        break;
      case 'tab-detached':
        jsContextHub.forgetTab(event.tabId);
        break;
    }
  });

  // Browser-target context/console fanout (JS contexts Phase B): resolves
  // each target-keyed event against the committed owner mapping and fans it
  // into the SAME context/console hubs the tab plane feeds, so a page's
  // service-worker output lands in its tab's streams (browser parity).
  startBrowserTargetFanout({
    source: browserTargetSource,
    controller: browserTargetController,
    contexts: jsContextHub,
    console: consoleStreamHub,
  });
  cdpAttachController.onChange((state) => browserTargetController.noteAttachedTabs(state.attachedTabs));
  lifecycleHost.debuggerSource.subscribePage((event) => {
    if (event.method === 'Page.frameNavigated' && event.frame.parentId === undefined) {
      browserTargetController.requestDiscovery();
      // A main-frame navigation moves the tab to a new URL, so its URL-gated
      // standing state (the `bypassCsp` facet) must re-derive NOW — the frame
      // registry recorded the new URL before this event fanned. Raw replay:
      // the fresh document's injection rides `onCommitted`/bootstrap, not this.
      cdpControlReplay.replay(event.tabId);
    }
  });

  // Console REPL (JS contexts Phase D): the panel prompt's `consoleEval` RPC
  // evaluates in the context the selector picked — `target:<id>` sessions
  // route to the browser-target plane, everything else to the tab plane's
  // session sender. Command echo + result record through the console hub, so
  // the transcript is one ordered, replayable feed.
  registerConsoleEval(
    createConsoleEval({
      sendOnSession: (tabId, sessionId, method, params) =>
        lifecycleHost.debuggerSource.sendOnSession(tabId, sessionId, method, params),
      sendOnTarget: (targetId, method, params) => browserTargetSource.sendOnTarget(targetId, method, params),
      recordEntry: (tabId, entry) => consoleStreamHub.recordEntry(tabId, entry),
    }),
  );

  setupOnRuleMatchedDebugBridge({
    onAuthoritativeFire: (tabId, record) => firesBridge.notifyAuthoritativeFire(tabId, record),
  });

  return {
    lifecycleStore: lifecycleHost.store,
    setCdpEnabled: (enabled) => {
      cdpAttachController.setEnabled(enabled);
      browserTargetController.setEnabled(enabled);
    },
    cdpAttach: cdpAttachController,
    setCdpScopeMode: (mode) => cdpAttachController.setScopeMode(mode),
    pinCdpTab: (tabId) => cdpAttachController.notePinned(tabId),
    unpinCdpTab: (tabId) => cdpAttachController.noteUnpinned(tabId),
    resumeCdpTab: (tabId) => cdpAttachController.resume(tabId),
    openInspectorWindow: (tabId) => inspectorWindow.open(tabId),
    setInspectorWindowFollow: (askingTabId, follow) => inspectorWindow.setFollow(askingTabId, follow),
    setInspectorWindowUnsaved: (askingTabId, unsaved) => inspectorWindow.setUnsaved(askingTabId, unsaved),
    sendRequestAgain,
    editAndSend,
    readSentBody,
    sendStreamMessage,
    noteStartIsOver: () => lifecycleHost.webRequestSource.workerStartIsOver(),
  };
}
