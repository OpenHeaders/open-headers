/**
 * OAuth 2.0 flow runner — SW-side orchestration that kicks off the
 * user-visible authorization flow, exchanges the code at the token
 * endpoint, and persists the result through `oauth-token-store.ts`.
 *
 * Split from the token store so the runner is testable in isolation:
 *   • the token store owns `chrome.storage.local` + `withLock`;
 *   • the runner owns `chrome.identity.launchWebAuthFlow` + `fetch`.
 *
 * Five flows implemented:
 *   • Authorization Code (± PKCE) (`launchAuthorizationCodeFlow` —
 *     PKCE by default; `grantType: 'authorization-code'` omits the
 *     challenge/verifier pair for plain RFC 6749 §4.1 providers)
 *   • Client Credentials          (`performClientCredentialsFlow`)
 *   • Password Credentials        (`performPasswordCredentialsFlow`)
 *   • JWT Bearer (RFC 7523 §2.1)  (`performJwtBearerFlow`)
 *   • Refresh Token               (`performRefresh`)
 *
 * A config on an assertion client authentication (`private-key-jwt` /
 * `client-secret-jwt`) mints its client assertion per token POST
 * before the body builds — the oracle flows' twin.
 *
 * Every flow but the authorization code's is also run by the host to
 * renew a token ({@link refreshCredential}), so its caller says who
 * asked (`source`): a person who pressed, or the host on its own.
 *
 * The Device Authorization Grant has no twin here: the oracle's
 * `oauth-device.ts` runs it over the browser transport (its poll is a
 * timer + fetches, both SW-resident), so `handlers/oauth.ts` calls the
 * oracle directly.
 */

import {
  boundDpopKeyOf,
  buildAuthorizationCodeTokenBody,
  buildAuthorizationUrl,
  buildClientAuthHeader,
  buildClientCredentialsTokenBody,
  buildJwtBearerTokenBody,
  buildPasswordCredentialsTokenBody,
  buildRefreshTokenBody,
  computeCodeChallenge,
  DPOP_HEADER,
  dpopAlgorithmOf,
  findOAuth2Preset,
  generateCodeVerifier,
  generateDpopKey,
  isDpopNonceChallengeFromTokenEndpoint,
  mintClientAssertion,
  mintDpopProof,
  mintGrantAssertion,
  nonBodyExtraParams,
  type OAuth2DpopKey,
  type OAuth2TokenBundle,
  parseAuthorizationRedirect,
  parseTokenResponse,
  usesDpop,
  usesPkce,
} from '@openheaders/core/oauth';
import type { OAuth2Auth } from '@openheaders/core/types';
import { appendQueryParams } from '@openheaders/core/utils';
import { getTokenBundle, putTokenBundle } from '@openheaders/oracle/entity/oauth-token-store';
import { dpopNonceFor, rememberDpopNonce } from '@openheaders/oracle/live/request-exec/dpop-nonces';
import { bindDpopKey } from '@openheaders/oracle/live/request-exec/oauth-exchange';
import type { LocalWriteSource } from '@openheaders/oracle/sync/write-source';
import { identity } from '@utils/browser-api';
import { logger } from '@utils/logger';
import { withHostAccess } from '@/shared/fetch/with-host-access';
// `workspaceId?` threads the editing-scope workspace through the
// browser-mediated OAuth flow so a diverged tab's authorize lands the
// resulting bundle in its own workspace's oracle (MWPT-FULL § 8.3.10).
import { withRefreshRateLimit } from './refresh-scheduler';

export class OAuth2FlowError extends Error {
  readonly step: string;
  constructor(step: string, message: string) {
    super(message);
    this.name = 'OAuth2FlowError';
    this.step = step;
  }
}

// ── Runtime helpers ───────────────────────────────────────────────

const RANDOM_SOURCE = (n: number): Uint8Array => {
  const buf = new Uint8Array(n);
  crypto.getRandomValues(buf);
  return buf;
};

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  // Copy into a dedicated ArrayBuffer so the WebCrypto type guard is
  // happy (Uint8Array<ArrayBufferLike> isn't assignable to ArrayBuffer
  // under strict DOM typings).
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return new Uint8Array(digest);
}

/**
 * Return the canonical redirect URI chrome will intercept. The
 * trailing slash matters — Chrome's launchWebAuthFlow redirects back
 * to `https://<extension-id>.chromiumapp.org/` (with the slash) and
 * rejects prefixed paths. Most providers normalize to include or omit
 * the slash consistently.
 */
export function getOAuthRedirectUri(): string {
  const url = identity.getRedirectURL('');
  // `getRedirectURL('')` already includes the trailing slash; keep it.
  return url;
}

// ── Authorization Code + PKCE ─────────────────────────────────────

export interface AuthorizationCodeResult {
  bundle: OAuth2TokenBundle;
  /** The redirect URI the flow used — echoed back so the UI can display it. */
  redirectUri: string;
}

/**
 * Run the full Authorization Code + PKCE flow for `config` and
 * persist the resulting token bundle under `config.credentialRef`.
 * Returns the bundle so UI surfaces can show "connected" state
 * immediately without a follow-up read.
 */
export async function launchAuthorizationCodeFlow(
  config: OAuth2Auth,
  workspaceId?: string,
): Promise<AuthorizationCodeResult> {
  if (config.flow !== 'authorization-code-pkce') {
    throw new OAuth2FlowError(
      'precondition',
      `launchAuthorizationCodeFlow requires flow=authorization-code-pkce, got ${config.flow}`,
    );
  }
  if (!identity.isAvailable()) {
    throw new OAuth2FlowError('precondition', 'chrome.identity is not available in this browser build');
  }

  const redirectUri = getOAuthRedirectUri();
  const state = base64UrlRandom(RANDOM_SOURCE(16));
  // Plain authorization-code (grantType: 'authorization-code') skips
  // the PKCE pair on both legs; the exchange is otherwise identical.
  const withPkce = usesPkce(config);
  const codeVerifier = withPkce ? generateCodeVerifier(RANDOM_SOURCE) : undefined;
  const codeChallenge = codeVerifier !== undefined ? await computeCodeChallenge(codeVerifier, sha256) : undefined;
  const preset = findOAuth2Preset(config.providerPresetId);

  const authUrl = buildAuthorizationUrl({
    config,
    redirectUri,
    state,
    codeChallenge,
    presetExtras: preset?.extraAuthParams ?? [],
  });

  logger.info('OAuthFlow', `Launching auth flow for ${config.credentialRef}`);

  const responseUrl = await identity.launchWebAuthFlow({ url: authUrl, interactive: true }).catch((err: Error) => {
    throw new OAuth2FlowError('authorize', `Authorization window closed without completing: ${err.message}`);
  });
  if (!responseUrl) {
    throw new OAuth2FlowError('authorize', 'Authorization flow cancelled before redirect');
  }

  const parsed = parseAuthorizationRedirect(responseUrl);
  if (parsed.error) {
    throw new OAuth2FlowError(
      'authorize',
      `Provider returned error: ${parsed.error} ${parsed.errorDescription ?? ''}`.trim(),
    );
  }
  if (parsed.state !== state) {
    throw new OAuth2FlowError('authorize', 'state parameter did not round-trip (possible CSRF attack)');
  }
  if (!parsed.code) {
    throw new OAuth2FlowError('authorize', 'Redirect did not include an authorization code');
  }

  const body = buildAuthorizationCodeTokenBody({
    config,
    code: parsed.code,
    codeVerifier,
    redirectUri,
    clientAssertion: await mintClientAssertionOrFail(config, 'authorization_code'),
  });

  const bundle = await exchangeForTokens(
    config.tokenEndpoint,
    body,
    'authorization_code',
    buildClientAuthHeader(config),
    nonBodyExtraParams(config.extraTokenParams),
    await dpopKeyForExchange(config, 'authorization_code'),
  );
  await putTokenBundle(config.credentialRef, bundle, 'person', config, workspaceId);
  return { bundle, redirectUri };
}

// ── Client Credentials ────────────────────────────────────────────

export async function performClientCredentialsFlow(
  config: OAuth2Auth,
  source: LocalWriteSource,
  workspaceId?: string,
): Promise<OAuth2TokenBundle> {
  if (config.flow !== 'client-credentials') {
    throw new OAuth2FlowError(
      'precondition',
      `performClientCredentialsFlow requires flow=client-credentials, got ${config.flow}`,
    );
  }
  const body = buildClientCredentialsTokenBody(config, await mintClientAssertionOrFail(config, 'client_credentials'));
  const bundle = await exchangeForTokens(
    config.tokenEndpoint,
    body,
    'client_credentials',
    buildClientAuthHeader(config),
    nonBodyExtraParams(config.extraTokenParams),
    await dpopKeyForExchange(config, 'client_credentials'),
  );
  await putTokenBundle(config.credentialRef, bundle, source, config, workspaceId);
  return bundle;
}

// ── Password Credentials ──────────────────────────────────────────

export async function performPasswordCredentialsFlow(
  config: OAuth2Auth,
  source: LocalWriteSource,
  workspaceId?: string,
): Promise<OAuth2TokenBundle> {
  if (config.flow !== 'password-credentials') {
    throw new OAuth2FlowError(
      'precondition',
      `performPasswordCredentialsFlow requires flow=password-credentials, got ${config.flow}`,
    );
  }
  const body = buildPasswordCredentialsTokenBody(config, await mintClientAssertionOrFail(config, 'password'));
  const bundle = await exchangeForTokens(
    config.tokenEndpoint,
    body,
    'password',
    buildClientAuthHeader(config),
    nonBodyExtraParams(config.extraTokenParams),
    await dpopKeyForExchange(config, 'password'),
  );
  await putTokenBundle(config.credentialRef, bundle, source, config, workspaceId);
  return bundle;
}

// ── JWT Bearer (RFC 7523 §2.1) ────────────────────────────────────

/**
 * The signed assertion IS the grant: no user agent, no refresh token —
 * the assertion mints fresh per exchange from the config's signing
 * key, so re-running the flow is the refresh.
 */
export async function performJwtBearerFlow(
  config: OAuth2Auth,
  source: LocalWriteSource,
  workspaceId?: string,
): Promise<OAuth2TokenBundle> {
  if (config.flow !== 'jwt-bearer') {
    throw new OAuth2FlowError('precondition', `performJwtBearerFlow requires flow=jwt-bearer, got ${config.flow}`);
  }
  const assertion = await mintGrantAssertion(config).catch((err: Error) => {
    throw new OAuth2FlowError('precondition', err.message);
  });
  const body = buildJwtBearerTokenBody({
    config,
    assertion,
    clientAssertion: await mintClientAssertionOrFail(config, 'jwt_bearer'),
  });
  const bundle = await exchangeForTokens(
    config.tokenEndpoint,
    body,
    'jwt_bearer',
    buildClientAuthHeader(config),
    nonBodyExtraParams(config.extraTokenParams),
    await dpopKeyForExchange(config, 'jwt_bearer'),
  );
  await putTokenBundle(config.credentialRef, bundle, source, config, workspaceId);
  return bundle;
}

/**
 * The DPoP key a fresh exchange binds its token to (RFC 9449 §5), or
 * `undefined` for bearer tokens — twin of the oracle's
 * `dpopKeyForExchange`, raising the SW's own error class. Query mode
 * is refused before the wire: a DPoP token rides the header only.
 */
async function dpopKeyForExchange(config: OAuth2Auth, step: string): Promise<OAuth2DpopKey | undefined> {
  if (!usesDpop(config)) return undefined;
  if (config.sendAs === 'query') {
    throw new OAuth2FlowError(step, 'DPoP-bound tokens ride the Authorization header — Send In cannot be the query');
  }
  try {
    return await generateDpopKey(dpopAlgorithmOf(config));
  } catch (err) {
    throw new OAuth2FlowError(step, `DPoP key: ${(err as Error).message}`);
  }
}

/** The client assertion for one token POST, or `undefined` under the
 *  secret methods; a signing failure is the step's precondition error. */
async function mintClientAssertionOrFail(config: OAuth2Auth, step: string): Promise<string | undefined> {
  try {
    return await mintClientAssertion(config);
  } catch (err) {
    throw new OAuth2FlowError(step, `client assertion: ${(err as Error).message}`);
  }
}

// ── Refresh Token ─────────────────────────────────────────────────

export async function performRefresh(
  config: OAuth2Auth,
  source: LocalWriteSource,
  workspaceId?: string,
): Promise<OAuth2TokenBundle> {
  const current = await getTokenBundle(config.credentialRef, workspaceId);
  if (!current?.refreshToken) {
    throw new OAuth2FlowError('refresh', 'No refresh_token available for this credential');
  }
  const body = buildRefreshTokenBody({
    config,
    refreshToken: current.refreshToken,
    clientAssertion: await mintClientAssertionOrFail(config, 'refresh_token'),
  });
  // Some providers (notably legacy Okta tenants) expose a separate
  // refresh endpoint; fall back to the primary token endpoint when
  // the config doesn't override.
  const refreshEndpoint = config.refreshEndpoint?.trim() ? config.refreshEndpoint : config.tokenEndpoint;
  // RFC 9449 §5 binds the refresh token to the key the exchange used —
  // the refresh proves with the SAME key (twin of the oracle runner).
  const bundle = await exchangeForTokens(
    refreshEndpoint,
    body,
    'refresh_token',
    buildClientAuthHeader(config),
    nonBodyExtraParams(config.extraRefreshParams),
    boundDpopKeyOf(current) ?? (await dpopKeyForExchange(config, 'refresh_token')),
  );
  // Providers sometimes omit refresh_token on refresh — carry the prior
  // one forward so the next refresh still works.
  if (!bundle.refreshToken && current.refreshToken) {
    bundle.refreshToken = current.refreshToken;
  }
  await putTokenBundle(config.credentialRef, bundle, source, config, workspaceId);
  return bundle;
}

// ── Flow-agnostic refresh dispatch (scheduler entry-point) ────────

/**
 * Renew a credential regardless of flow: the refresh_token grant when
 * the store holds one, else the flow's own re-run for the
 * user-agent-free grants — Client Credentials, Password Credentials
 * (the config carries the resource-owner credentials), JWT Bearer (a
 * fresh assertion IS the refresh). The scheduler and the executor's
 * on-send seam both call this without branching on the config shape;
 * the oracle's `refreshCredential` is the twin.
 */
export async function refreshCredential(config: OAuth2Auth, workspaceId?: string): Promise<OAuth2TokenBundle> {
  const current = await getTokenBundle(config.credentialRef, workspaceId);
  if (current?.refreshToken) return performRefresh(config, 'host', workspaceId);
  switch (config.flow) {
    case 'client-credentials':
      return performClientCredentialsFlow(config, 'host', workspaceId);
    case 'password-credentials':
      return performPasswordCredentialsFlow(config, 'host', workspaceId);
    case 'jwt-bearer':
      return performJwtBearerFlow(config, 'host', workspaceId);
    default:
      return performRefresh(config, 'host', workspaceId);
  }
}

// ── Shared: POST to the token endpoint ────────────────────────────

async function exchangeForTokens(
  tokenEndpoint: string,
  body: URLSearchParams,
  step: string,
  clientAuthHeader: string | null = null,
  extras?: ReturnType<typeof nonBodyExtraParams>,
  dpopKey?: OAuth2DpopKey,
): Promise<OAuth2TokenBundle> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    // Accept JSON explicitly — GitHub returns urlencoded otherwise.
    Accept: 'application/json',
  };
  // Header-routed extra params ride the POST; the explicit client-auth
  // header wins over a same-key row.
  for (const h of extras?.headers ?? []) headers[h.key] = h.value;
  if (clientAuthHeader) headers.Authorization = clientAuthHeader;
  // URL-routed extra params append to the endpoint's query string.
  const url =
    extras !== undefined && extras.query.length > 0 ? appendQueryParams(tokenEndpoint, extras.query) : tokenEndpoint;
  // Per-origin rate limit shared with Live Workflow chain steps — a
  // provider that handles both OAuth token endpoints AND a token-
  // reading LV workflow (common: upstream uses its own OAuth) pays a
  // single budget across both paths.
  // Under DPoP the POST carries a proof (§5); a 400 `use_dpop_nonce`
  // answer is repeated ONCE with the issued nonce inside the same
  // bucket payment — twin of the oracle exchange.
  const send = async (nonce: string | undefined): Promise<Response> => {
    const attempt =
      dpopKey !== undefined
        ? { ...headers, [DPOP_HEADER]: await mintDpopProof(dpopKey, { method: 'POST', url, nonce }) }
        : headers;
    return withHostAccess(tokenEndpoint, () =>
      fetch(url, { method: 'POST', credentials: 'omit', headers: attempt, body }),
    );
  };
  const response = await withRefreshRateLimit(tokenEndpoint, async () => {
    if (dpopKey === undefined) return send(undefined);
    const first = await send(dpopNonceFor(url));
    const issued = first.headers.get('dpop-nonce')?.trim() || undefined;
    rememberDpopNonce(url, issued);
    if (issued === undefined || first.status !== 400) return first;
    const challenge = safeJsonParse(await first.clone().text());
    if (!isDpopNonceChallengeFromTokenEndpoint(first.status, challenge)) return first;
    const second = await send(issued);
    rememberDpopNonce(url, second.headers.get('dpop-nonce')?.trim() || undefined);
    return second;
  });
  const text = await response.text();
  if (!response.ok) {
    throw new OAuth2FlowError(
      step,
      `Token endpoint returned ${response.status} ${response.statusText}: ${truncate(text, 200)}`,
    );
  }
  const json = safeJsonParse(text);
  if (!json) {
    throw new OAuth2FlowError(step, `Token endpoint returned non-JSON body: ${truncate(text, 200)}`);
  }
  let bundle: OAuth2TokenBundle;
  try {
    bundle = parseTokenResponse(json);
  } catch (err) {
    throw new OAuth2FlowError(step, `Failed to parse token response: ${(err as Error).message}`);
  }
  if (dpopKey !== undefined) bindDpopKey(bundle, dpopKey, step);
  return bundle;
}

// ── Helpers ───────────────────────────────────────────────────────

function safeJsonParse(s: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(s);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max)}…`;
}

function base64UrlRandom(bytes: Uint8Array): string {
  // Small helper duplicated from the core `base64UrlEncode` so we
  // don't pay a cross-module import on the hot path. Output is
  // base64url-without-padding.
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
