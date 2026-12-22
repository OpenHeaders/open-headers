/**
 * CDP control-plane ports — the command counterpart to the observation
 * {@link CdpEventSource} seam. Observation flows OUT of CDP (events
 * normalized into a host-neutral vocabulary the correlator reduces);
 * control flows IN through these typed ports. There is no raw
 * `send(method, params)` escape hatch: oracle stays chrome-free and the
 * chrome adapter (in `correlator-host/`) maps each typed command onto the
 * existing session-routed `chrome.debugger.sendCommand`.
 *
 * Two ports, split on the one axis the epic's load-bearing law — *replay
 * over persistence* — turns on:
 *
 *   - {@link CdpTabControlPort} — DECLARATIVE standing state. A tab's CDP
 *     environment (cache, throttle, UA/tz/locale overrides, bootstrap
 *     scripts, Fetch-enable patterns, CSP bypass) is a single desired-state
 *     value, {@link CdpTabControlState}, `apply`'d to the session. It is
 *     idempotent and replayed verbatim on every (re-)attach, because the
 *     prior applied state is `forget`-ten on detach. This is where "nothing
 *     imperative survives a detach" lives structurally.
 *   - {@link CdpRequestControlPort} — IMPERATIVE transient reactions. The
 *     one-shot answer to a live `Fetch.requestPaused` (fulfill / continue /
 *     answer-auth), keyed by a `requestId` that exists only while the
 *     request is paused. NEVER replayed — replaying a fulfill for a
 *     long-gone request is meaningless. This is the output edge of the
 *     Phase-D interception loop.
 *
 * Every command targets a {@link CdpSessionTarget} — `(tabId, sessionId)`,
 * uniform with the event identity. The synthetic root session id maps to a
 * `{tabId}` debuggee in the adapter exactly as the body-fetch path does; a
 * flattened child session (worker / OOPIF) carries its real id, so the same
 * surface reaches child-target traffic (the Phase-D row-5 / Phase-E row-10
 * capability).
 */

/**
 * A CDP session to command — `(tabId, sessionId)`, the control-side twin of
 * the event identity. `sessionId` is the synthetic root session id for the
 * page target or a flattened child's real id (worker / OOPIF).
 */
export interface CdpSessionTarget {
  readonly tabId: number;
  readonly sessionId: string;
}

// ── standing tab state (declarative, replayed) ───────────────────────────

/**
 * Tab-wide network emulation (`Network.emulateNetworkConditions`).
 * Throughputs are bytes/second; `-1` disables a cap.
 */
export interface CdpNetworkConditions {
  readonly offline: boolean;
  readonly latencyMs: number;
  readonly downloadThroughputBps: number;
  readonly uploadThroughputBps: number;
}

/**
 * Emulated CSS media state (`Emulation.setEmulatedMedia`). All page-only — these
 * change what the page's media queries resolve to, never a request header.
 * `colorScheme` and `reducedMotion` ride the call's `features` array (the CDP
 * `prefers-color-scheme` / `prefers-reduced-motion` feature names); `print`
 * flips the call's top-level `media` type to print. Every facet is optional; an
 * absent facet (or `print: false`) leaves that media dimension at its real value.
 */
export interface CdpEmulatedMedia {
  readonly colorScheme?: 'light' | 'dark';
  readonly reducedMotion?: 'reduce' | 'no-preference';
  readonly print?: boolean;
}

/**
 * Tab system overrides (Phase F). Two clusters, distinguished by their
 * CDP carrier and their network visibility:
 *
 *   - The UA triple — `userAgent` + `acceptLanguage` + `platform` — travels
 *     as ONE `Network.setUserAgentOverride`. These are the on-the-wire facets:
 *     `userAgent`/`acceptLanguage` set the matching request headers AND the
 *     `navigator.*` properties (F3a).
 *   - The `Emulation.*` cluster — `locale` / `timezoneId` / `emulatedMedia` —
 *     each its own command. These touch NO request header; they only change
 *     what the page's own JS/CSS observes (F3b). `emulatedMedia` is a small
 *     struct so several media dimensions ride one `setEmulatedMedia`.
 *
 * Every field is optional; an absent field leaves that facet at the browser
 * default, a present one pins it.
 */
export interface CdpSystemOverrides {
  readonly userAgent?: string;
  readonly acceptLanguage?: string;
  readonly platform?: string;
  readonly locale?: string;
  readonly timezoneId?: string;
  readonly emulatedMedia?: CdpEmulatedMedia;
}

/**
 * A document-bootstrap script (Phase E,
 * `Page.addScriptToEvaluateOnNewDocument`). `key` is a stable identity for
 * diffing across re-applies; it is NOT the CDP-returned script identifier
 * (the add → identifier → remove lifecycle is an adapter-side concern).
 */
export interface CdpBootstrapScript {
  readonly key: string;
  readonly source: string;
}

/** A `Fetch.enable` URL pattern (Phase D). */
export interface CdpFetchPattern {
  readonly urlPattern: string;
  readonly requestStage?: 'Request' | 'Response';
  readonly resourceType?: string;
}

/**
 * The full standing CDP control state for one tab session — a single value
 * that fully describes the tab's CDP environment. `apply`'ing it reconciles
 * the session to it; re-`apply`'ing it after a (re-)attach replays it.
 *
 * Fields are added as their phase lands (D: `fetchPatterns`; E:
 * `bootstrapScripts`; F: `overrides`). The vocabulary is complete now so
 * the surface is stable across the epic; {@link reconcileTabControl}'s
 * coverage grows per phase.
 */
export interface CdpTabControlState {
  readonly cacheDisabled: boolean;
  readonly networkConditions: CdpNetworkConditions | null;
  readonly overrides: CdpSystemOverrides | null;
  readonly bootstrapScripts: readonly CdpBootstrapScript[];
  readonly fetchPatterns: readonly CdpFetchPattern[];
  /**
   * `Fetch.enable { handleAuthRequests }` (Phase D3). When true, an
   * intercepted request that hits a 401/407 fires a second-stage
   * `Fetch.authRequired` the host answers with `continueWithAuth`. Derived
   * per-tab from "an in-scope rule is auth-capable" — kept narrow so a tab
   * with no auth rule never widens its pause surface to challenges.
   * Meaningful only alongside a non-empty {@link fetchPatterns} set.
   */
  readonly fetchHandleAuthRequests: boolean;
  readonly bypassCsp: boolean;
  /**
   * `Network.setBypassServiceWorker`: the tab’s requests go past the site’s
   * service worker to the network, where a rule can act on them. Page session
   * only.
   */
  readonly bypassServiceWorker: boolean;
}

/**
 * The empty standing state — no control applied. The detach/`forget`
 * baseline, and the default a tab reconciles from on its first `apply`.
 */
export const EMPTY_TAB_CONTROL_STATE: CdpTabControlState = {
  cacheDisabled: false,
  networkConditions: null,
  overrides: null,
  bootstrapScripts: [],
  fetchPatterns: [],
  fetchHandleAuthRequests: false,
  bypassCsp: false,
  bypassServiceWorker: false,
};

/**
 * Project a tab's standing state onto the subset a flattened WORKER child
 * session can run. A worker target carries only the Network/Fetch domains —
 * no Page, no Emulation — so the page-only planes are dropped before the
 * state is fanned to it: the `Emulation.*` locale / timezone / media facets,
 * `Page.setBypassCSP`, and the `Page.addScriptToEvaluateOnNewDocument`
 * bootstrap scripts. Fanning one of those to a worker would reject (the domain
 * is absent), and under the adapter's fail-fast `apply` that rejection aborts
 * the whole batch — silently dropping the worker's OWN `Fetch.enable` and
 * leaving worker-originated requests unintercepted.
 *
 * The Network-domain planes survive: cache, network conditions, the
 * `Fetch.enable` interception patterns + auth flag, and the UA triple
 * (`Network.setUserAgentOverride` — the on-the-wire override). `overrides` is
 * a MIXED plane, so it is split rather than dropped wholesale: the UA facets
 * stay, the `Emulation.*` facets go (see {@link workerOverrides}). OOPIFs are
 * page-like (they keep a Page domain) and are fanned the full state, so only
 * worker children project through here.
 */
export function workerControlState(state: CdpTabControlState): CdpTabControlState {
  return {
    cacheDisabled: state.cacheDisabled,
    networkConditions: state.networkConditions,
    overrides: workerOverrides(state.overrides),
    bootstrapScripts: [],
    fetchPatterns: state.fetchPatterns,
    fetchHandleAuthRequests: state.fetchHandleAuthRequests,
    bypassCsp: false,
    bypassServiceWorker: false,
  };
}

/**
 * Project `overrides` onto its worker-valid facets — the UA triple alone
 * (`Network.setUserAgentOverride`). The `Emulation.*` facets (locale /
 * timezoneId / emulatedMedia) are page-only and dropped. Returns null when no
 * UA facet survives, so the diff sees "no override" rather than an empty struct.
 */
function workerOverrides(overrides: CdpSystemOverrides | null): CdpSystemOverrides | null {
  if (overrides === null) return null;
  const { userAgent, acceptLanguage, platform } = overrides;
  if (userAgent === undefined && acceptLanguage === undefined && platform === undefined) return null;
  return {
    ...(userAgent !== undefined ? { userAgent } : {}),
    ...(acceptLanguage !== undefined ? { acceptLanguage } : {}),
    ...(platform !== undefined ? { platform } : {}),
  };
}

/**
 * The declarative standing-state port. The Phase-C foundation's load-bearing
 * seam: the attach controller `apply`s the derived state after every clean
 * attach and `forget`s it on detach, so replay-on-reattach falls out of the
 * type rather than from bespoke imperative bookkeeping.
 */
export interface CdpTabControlPort {
  /** False when `chrome.debugger` is absent (Firefox / Safari). */
  readonly available: boolean;
  /**
   * Drive the session to `state`. Idempotent: re-applying an unchanged
   * state issues no commands; applying after a `forget` (or a re-attach)
   * replays the whole state from {@link EMPTY_TAB_CONTROL_STATE}.
   */
  apply(target: CdpSessionTarget, state: CdpTabControlState): Promise<void>;
  /**
   * Drop the remembered applied state for a session (on detach), so the
   * next `apply` reconciles from {@link EMPTY_TAB_CONTROL_STATE} — the
   * "nothing imperative survives a detach" guarantee.
   */
  forget(target: CdpSessionTarget): void;
}

// ── reconcile (pure: desired-state diff → primitive commands) ────────────

/**
 * A primitive CDP control command the {@link CdpTabControlPort} adapter
 * executes. {@link reconcileTabControl} produces these from a state diff;
 * the chrome adapter maps each onto `chrome.debugger.sendCommand`. This is
 * internal transport vocabulary, not a public escape hatch — the union is
 * closed and typed, and grows only as phases land.
 */
export type CdpControlCommand =
  | { readonly kind: 'set-cache-disabled'; readonly cacheDisabled: boolean }
  | { readonly kind: 'emulate-network-conditions'; readonly conditions: CdpNetworkConditions }
  | { readonly kind: 'clear-network-conditions' }
  // The UA triple → one `Network.setUserAgentOverride`. `userAgent` is
  // optional here even though CDP requires it: when only `acceptLanguage` /
  // `platform` are pinned the adapter fills in the page's captured real UA
  // (the documented adapter-side stateful exception), so the oracle stays
  // unaware of the real UA. CDP has no clean UA reset, so a flip-to-empty
  // emits `clear-user-agent-override`, which the adapter answers by re-sending
  // that captured real UA.
  | {
      readonly kind: 'set-user-agent-override';
      readonly userAgent?: string;
      readonly acceptLanguage?: string;
      readonly platform?: string;
    }
  | { readonly kind: 'clear-user-agent-override' }
  // The `Emulation.*` facets — one command each. Unlike UA, every facet has a
  // CLEAN CDP reset (the empty-valued `Emulation.*` call restores the host
  // default), so a flip-to-absent emits a plain `clear` with no captured value.
  | { readonly kind: 'set-locale-override'; readonly locale: string }
  | { readonly kind: 'clear-locale-override' }
  | { readonly kind: 'set-timezone-override'; readonly timezoneId: string }
  | { readonly kind: 'clear-timezone-override' }
  | { readonly kind: 'set-emulated-media'; readonly media: CdpEmulatedMedia }
  | { readonly kind: 'clear-emulated-media' }
  | { readonly kind: 'set-bypass-csp'; readonly enabled: boolean }
  | { readonly kind: 'set-bypass-service-worker'; readonly bypass: boolean }
  | {
      readonly kind: 'enable-fetch';
      readonly patterns: readonly CdpFetchPattern[];
      readonly handleAuthRequests: boolean;
    }
  | { readonly kind: 'disable-fetch' }
  | { readonly kind: 'add-bootstrap-script'; readonly key: string; readonly source: string }
  | { readonly kind: 'remove-bootstrap-script'; readonly key: string };

/**
 * Pure diff: the CDP commands that carry a session from `prev` to `next`.
 * Host-neutral — the chrome adapter executes the result. Only a field whose
 * value changed emits a command, so a re-apply of unchanged state is empty
 * and a replay from {@link EMPTY_TAB_CONTROL_STATE} re-issues the whole set.
 *
 * Coverage grows per phase: D added Fetch-enable patterns, E added
 * bootstrap-script add/remove (keyed on the stable `key`; the CDP-returned
 * script-id lifecycle is tracked adapter-side), F3a added the UA-override fan-out
 * and F3b completes the overrides plane with the per-facet `Emulation.*` commands
 * (locale / timezone / media).
 */
export function reconcileTabControl(prev: CdpTabControlState, next: CdpTabControlState): CdpControlCommand[] {
  const commands: CdpControlCommand[] = [];

  if (prev.cacheDisabled !== next.cacheDisabled) {
    commands.push({ kind: 'set-cache-disabled', cacheDisabled: next.cacheDisabled });
  }

  if (!networkConditionsEqual(prev.networkConditions, next.networkConditions)) {
    commands.push(
      next.networkConditions === null
        ? { kind: 'clear-network-conditions' }
        : { kind: 'emulate-network-conditions', conditions: next.networkConditions },
    );
  }

  // System overrides fan out per facet (the `networkConditions` field-by-
  // field style, not one bundled command). The UA triple shares one
  // `set-user-agent-override` (a change to any of `userAgent`/`acceptLanguage`/
  // `platform` re-emits it; all-three-empty emits the clear); the three
  // `Emulation.*` facets each carry their own set/clear. `overridesEqual` spans
  // every facet, so an unchanged re-apply runs none of the four diffs.
  if (!overridesEqual(prev.overrides, next.overrides)) {
    reconcileUserAgentOverride(prev.overrides, next.overrides, commands);
    reconcileLocaleOverride(prev.overrides, next.overrides, commands);
    reconcileTimezoneOverride(prev.overrides, next.overrides, commands);
    reconcileEmulatedMedia(prev.overrides, next.overrides, commands);
  }

  if (prev.bypassCsp !== next.bypassCsp) {
    commands.push({ kind: 'set-bypass-csp', enabled: next.bypassCsp });
  }

  if (prev.bypassServiceWorker !== next.bypassServiceWorker) {
    commands.push({ kind: 'set-bypass-service-worker', bypass: next.bypassServiceWorker });
  }

  // `Fetch.enable` takes the pattern set AND `handleAuthRequests` together,
  // so a change to EITHER re-issues the command wholesale. A non-empty set
  // re-enables with the current patterns + auth flag; an emptied set
  // `disable`s interception entirely (the out-of-scope / no-debug-rule
  // state). An auth-flag flip on an already-empty set is a no-op — there is
  // nothing intercepted for a challenge to fire on.
  const fetchChanged =
    !fetchPatternsEqual(prev.fetchPatterns, next.fetchPatterns) ||
    prev.fetchHandleAuthRequests !== next.fetchHandleAuthRequests;
  if (fetchChanged) {
    if (next.fetchPatterns.length === 0) {
      if (prev.fetchPatterns.length > 0) commands.push({ kind: 'disable-fetch' });
    } else {
      commands.push({
        kind: 'enable-fetch',
        patterns: next.fetchPatterns,
        handleAuthRequests: next.fetchHandleAuthRequests,
      });
    }
  }

  // Bootstrap scripts diff by their stable `key`, NOT the CDP-returned id (the
  // adapter owns that). A dropped or changed key removes; a new or changed key
  // adds. A changed-source key therefore emits remove THEN add — removes are
  // collected before adds — so the adapter retires the old script id before
  // recording the new one. Unchanged keys emit nothing, so a replay from
  // EMPTY_TAB_CONTROL_STATE re-adds the whole set with fresh ids.
  if (prev.bootstrapScripts !== next.bootstrapScripts) {
    const nextByKey = new Map(next.bootstrapScripts.map((script) => [script.key, script]));
    const prevByKey = new Map(prev.bootstrapScripts.map((script) => [script.key, script]));
    for (const script of prev.bootstrapScripts) {
      const replacement = nextByKey.get(script.key);
      if (replacement === undefined || replacement.source !== script.source) {
        commands.push({ kind: 'remove-bootstrap-script', key: script.key });
      }
    }
    for (const script of next.bootstrapScripts) {
      const existing = prevByKey.get(script.key);
      if (existing === undefined || existing.source !== script.source) {
        commands.push({ kind: 'add-bootstrap-script', key: script.key, source: script.source });
      }
    }
  }

  return commands;
}

function fetchPatternsEqual(a: readonly CdpFetchPattern[], b: readonly CdpFetchPattern[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((pattern, i) => {
    const other = b[i];
    return (
      pattern.urlPattern === other.urlPattern &&
      pattern.requestStage === other.requestStage &&
      pattern.resourceType === other.resourceType
    );
  });
}

function networkConditionsEqual(a: CdpNetworkConditions | null, b: CdpNetworkConditions | null): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  return (
    a.offline === b.offline &&
    a.latencyMs === b.latencyMs &&
    a.downloadThroughputBps === b.downloadThroughputBps &&
    a.uploadThroughputBps === b.uploadThroughputBps
  );
}

function overridesEqual(a: CdpSystemOverrides | null, b: CdpSystemOverrides | null): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  return (
    a.userAgent === b.userAgent &&
    a.acceptLanguage === b.acceptLanguage &&
    a.platform === b.platform &&
    a.locale === b.locale &&
    a.timezoneId === b.timezoneId &&
    emulatedMediaEqual(a.emulatedMedia, b.emulatedMedia)
  );
}

function emulatedMediaEqual(a: CdpEmulatedMedia | undefined, b: CdpEmulatedMedia | undefined): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  return a.colorScheme === b.colorScheme && a.reducedMotion === b.reducedMotion && a.print === b.print;
}

/**
 * Diff the UA triple (`userAgent`/`acceptLanguage`/`platform`) and push the one
 * command that carries it. The three share a single `Network.setUserAgentOverride`,
 * so a change to ANY re-emits the whole set. When all three become absent the
 * triple is cleared — but CDP keeps the override live until the real UA is
 * re-sent, so this emits `clear-user-agent-override` and leaves the captured-UA
 * restore to the adapter. Only present facets ride the set command; an absent
 * `userAgent` is filled adapter-side from the captured real UA.
 */
function reconcileUserAgentOverride(
  prev: CdpSystemOverrides | null,
  next: CdpSystemOverrides | null,
  commands: CdpControlCommand[],
): void {
  const nextUserAgent = next?.userAgent;
  const nextAcceptLanguage = next?.acceptLanguage;
  const nextPlatform = next?.platform;
  if (
    prev?.userAgent === nextUserAgent &&
    prev?.acceptLanguage === nextAcceptLanguage &&
    prev?.platform === nextPlatform
  ) {
    return;
  }
  if (nextUserAgent === undefined && nextAcceptLanguage === undefined && nextPlatform === undefined) {
    commands.push({ kind: 'clear-user-agent-override' });
    return;
  }
  commands.push({
    kind: 'set-user-agent-override',
    ...(nextUserAgent !== undefined ? { userAgent: nextUserAgent } : {}),
    ...(nextAcceptLanguage !== undefined ? { acceptLanguage: nextAcceptLanguage } : {}),
    ...(nextPlatform !== undefined ? { platform: nextPlatform } : {}),
  });
}

/**
 * Diff the `locale` facet → `Emulation.setLocaleOverride`. A present locale pins
 * it; an absent one clears (the adapter sends the empty-locale reset that
 * restores the host default). Unchanged ⇒ no command.
 */
function reconcileLocaleOverride(
  prev: CdpSystemOverrides | null,
  next: CdpSystemOverrides | null,
  commands: CdpControlCommand[],
): void {
  if (prev?.locale === next?.locale) return;
  commands.push(
    next?.locale !== undefined
      ? { kind: 'set-locale-override', locale: next.locale }
      : { kind: 'clear-locale-override' },
  );
}

/**
 * Diff the `timezoneId` facet → `Emulation.setTimezoneOverride`. A present zone
 * pins it; an absent one clears (the empty-timezone reset). Unchanged ⇒ no command.
 */
function reconcileTimezoneOverride(
  prev: CdpSystemOverrides | null,
  next: CdpSystemOverrides | null,
  commands: CdpControlCommand[],
): void {
  if (prev?.timezoneId === next?.timezoneId) return;
  commands.push(
    next?.timezoneId !== undefined
      ? { kind: 'set-timezone-override', timezoneId: next.timezoneId }
      : { kind: 'clear-timezone-override' },
  );
}

/**
 * Diff the `emulatedMedia` facet → `Emulation.setEmulatedMedia`. A present struct
 * pins the media state wholesale (the call replaces the active set, so a partial
 * struct change re-sends the full desired state); an absent struct clears (the
 * empty-media reset). Unchanged (structural) ⇒ no command.
 */
function reconcileEmulatedMedia(
  prev: CdpSystemOverrides | null,
  next: CdpSystemOverrides | null,
  commands: CdpControlCommand[],
): void {
  if (emulatedMediaEqual(prev?.emulatedMedia, next?.emulatedMedia)) return;
  commands.push(
    next?.emulatedMedia !== undefined
      ? { kind: 'set-emulated-media', media: next.emulatedMedia }
      : { kind: 'clear-emulated-media' },
  );
}

// ── per-request reactions (imperative, never replayed) ───────────────────

/** A CDP header entry — `{name, value}`, used by fulfill / continue. */
export interface CdpHeaderEntry {
  readonly name: string;
  readonly value: string;
}

/**
 * Body text + its encoding flag — the shape both body reads return. The
 * observation-plane read (`Network.getResponseBody`, served only for a
 * finished request) and the control-plane read (`Fetch.getResponseBody`, on a
 * request paused at the Fetch Response stage — {@link
 * CdpRequestControlPort.getResponseBody}) share it; the two differ in domain
 * and id space, not in result shape.
 */
export interface CdpResponseBody {
  readonly body: string;
  readonly base64Encoded: boolean;
}

/**
 * The outgoing request body text for a request paused at the Fetch Request
 * stage (`Fetch.getRequestPostData`). Unlike {@link CdpResponseBody} there is
 * NO `base64Encoded` flag — the result is the body string returned verbatim;
 * the read rejects on a non-text / unsupported-encoding body rather than
 * base64-wrapping it. The input a dynamic `request-body` transform runs over
 * when the body is too large to ride inline on the pause (D2b-2c).
 */
export interface CdpRequestPostData {
  readonly postData: string;
}

/** `Fetch.fulfillRequest` params. `body` is base64-encoded (CDP's `body`). */
export interface CdpFulfillResponse {
  readonly requestId: string;
  readonly responseCode: number;
  readonly responseHeaders?: readonly CdpHeaderEntry[];
  readonly body?: string;
  readonly responsePhrase?: string;
}

/** `Fetch.continueRequest` params. `postData` is base64-encoded. */
export interface CdpContinueRequest {
  readonly requestId: string;
  readonly url?: string;
  readonly method?: string;
  readonly postData?: string;
  readonly headers?: readonly CdpHeaderEntry[];
  readonly interceptResponse?: boolean;
}

/**
 * `Fetch.continueResponse` params. The release answer for a Response-stage
 * pause whose rule no longer matches (changed mid-flight, or a response-stage
 * condition that failed) — the real reply flows to the page untouched. Body
 * substitution always goes through {@link CdpFulfillResponse} instead, so this
 * carries only the interception handle.
 */
export interface CdpContinueResponse {
  readonly requestId: string;
}

/**
 * `Fetch.getResponseBody` params — the real reply's body for a request paused
 * at the Fetch Response stage. `requestId` is the live FETCH INTERCEPTION id
 * (the same key fulfill / continueResponse use), NOT the network id the
 * observation-plane `Network.getResponseBody` takes; this is a control-plane
 * read on a paused request, a different domain and id space.
 */
export interface CdpGetResponseBody {
  readonly requestId: string;
}

/**
 * `Fetch.getRequestPostData` params — the outgoing body for a request paused at
 * the Fetch Request stage. `requestId` is the live FETCH INTERCEPTION id (the
 * same key continue / fulfill use). The request-side mirror of {@link
 * CdpGetResponseBody}: a control-plane read on a paused request, not the
 * observation-plane network-id read.
 */
export interface CdpGetRequestPostData {
  readonly requestId: string;
}

/** `Fetch.continueWithAuth`'s `authChallengeResponse` variants. */
export type CdpAuthChallengeResponse =
  | { readonly response: 'Default' }
  | { readonly response: 'CancelAuth' }
  | { readonly response: 'ProvideCredentials'; readonly username: string; readonly password: string };

/** `Fetch.continueWithAuth` params. */
export interface CdpContinueWithAuth {
  readonly requestId: string;
  readonly authChallengeResponse: CdpAuthChallengeResponse;
}

/**
 * The imperative per-paused-request port. Wired in Phase D as the output
 * edge of the `Fetch.requestPaused` loop. Its reactions are tied to a live
 * `requestId` and are never replayed.
 */
export interface CdpRequestControlPort {
  /** False when `chrome.debugger` is absent (Firefox / Safari). */
  readonly available: boolean;
  fulfill(target: CdpSessionTarget, response: CdpFulfillResponse): Promise<void>;
  continueRequest(target: CdpSessionTarget, request: CdpContinueRequest): Promise<void>;
  /** Release a Response-stage pause unmodified (the no-longer-matches path). */
  continueResponse(target: CdpSessionTarget, request: CdpContinueResponse): Promise<void>;
  continueWithAuth(target: CdpSessionTarget, request: CdpContinueWithAuth): Promise<void>;
  /**
   * Read the real reply's body for a request paused at the Response stage
   * (`Fetch.getResponseBody`) — the input a `network`+dynamic transform runs
   * over (D2b-2b). Returns the raw `{body, base64Encoded}`; the caller decodes.
   * Rejects when the body is unreadable (request gone / evicted) — the caller
   * then releases the reply untouched.
   */
  getResponseBody(target: CdpSessionTarget, request: CdpGetResponseBody): Promise<CdpResponseBody>;
  /**
   * Read the outgoing request body for a request paused at the Request stage
   * (`Fetch.getRequestPostData`) — the input a dynamic `request-body` transform
   * runs over when the body is too large to ride inline on the pause (D2b-2c).
   * Returns the raw `{postData}` (plain text, no base64). Rejects when the body
   * is unreadable (request gone / unsupported encoding) — the caller then
   * releases the request with its original body untouched, no fire.
   */
  getRequestPostData(target: CdpSessionTarget, request: CdpGetRequestPostData): Promise<CdpRequestPostData>;
}
