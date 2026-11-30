/**
 * Daemon-wide Host/Origin admission matrix (Phase 3, the daemon plan §3):
 * one table declaring, per route on the composed bind, which Origins
 * and Hosts are accepted. Generalizes the `/mcp` posture (any Origin ⇒
 * 403, verified live in the MCP epic) to every route instead of leaving
 * each handler to invent its own:
 *
 *   - `/healthz`     — open. Liveness probes carry arbitrary headers.
 *   - `/metrics`     — native processes only (the handler adds the
 *                      bearer-token gate); any Origin ⇒ reject, same
 *                      posture as `/mcp`.
 *   - WS upgrade     — non-browser clients (no Origin), browser-extension
 *                      origins (the extension SW dials with its own
 *                      `chrome-extension://` origin — pinned to our
 *                      published Chromium ids; Gecko/Safari UUID origins
 *                      pass on scheme), and the daemon's own served
 *                      origin (the Phase 4 web app's tabs). Any other
 *                      browser origin is a drive-by page.
 *   - `/pair/*`      — no Origin (top-level navigations, curl), the
 *                      own served origin (the confirm form's same-origin
 *                      POST carries one), or a browser-extension origin
 *                      (the extension's in-app code entry POSTs the
 *                      JSON confirm from its own page — the client
 *                      sign-in plan F0-a). Any other browser origin is
 *                      a forged confirm.
 *   - the OAuth plane (the client sign-in plan §14.2) — the daemon's
 *                      authorization server for its own person sign-in:
 *                      the metadata document, the device start, the
 *                      token endpoint and the revoke route admit the
 *                      extension's page fetch and native processes with
 *                      no Origin (`own-or-extension`); the authorize
 *                      entry, the verify page and the consent page are
 *                      navigations (`own`); the decision routes are the
 *                      SPA's bearer POST or the page's own form (`own`),
 *                      where a 401 is a refused credential like
 *                      `/auth/password/login`. The token endpoint's
 *                      guesses (`invalid_grant` on an unknown code or
 *                      device code) share a 400 with malformed input,
 *                      so the handler reports them through admission's
 *                      `recordFailure` instead of a status.
 *   - `/nm/bootstrap` — native processes only (the shipped NM host);
 *                      any Origin ⇒ reject, and the handler itself
 *                      refuses non-loopback peers. A 403 (refused
 *                      identity chain) counts as a brute-force failure.
 *   - `/mcp`         — native processes only; any Origin ⇒ reject
 *                      (pinned in the MCP epic, don't re-open).
 *   - `/auth/oidc/*` — active only when SSO is configured. Top-level
 *                      navigations (start, the IdP's callback redirect)
 *                      carry no Origin; the SPA's claim POST carries the
 *                      own served origin. Foreign browser origins are
 *                      forged logins. Claim-code guesses (404) feed the
 *                      brute-force limiter.
 *   - `/auth/password/*` — active only when password login is composed
 *                      (no OIDC provider configured). The SPA's login
 *                      POST carries the own served origin; no Origin is
 *                      a native caller (curl). A refused credential
 *                      (401) feeds the brute-force limiter.
 *   - the three meta routes (`/auth/oidc/meta`, `/auth/setup/meta`,
 *                      `/auth/password/meta`) — the server's public
 *                      sign-in posture, the same truth its device page
 *                      renders to any browser: the served tab reads
 *                      them same-origin, and the extension's wizard
 *                      step reads them page-side from its own origin
 *                      (the client sign-in plan §7 — under the `own`
 *                      posture the step would read every server as
 *                      no-login); native clients carry no Origin. A
 *                      meta read reveals no secret and guesses nothing,
 *                      so nothing counts. Claimed ahead of the three
 *                      prefixes, on every composition.
 *   - `/auth/setup/*` — the server claim, active on EVERY deployment
 *                      (an SSO daemon answers `unclaimed: false` rather
 *                      than falling through to the SPA). Same origin
 *                      posture as the password routes; the uniform
 *                      state refusal (403) feeds the limiter, while a
 *                      malformed-input 400 deliberately does not.
 *   - `/public/*`    — the anonymous public snapshot plane (the
 *                      access-foundation plan §8 F5b): top-level
 *                      navigations to a shared link carry no Origin;
 *                      the viewer's payload fetch carries the own
 *                      served origin. A 404 is a workspace-id guess
 *                      and feeds the limiter. Reserved whether or not
 *                      `publicWorkspaces` is on — the route owner
 *                      answers 404 when it is off (dark, not deleted).
 *   - web (Phase 4a) — when the daemon serves the web bundle, every
 *                      path not claimed above is the static front door:
 *                      top-level navigations (no Origin) and the own
 *                      served origin's fetches pass; foreign browser
 *                      origins are drive-by pages.
 *   - everything else — with no web bundle configured there is no
 *                      legitimate browser caller; reject browser
 *                      origins, let the 400 fallback answer the rest.
 *
 * The Host side guards the browser-facing routes against DNS rebinding
 * (a hostname an attacker controls resolving to the daemon's address):
 * IP literals, `localhost`, and mDNS `*.local` names are always
 * acceptable — rebinding needs a real DNS name — and anything else
 * (a reverse-proxy domain, an intranet hostname) must be declared in
 * the config's allowed-hosts list.
 *
 * Pure evaluation over {@link AdmissionRequestFacts} — no `node:http`
 * types, so the matrix is unit-testable without sockets. The
 * enforcement seam (peer resolution, 403/429 responses, failure
 * counting) lives in `admission-control.ts`.
 */

import { isIP } from 'node:net';
import { CHROMIUM_EXTENSION_IDS, MCP_HTTP_PATH, PUBLIC_WORKSPACE_PATH_PREFIX } from '@openheaders/core/protocol';
import { NM_BOOTSTRAP_PATH } from './nm/nm-bootstrap-http';

/** The header facts admission is decided on, extracted from one request. */
export interface AdmissionRequestFacts {
  /** True for a WebSocket upgrade request. */
  readonly upgrade: boolean;
  /** URL path with the query string stripped. */
  readonly path: string;
  /** Raw `Origin` header, if the client sent one. */
  readonly origin: string | undefined;
  /** Raw `Host` header, if the client sent one. */
  readonly host: string | undefined;
}

export type AdmissionRoute =
  | 'healthz'
  | 'metrics'
  | 'ws-upgrade'
  | 'pairing'
  | 'oauth-metadata'
  | 'oauth-authorize'
  | 'oauth-device-start'
  | 'oauth-decision'
  | 'oauth-token'
  | 'oauth-revoke'
  | 'nm'
  | 'mcp'
  | 'auth-meta'
  | 'oidc'
  | 'password'
  | 'setup'
  | 'public'
  | 'oauth-callback'
  | 'web'
  | 'default';

/** Matrix-wide switches derived from the daemon's composition, not per-request facts. */
export interface AdmissionMatrixOptions {
  /** The daemon serves the web bundle — unclaimed paths are the browser-facing `web` route. */
  readonly webEnabled?: boolean;
  /** SSO is configured — `/auth/oidc/*` takes the `oidc` posture. */
  readonly oidcEnabled?: boolean;
  /** Password login is composed (no OIDC) — `/auth/password/*` takes the `password` posture. */
  readonly passwordEnabled?: boolean;
}

export type OriginPosture =
  /** Any Origin (or none) is acceptable. */
  | 'any'
  /** Any Origin header at all ⇒ reject — native-process clients only. */
  | 'non-browser'
  /** No Origin, a browser-extension origin, or the daemon's own served origin. */
  | 'own-or-extension'
  /** No Origin or the daemon's own served origin. */
  | 'own';

export type HostPosture =
  /** Any Host (or none). */
  | 'any'
  /** IP literal, `localhost`, `*.local`, or a configured allowed host. */
  | 'known';

export interface RoutePosture {
  readonly route: AdmissionRoute;
  readonly origin: OriginPosture;
  readonly host: HostPosture;
  /** Blocked peers get 429 / upgrade-refused on this route. */
  readonly rateLimited: boolean;
  /** Response statuses recorded as brute-force failures on this route. */
  readonly failureStatuses: readonly number[];
}

const PAIRING_PATH_PREFIX = '/pair/';
const OAUTH_METADATA_PATH = '/.well-known/oauth-authorization-server';
const OAUTH_PATH_PREFIX = '/auth/oauth/';
const OAUTH_DEVICE_START_PATH = '/auth/oauth/device';
const OAUTH_TOKEN_PATH = '/auth/oauth/token';
const OAUTH_REVOKE_PATH = '/auth/oauth/revoke';
const OAUTH_DECISION_ROUTE = /^\/auth\/oauth\/authorize\/[^/]+\/(approve|deny)$/;
const AUTH_META_PATHS: readonly string[] = ['/auth/oidc/meta', '/auth/setup/meta', '/auth/password/meta'];
const OIDC_PATH_PREFIX = '/auth/oidc/';
const PASSWORD_PATH_PREFIX = '/auth/password/';
const SETUP_PATH_PREFIX = '/auth/setup/';
const OAUTH_CALLBACK_PATH = '/oauth/callback';
const HEALTHZ_PATH = '/healthz';
const METRICS_PATH = '/metrics';

const ROUTE_POSTURES: Record<AdmissionRoute, RoutePosture> = {
  healthz: { route: 'healthz', origin: 'any', host: 'any', rateLimited: false, failureStatuses: [] },
  // Token-gated like /mcp: native consumers only (the CLI, a scraper),
  // and a 401 is a token guess.
  metrics: { route: 'metrics', origin: 'non-browser', host: 'any', rateLimited: true, failureStatuses: [401] },
  // HELLO auth failures are counted through the WS gate's own hook, not
  // an HTTP status — the upgrade has already happened by the time the
  // token is evaluated.
  'ws-upgrade': {
    route: 'ws-upgrade',
    origin: 'own-or-extension',
    host: 'known',
    rateLimited: true,
    failureStatuses: [],
  },
  // 404 = a pairing-code guess. 410 (expired/consumed) is a legitimate
  // user racing the 5-minute window, not an attack signal. Extension
  // origins are admitted like the WS upgrade: the wizard's code entry
  // is a page-side POST from the extension's own origin.
  pairing: {
    route: 'pairing',
    origin: 'own-or-extension',
    host: 'known',
    rateLimited: true,
    failureStatuses: [404],
  },
  // RFC 8414 metadata — public facts every client reads first; no
  // secret, no guess, served on every deployment.
  'oauth-metadata': {
    route: 'oauth-metadata',
    origin: 'own-or-extension',
    host: 'any',
    rateLimited: true,
    failureStatuses: [],
  },
  // The authorize entry, the verify page and the consent page are
  // top-level navigations; a malformed request is a 400 page, not a
  // guess; the user code's misses draw the service's global budget.
  'oauth-authorize': {
    route: 'oauth-authorize',
    origin: 'own',
    host: 'known',
    rateLimited: true,
    failureStatuses: [],
  },
  // The device grant's start: the extension's page or a native
  // process; bounded by the service's caps, never a guess.
  'oauth-device-start': {
    route: 'oauth-device-start',
    origin: 'own-or-extension',
    host: 'known',
    rateLimited: true,
    failureStatuses: [],
  },
  // The decision: 401 = a refused credential on the page's form or a
  // refused bearer from the SPA — uniform, so every guess counts.
  'oauth-decision': {
    route: 'oauth-decision',
    origin: 'own',
    host: 'known',
    rateLimited: true,
    failureStatuses: [401],
  },
  // The token endpoint: a guess at a code or a device code is an
  // `invalid_grant` the handler reports through `recordFailure` — a
  // 400 alone is also malformed input, which must not count.
  'oauth-token': {
    route: 'oauth-token',
    origin: 'own-or-extension',
    host: 'known',
    rateLimited: true,
    failureStatuses: [],
  },
  // RFC 7009: 200 whatever the outcome — nothing to count.
  'oauth-revoke': {
    route: 'oauth-revoke',
    origin: 'own-or-extension',
    host: 'known',
    rateLimited: true,
    failureStatuses: [],
  },
  // The NM host is a native process (no Origin, loopback by
  // construction — the handler re-checks the peer address). A 403 is a
  // refused identity chain: a local process probing for a token.
  nm: { route: 'nm', origin: 'non-browser', host: 'any', rateLimited: true, failureStatuses: [403] },
  mcp: { route: 'mcp', origin: 'non-browser', host: 'any', rateLimited: true, failureStatuses: [401] },
  // The public sign-in posture the extension's wizard step reads from
  // its own page (the client sign-in plan §7) — no secret, no guess.
  'auth-meta': {
    route: 'auth-meta',
    origin: 'own-or-extension',
    host: 'known',
    rateLimited: true,
    failureStatuses: [],
  },
  // 404 = a claim-code guess (the one-shot code the callback redirect
  // hands the SPA). Redirect-shaped failures (bad state, refused login)
  // are 302s into the SPA's error fragment, not attack statuses.
  oidc: { route: 'oidc', origin: 'own', host: 'known', rateLimited: true, failureStatuses: [404] },
  // 401 = a refused credential — uniform whatever the cause (unknown
  // email, no password set, wrong password), so every guess counts.
  password: { route: 'password', origin: 'own', host: 'known', rateLimited: true, failureStatuses: [401] },
  // 403 = the claim's uniform state refusal (already claimed, wrong
  // setup code, an SSO server): every guess at the code counts. A 400
  // is the caller's own malformed input — it turns on nothing the
  // server knows, and counting it would let a typo lock an operator
  // out of claiming their own box.
  setup: { route: 'setup', origin: 'own', host: 'known', rateLimited: true, failureStatuses: [403] },
  // The anonymous public snapshot plane (the access-foundation plan §8
  // F5b) — reserved unconditionally so `/public/*` never falls through
  // to the SPA fallback. Browser posture like `web`; a 404 is a
  // workspace-id guess (enumeration probing) and feeds the limiter,
  // same reasoning as pairing-code 404s — an unpublished link answers
  // one honest 404, a scanner sweeping ids gets throttled.
  public: { route: 'public', origin: 'own', host: 'known', rateLimited: true, failureStatuses: [404] },
  // The OAuth loopback callback — a top-level browser navigation (no
  // Origin) landing on the loopback literal after a provider login; the
  // route itself refuses off-device peers and answers a stale hit 404,
  // and a 404 is a scan of a one-shot path, not a credential guess.
  'oauth-callback': { route: 'oauth-callback', origin: 'any', host: 'known', rateLimited: true, failureStatuses: [] },
  // Static misses are ordinary navigation noise, not auth signals — no
  // failure statuses; the rate limit still holds the front door against
  // peers already blocked for real failures elsewhere.
  web: { route: 'web', origin: 'own', host: 'known', rateLimited: true, failureStatuses: [] },
  default: { route: 'default', origin: 'non-browser', host: 'any', rateLimited: false, failureStatuses: [] },
};

export function routePostureFor(facts: AdmissionRequestFacts, options: AdmissionMatrixOptions = {}): RoutePosture {
  if (facts.upgrade) return ROUTE_POSTURES['ws-upgrade'];
  if (facts.path === HEALTHZ_PATH) return ROUTE_POSTURES.healthz;
  if (facts.path === METRICS_PATH) return ROUTE_POSTURES.metrics;
  if (facts.path.startsWith(PAIRING_PATH_PREFIX)) return ROUTE_POSTURES.pairing;
  if (facts.path === OAUTH_METADATA_PATH) return ROUTE_POSTURES['oauth-metadata'];
  if (facts.path.startsWith(OAUTH_PATH_PREFIX)) {
    if (facts.path === OAUTH_DEVICE_START_PATH) return ROUTE_POSTURES['oauth-device-start'];
    if (facts.path === OAUTH_TOKEN_PATH) return ROUTE_POSTURES['oauth-token'];
    if (facts.path === OAUTH_REVOKE_PATH) return ROUTE_POSTURES['oauth-revoke'];
    if (OAUTH_DECISION_ROUTE.test(facts.path)) return ROUTE_POSTURES['oauth-decision'];
    return ROUTE_POSTURES['oauth-authorize'];
  }
  if (facts.path === NM_BOOTSTRAP_PATH) return ROUTE_POSTURES.nm;
  if (facts.path === MCP_HTTP_PATH || facts.path === `${MCP_HTTP_PATH}/`) return ROUTE_POSTURES.mcp;
  if (AUTH_META_PATHS.includes(facts.path)) return ROUTE_POSTURES['auth-meta'];
  if (options.oidcEnabled && facts.path.startsWith(OIDC_PATH_PREFIX)) return ROUTE_POSTURES.oidc;
  if (options.passwordEnabled && facts.path.startsWith(PASSWORD_PATH_PREFIX)) return ROUTE_POSTURES.password;
  if (facts.path.startsWith(SETUP_PATH_PREFIX)) return ROUTE_POSTURES.setup;
  if (facts.path.startsWith(PUBLIC_WORKSPACE_PATH_PREFIX)) return ROUTE_POSTURES.public;
  if (facts.path === OAUTH_CALLBACK_PATH) return ROUTE_POSTURES['oauth-callback'];
  return options.webEnabled ? ROUTE_POSTURES.web : ROUTE_POSTURES.default;
}

export type AdmissionRejectReason = 'origin-forbidden' | 'host-forbidden';

export type AdmissionVerdict =
  | { readonly ok: true; readonly posture: RoutePosture }
  | { readonly ok: false; readonly posture: RoutePosture; readonly reason: AdmissionRejectReason };

/**
 * Origin schemes browsers mint for extension contexts — legitimate WS
 * dialers. Chromium derives the origin host verbatim from the stable
 * extension id, so `chrome-extension:` origins are additionally pinned
 * to our published ids (the chrome manifest's `key` keeps even unpacked
 * dev builds on the store id). Gecko and Safari mint per-install random
 * UUID origins that no id can be derived from, so those schemes stay
 * scheme-only — the mandatory token gate is the barrier there.
 */
const EXTENSION_ORIGIN_SCHEMES: readonly string[] = ['chrome-extension:', 'moz-extension:', 'safari-web-extension:'];

const PINNED_EXTENSION_SCHEME = 'chrome-extension:';

/** Case-fold and elide the schemes' default ports so `https://h` matches `Host: h:443`. */
function normalizeHostPort(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/:(443|80)$/, '');
}

/**
 * Does the Origin name the same host the request was addressed to —
 * i.e. is this the daemon's own served origin? Compared against the
 * `Host` header because the daemon doesn't know its external names
 * (a reverse proxy or LAN IP decides them); a forged Origin that
 * matches Host is same-origin by definition, which is the property
 * being enforced.
 */
function isOwnServedOrigin(origin: string, hostHeader: string | undefined): boolean {
  if (!hostHeader) return false;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  return normalizeHostPort(parsed.host) === normalizeHostPort(hostHeader);
}

export function isExtensionOrigin(origin: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (!EXTENSION_ORIGIN_SCHEMES.includes(parsed.protocol)) return false;
  if (parsed.protocol === PINNED_EXTENSION_SCHEME) return CHROMIUM_EXTENSION_IDS.includes(parsed.hostname);
  return true;
}

function originAccepted(posture: OriginPosture, facts: AdmissionRequestFacts): boolean {
  if (posture === 'any') return true;
  if (facts.origin === undefined) return true;
  if (posture === 'non-browser') return false;
  if (posture === 'own-or-extension' && isExtensionOrigin(facts.origin)) return true;
  return isOwnServedOrigin(facts.origin, facts.host);
}

/**
 * Is this Host one the daemon can be legitimately addressed as? IP
 * literals and `localhost` can't be rebound; `*.local` is mDNS (LAN
 * discovery, same property); anything else must be declared.
 */
export function isKnownHost(hostHeader: string | undefined, allowedHosts: readonly string[]): boolean {
  if (!hostHeader) return false;
  let hostname: string;
  try {
    // Parse via URL so `host:port` and bracketed IPv6 split correctly.
    hostname = new URL(`http://${hostHeader}`).hostname;
  } catch {
    return false;
  }
  if (isIP(hostname.replace(/^\[|\]$/g, '')) !== 0) return true;
  if (hostname === 'localhost' || hostname.endsWith('.local')) return true;
  return allowedHosts.some((allowed) => allowed.toLowerCase() === hostname);
}

function hostAccepted(posture: HostPosture, facts: AdmissionRequestFacts, allowedHosts: readonly string[]): boolean {
  if (posture === 'any') return true;
  return isKnownHost(facts.host, allowedHosts);
}

export function evaluateAdmission(
  facts: AdmissionRequestFacts,
  allowedHosts: readonly string[],
  options: AdmissionMatrixOptions = {},
): AdmissionVerdict {
  const posture = routePostureFor(facts, options);
  if (!originAccepted(posture.origin, facts)) return { ok: false, posture, reason: 'origin-forbidden' };
  if (!hostAccepted(posture.host, facts, allowedHosts)) return { ok: false, posture, reason: 'host-forbidden' };
  return { ok: true, posture };
}
