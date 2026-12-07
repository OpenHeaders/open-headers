/**
 * Request resolution — turns a `Request` draft into the wire-ready
 * `ResolvedRequest` shape: resolvability gate, template substitution
 * across URL / params / headers / body, path-parameter substitution,
 * auth folding, TOTP usage tracking, and the default Content-Type fill.
 */

import { holdLookups } from '@openheaders/core/arrival-trust';
import type {
  AsapCredentials,
  AwsSigV4Credentials,
  EdgeGridCredentials,
  HawkCredentials,
  HttpSignatureCredentials,
  JwtCredentials,
  OAuth1Credentials,
} from '@openheaders/core/auth-signing';
import { collectRequestTemplateStrings } from '@openheaders/core/live';
import type { OAuth2DpopProofMaterial } from '@openheaders/core/oauth';
import type { ScriptVariableScope } from '@openheaders/core/scripts';
import type { KindSettings } from '@openheaders/core/settings-inheritance';
import type {
  CredentialsMode,
  ExecutedAuthAttribution,
  HttpMethod,
  HttpVersion,
  InheritedSettingSource,
  ProxyMode,
  Request,
  RequestBody,
  SentAsWrittenReference,
  TlsVersion,
  Vault,
} from '@openheaders/core/types';
import {
  collectRequestResolutionErrors,
  isRequestResolvable,
  missingPathParamKeys,
  substitutePathParams,
} from '@openheaders/core/utils';
import { collectTemplateVariableNames, resolveTemplate } from '@openheaders/core/variables';
import { resolveProxyCredential } from '@openheaders/oracle/live/dial-policy';
import {
  collectionUidForRequest,
  resolveRequestAuth,
  resolveRequestSettings,
} from '@openheaders/oracle/live/request-exec/ancestor-chain';
import {
  type HeldResolution,
  NO_ENTRIES,
  readLeafHeld,
  settingsUnderHold,
} from '@openheaders/oracle/live/request-exec/leaf-hold';
import {
  pathParamSubstitutions,
  resolvePathParams,
  unresolvedRequestMessage,
} from '@openheaders/oracle/live/request-exec/resolve-request';
import { lookupsOf, scriptScopeOverResolver } from '@openheaders/oracle/live/request-exec/script-scope';
import { createTotpUsageTracker, type TotpUsage } from '@openheaders/oracle/live/request-exec/totp-usage';
import {
  batchRefusesSend,
  pathParamsAsWrittenOf,
  sentAsWrittenOf,
  type TookReference,
} from '@openheaders/oracle/live/request-exec/unresolved-references';
import { resolveClientCertificate } from '@openheaders/oracle/live/tls-policy';
import { getTrustAnchorsForSend } from '@openheaders/oracle/live/trust-anchors';
import { getActiveWorkspaceId } from '../workspace/workspace-store';
import type { ExecuteRequestOptions } from './api';
import { applyAuth } from './auth';
import { buildResolvedBody, defaultContentType } from './body';
import { buildResolver } from './scope';

export interface ResolvedRequest {
  method: HttpMethod;
  url: string;
  headers: Array<{ key: string; value: string }>;
  /**
   * Query params kept as a structured list — NOT yet folded into `url`.
   * Resolved (templates substituted) and auth-augmented (api-key /
   * oauth2 `sendAs:'query'` push their entries here), but appended to
   * the URL only at the wire in {@link executeResolved}. Carrying them
   * structured this far is what lets a pre-request script read them off
   * the snapshot and replace them via a `params` mutation — symmetric
   * with how `headers` round-trip through scripts.
   */
  params: Array<{ key: string; value: string }>;
  /** The path parameters the URL named, with the values substituted
   *  into `url` — read-only context for the script snapshot. Absent
   *  when the URL names none. Twin of the oracle resolver's carry. */
  pathParams?: Array<{ key: string; value: string }>;
  body: RequestBody;
  /** Wire-level cookie policy. `'omit'` unless the request opts into `'include'`. */
  credentialsMode: CredentialsMode;
  /**
   * Redirect policy forwarded to `fetch`. `false` maps to `'manual'`,
   * `undefined`/`true` map to `'follow'`. See the `followRedirects`
   * field on `Request` for the architectural note about the missing
   * max-redirects cap.
   */
  followRedirects?: boolean;
  /**
   * Wall-clock ceiling (ms) on the whole round-trip — the wire layer
   * arms an abort deadline spanning connect, response, and body read.
   * Absent = no per-request ceiling. The response size cap is NOT
   * carried here: on the browser runtime it stays the app-wide user
   * setting, read per send at the wire.
   */
  timeoutMs?: number;
  /**
   * AWS SigV4 credentials, templates already resolved — present only
   * when the effective auth is an enabled `aws-sigv4` config. Signing
   * happens at the wire in {@link executeResolved}, after the
   * pre-request script has mutated the request and the params have
   * folded into the URL — twin of the oracle resolver's carry.
   */
  awsSigV4?: AwsSigV4Credentials;
  /**
   * OAuth 1.0a credentials, templates already resolved — present only
   * when the effective auth is an enabled `oauth1` config. Like SigV4,
   * signing happens at the wire in {@link executeResolved}, after the
   * pre-request script has mutated the request and the params have
   * folded into the URL — twin of the oracle resolver's carry.
   */
  oauth1?: OAuth1Credentials;
  /**
   * Hawk credentials, templates already resolved — present only when
   * the effective auth is an enabled `hawk` config. Like SigV4 and
   * OAuth1, signing happens at the wire in {@link executeResolved},
   * after the pre-request script has mutated the request and the
   * params have folded into the URL — twin of the oracle resolver's
   * carry. `includePayloadHash` opts the executor into the payload
   * integrity hash.
   */
  hawk?: HawkCredentials & { includePayloadHash?: boolean };
  /**
   * EdgeGrid credentials, templates already resolved — present only
   * when the effective auth is an enabled `edgegrid` config. Signs at
   * the wire in {@link executeResolved} like the other signing schemes
   * — twin of the oracle resolver's carry.
   */
  edgegrid?: EdgeGridCredentials;
  /**
   * ASAP config, templates already resolved — present only when the
   * effective auth is an enabled `asap` config. The token mints at
   * the wire in {@link executeResolved} with a per-send `jti` — twin
   * of the oracle resolver's carry.
   */
  asap?: AsapCredentials;
  /**
   * JWT Bearer config, templates already resolved — present only when
   * the effective auth is an enabled `jwt` config. The token mints at
   * the wire in {@link executeResolved} (the send-time clock stamps
   * `iat`/`exp` when a lifetime is set) — twin of the oracle
   * resolver's carry.
   */
  jwt?: JwtCredentials;
  /**
   * HTTP Message Signature config (RFC 9421), templates already
   * resolved — present only when the effective auth is an enabled
   * `http-signature` config. Signs at the wire in
   * {@link executeResolved} over the FINAL shape — twin of the oracle
   * resolver's carry.
   */
  httpSignature?: HttpSignatureCredentials;
  /**
   * DPoP proof material (RFC 9449) — present when the effective oauth2
   * bundle is bound to a key. `Authorization: DPoP <token>` folds here
   * like every bundle; the proof mints at the wire in
   * {@link executeResolved} for this send's method + URL — twin of the
   * oracle resolver's carry (there the transport mints per hop).
   */
  dpop?: OAuth2DpopProofMaterial;
  /** The auth this send applies and its source — resolve-time
   *  attribution the executor stamps on the snapshot; absent when the
   *  request's own auth is `none`. Twin of the oracle's carry. */
  auth?: ExecutedAuthAttribution;
  /** The settings knobs an ANCESTOR supplied to this send — resolve-
   *  time attribution the executor stamps on the snapshot; absent when
   *  every knob was the request's own or the runtime default. Twin of
   *  the oracle's carry. */
  inheritedSettings?: InheritedSettingSource[];
  /** The references this send carries AS WRITTEN — every `{{ref}}` no
   *  scope answered, riding the wire verbatim; absent when every
   *  reference resolved. Twin of the oracle's carry. */
  sentAsWritten?: SentAsWrittenReference[];
  /**
   * The node-only knobs and the vault material a DELEGATED send
   * carries to the place that opens its socket (the Execution Place
   * plan: the context resolves, the place applies). Resolved only when
   * the send names a place — the browser's own socket cannot apply
   * them and the certificate and proxy secrets stay out of memory
   * otherwise. The oracle resolver's own carry, one for one.
   */
  delegated?: DelegatedKnobs;
  /**
   * The context's cookie jar a DELEGATED send rides — the workspace's
   * in-memory jar this worker holds, keyed by the workspace the send
   * runs under, minted when the request's `cookieJar` knob is on. The
   * browser's own store never reaches a delegated socket (the place
   * opens it), so the jar is this worker's like any context's; a send
   * on this worker's own socket rides the browser store through
   * `credentialsMode` and mints none.
   */
  cookieJarKey?: string;
  // auth folds into `url` + `headers`; params ride structured to the wire.
}

/** The seam knobs a node place applies — see {@link ResolvedRequest.delegated}. */
export interface DelegatedKnobs {
  sslVerification?: boolean;
  tlsMinVersion?: TlsVersion;
  tlsMaxVersion?: TlsVersion;
  tlsCipherSuites?: string;
  sniServerName?: string;
  trustedRootsPem?: string[];
  trustAnchorCounts?: { workspace: number; device: number };
  httpVersion?: HttpVersion;
  resolveToAddress?: string;
  clientCertificateRef?: string;
  clientCertificatePem?: string;
  clientCertificateKeyPem?: string;
  clientCertificatePassphrase?: string;
  proxyMode?: ProxyMode;
  proxyUrl?: string;
  proxyCredentialRef?: string;
  proxyCredential?: string;
  unixSocketPath?: string;
  maxResponseBytes?: number;
  maxRedirects?: number;
  followOriginalHttpMethod?: boolean;
  followAuthorizationHeader?: boolean;
}

/** The delegated carry off the effective settings and the local vault
 *  — the SNI override is a template like the URL; the trust anchors
 *  are the workspace's roots and this device's pins. */
function delegatedKnobsOf(
  settings: KindSettings<'http'>,
  vault: Vault,
  workspaceId: string,
  resolveStr: (s: string) => string,
): DelegatedKnobs {
  const sniServerName = settings.sniServerName !== undefined ? resolveStr(settings.sniServerName).trim() : '';
  const trustAnchors = getTrustAnchorsForSend(workspaceId);
  return {
    ...(settings.sslVerification !== undefined ? { sslVerification: settings.sslVerification } : {}),
    ...(settings.tlsMinVersion !== undefined ? { tlsMinVersion: settings.tlsMinVersion } : {}),
    ...(settings.tlsMaxVersion !== undefined ? { tlsMaxVersion: settings.tlsMaxVersion } : {}),
    ...(settings.tlsCipherSuites !== undefined ? { tlsCipherSuites: settings.tlsCipherSuites } : {}),
    ...(sniServerName !== '' ? { sniServerName } : {}),
    ...(trustAnchors !== undefined
      ? {
          trustedRootsPem: trustAnchors.pems,
          trustAnchorCounts: { workspace: trustAnchors.workspace, device: trustAnchors.device },
        }
      : {}),
    ...(settings.httpVersion !== undefined ? { httpVersion: settings.httpVersion } : {}),
    ...(settings.resolveToAddress !== undefined ? { resolveToAddress: settings.resolveToAddress } : {}),
    ...resolveClientCertificate(settings.clientCertificateRef, vault),
    ...(settings.proxyMode !== undefined ? { proxyMode: settings.proxyMode } : {}),
    ...(settings.proxyUrl !== undefined ? { proxyUrl: settings.proxyUrl } : {}),
    ...resolveProxyCredential(settings.proxyCredentialRef, vault),
    ...(settings.unixSocketPath !== undefined ? { unixSocketPath: settings.unixSocketPath } : {}),
    ...(settings.maxResponseBytes !== undefined ? { maxResponseBytes: settings.maxResponseBytes } : {}),
    ...(settings.maxRedirects !== undefined ? { maxRedirects: settings.maxRedirects } : {}),
    ...(settings.followOriginalHttpMethod !== undefined
      ? { followOriginalHttpMethod: settings.followOriginalHttpMethod }
      : {}),
    ...(settings.followAuthorizationHeader !== undefined
      ? { followAuthorizationHeader: settings.followAuthorizationHeader }
      : {}),
  };
}

/** Tagged error thrown from {@link resolveRequest} when a `{{ref}}` in
 *  the draft REFUSES the send — a secret manager's typed failure (the
 *  core resolver's `refusesSend`). Caught by {@link executeRequestDraft}
 *  and turned into an `errorSnapshot` with a stable `error` message the
 *  UI matches on. A plain miss never throws: the reference rides as
 *  written and the resolved shape names it. */
export class UnresolvedRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnresolvedRequestError';
  }
}

export type { TotpUsage } from '@openheaders/oracle/live/request-exec/totp-usage';

export interface ResolvedRequestOutcome {
  resolved: ResolvedRequest;
  /** Every TOTP vault entry the send used — the templates' at resolve,
   *  then LIVE: a code a script reads through `scope` joins the list,
   *  so the executor gates again after the pre-request chain and
   *  records after the wire (the oracle's `totp-usage.ts`). */
  totpUsed: ReadonlyArray<TotpUsage>;
  /** What this send's scripts read through `oh.variables.get` /
   *  `oh.vault.get` — the resolver and context above, so a script sees
   *  exactly what a `{{ref}}` in the request would. */
  scope: ScriptVariableScope;
  /** `null` unless this device holds the send back (the oracle's
   *  `leaf-hold.ts`); then what its resolution went without. */
  held: HeldResolution | null;
}

export async function resolveRequest(
  request: Request,
  options: ExecuteRequestOptions,
): Promise<ResolvedRequestOutcome> {
  // The scope the chain walks below is the pinned workspace, else the
  // runtime-Active one — the same value the resolver's context carries.
  const scopeWorkspaceId = options.workspaceId ?? null;
  // `inherit` resolves against the ancestor chain BEFORE the
  // resolvability gate — the inherited config's own templates (a
  // collection-level `{{auth_token}}` bearer) must pass the same gate
  // explicit request auth does, or a literal `{{ref}}` ships on the
  // wire. A disabled inherit resolves too (the attribution names what
  // was suspended); `applyAuth` skips the disabled contribution whole.
  // Twin of the oracle resolver's leg (`resolve-request.ts`).
  const { auth: effectiveAuth, attribution: authAttribution } = resolveRequestAuth(request, scopeWorkspaceId);
  // The settings knobs cascade over the same chain — the request's own
  // defined knob wins, an absent one reads the nearest ancestor that
  // sets it (THE core rule). The effective knobs compose the tail
  // below; the browser runtime honors the cookie policy, the redirect
  // switch and the round-trip ceiling — the rest is node-only.
  const { settings, attribution: settingsAttribution } = resolveRequestSettings('http', request, scopeWorkspaceId);
  const gated: Request = { ...request, ...settings, auth: effectiveAuth };

  // The secret-manager entries this send may resolve are exactly the
  // names its templates reference — the effective request's, so an
  // inherited bearer's `{{vault.X}}` counts and a disabled row's does
  // not. Nothing else is ever asked of the desktop app.
  const secretNames = collectTemplateVariableNames(collectRequestTemplateStrings(gated));
  // The collection the leaf lives in, off the same ancestor chain the
  // auth walk uses — the tree index, never the request's stored path.
  // Its variables are the send's collection scope, and it is the unit
  // trust at arrival may hold.
  const collectionId = collectionUidForRequest(request, scopeWorkspaceId);
  // Trust at arrival, read ONCE for this send (the oracle's
  // `leaf-hold.ts`, the oracle resolver's twin): a held send resolves
  // through the held lookups below, reads no token in `applyAuth`, and
  // the executor runs no script of it.
  const held = await readLeafHeld(scopeWorkspaceId, collectionId);
  // The settings a DELEGATED send's place applies — a held one names no
  // vault entry by a setting (the oracle's `settingsUnderHold`). A send
  // on this worker's own socket carries neither entry, held or not.
  const delegated = options.executionPlace !== undefined ? settingsUnderHold(held, settings) : null;
  const { resolver, context: scope } = await buildResolver(
    options.workspaceId,
    options.stepCaptures,
    secretNames,
    options.environmentId,
    held,
  );
  const context = { collectionId, environmentId: options.environmentId };
  const hold = held ? holdLookups(lookupsOf(resolver, context)) : null;
  const lookups = hold ?? lookupsOf(resolver, context);
  const took: TookReference | undefined =
    hold === null ? undefined : (error) => hold.took(error.namespace, error.variableName);

  // The gate: a `{{ref}}` no scope answers rides AS WRITTEN (the
  // resolver leaves it literal; the send names it in `sentAsWritten`),
  // while a secret manager's typed failure refuses the send — one rule
  // by reason, the oracle gate's twin. `isRequestResolvable` excludes
  // reserved-namespace errors (`{{dynamic.X}}`); `{{file.X}}` resolves
  // here (the file registry is fed above) and misses only when the
  // file is missing. A reference a held send's lookups took rides the
  // same way, under its own line.
  const resolvable = isRequestResolvable(gated, lookups.flat, lookups.scoped);
  let sentAsWritten: SentAsWrittenReference[] | undefined;
  if (!resolvable) {
    // Every unresolved reference with its reason — a secret manager's
    // typed failure (authorize, fix the reference, connect the desktop
    // app) reads apart from a plain miss; the oracle gate's wording.
    const errors = collectRequestResolutionErrors(gated, lookups.flat, lookups.scoped);
    if (batchRefusesSend(errors)) throw new UnresolvedRequestError(unresolvedRequestMessage(errors));
    sentAsWritten = sentAsWrittenOf(errors, took);
  }

  // A path parameter the URL names and no row fills rides AS WRITTEN —
  // the `:name` segment stays on the wire and the send names it beside
  // the references above, the oracle executor's posture.
  const pathParamsAsWritten = missingPathParamKeys(request.url, request.pathParams);
  if (pathParamsAsWritten.length > 0) {
    sentAsWritten = [...(sentAsWritten ?? []), ...pathParamsAsWrittenOf(pathParamsAsWritten)];
  }

  // Every kind:'totp' entry this send consumes — the templates' now,
  // the scripts' reads later through the same tracker. `scope.vault` is
  // the per-workspace snapshot when `options.workspaceId` is set —
  // guards against a vault rotation between buildResolver and here.
  const totp = createTotpUsageTracker(scope.vault);

  const resolveStr = (s: string): string => {
    const result = resolveTemplate(s, lookups.flat, lookups.scoped);
    totp.observe(result.variables);
    return result.result;
  };

  // ── URL + query params ──────────────────────────────────────────
  // The base URL keeps any query string the user typed inline; the
  // structured params (enabled, non-empty key, resolved) ride separately
  // and are folded into the URL only at the wire (`executeResolved`), so
  // a pre-request script can read + replace them first. The path
  // params substitute here (each value a template field, resolved once
  // per name, encoded as one segment) — the oracle resolver's twin.
  const pathParams = resolvePathParams(request, resolveStr);
  const pathValues = pathParamSubstitutions(pathParams, pathParamsAsWritten);
  const resolvedUrl = substitutePathParams(request.url, (name) => pathValues.get(name) ?? null, resolveStr);
  const enabledParams = request.params
    .filter((p) => (p.enabled ?? true) && p.key.trim())
    .map((p) => ({ key: resolveStr(p.key), value: resolveStr(p.value) }));

  // ── Headers ─────────────────────────────────────────────────────
  const headers: Array<{ key: string; value: string }> = request.headers
    .filter((h) => (h.enabled ?? true) && h.key.trim())
    .map((h) => ({ key: resolveStr(h.key), value: resolveStr(h.value) }));

  // ── Auth folds into headers/params ──────────────────────────────
  // api-key-in-query + oauth2 `sendAs:'query'` push onto `enabledParams`,
  // so they ride the structured param list to the wire alongside the
  // user's params.
  const applied = await applyAuth(effectiveAuth, headers, enabledParams, resolveStr, held);

  // SigV4 credentials resolve here but sign at the wire — see
  // {@link ResolvedRequest.awsSigV4}.
  const awsSigV4: AwsSigV4Credentials | undefined =
    effectiveAuth.type === 'aws-sigv4' && !effectiveAuth.disabled
      ? {
          accessKeyId: resolveStr(effectiveAuth.accessKeyId),
          secretAccessKey: resolveStr(effectiveAuth.secretAccessKey),
          ...(effectiveAuth.sessionToken ? { sessionToken: resolveStr(effectiveAuth.sessionToken) } : {}),
          service: resolveStr(effectiveAuth.service),
          region: resolveStr(effectiveAuth.region),
          ...(effectiveAuth.addTo ? { addTo: effectiveAuth.addTo } : {}),
        }
      : undefined;

  // OAuth1 credentials resolve here but sign at the wire — see
  // {@link ResolvedRequest.oauth1}.
  const oauth1: OAuth1Credentials | undefined =
    effectiveAuth.type === 'oauth1' && !effectiveAuth.disabled
      ? {
          consumerKey: resolveStr(effectiveAuth.consumerKey),
          consumerSecret: resolveStr(effectiveAuth.consumerSecret),
          ...(effectiveAuth.token ? { token: resolveStr(effectiveAuth.token) } : {}),
          ...(effectiveAuth.tokenSecret ? { tokenSecret: resolveStr(effectiveAuth.tokenSecret) } : {}),
          signatureMethod: effectiveAuth.signatureMethod,
          ...(effectiveAuth.privateKey ? { privateKey: resolveStr(effectiveAuth.privateKey) } : {}),
          ...(effectiveAuth.includeBodyHash === true ? { includeBodyHash: true } : {}),
          paramsLocation: effectiveAuth.paramsLocation,
          ...(effectiveAuth.realm !== undefined ? { realm: resolveStr(effectiveAuth.realm) } : {}),
        }
      : undefined;

  // Hawk credentials resolve here but sign at the wire — see
  // {@link ResolvedRequest.hawk}.
  const hawk: (HawkCredentials & { includePayloadHash?: boolean }) | undefined =
    effectiveAuth.type === 'hawk' && !effectiveAuth.disabled
      ? {
          authId: resolveStr(effectiveAuth.authId),
          authKey: resolveStr(effectiveAuth.authKey),
          algorithm: effectiveAuth.algorithm,
          ...(effectiveAuth.ext ? { ext: resolveStr(effectiveAuth.ext) } : {}),
          ...(effectiveAuth.app ? { app: resolveStr(effectiveAuth.app) } : {}),
          ...(effectiveAuth.dlg ? { dlg: resolveStr(effectiveAuth.dlg) } : {}),
          ...(effectiveAuth.includePayloadHash === true ? { includePayloadHash: true } : {}),
        }
      : undefined;

  // EdgeGrid credentials resolve here but sign at the wire — see
  // {@link ResolvedRequest.edgegrid}.
  const edgegrid: EdgeGridCredentials | undefined =
    effectiveAuth.type === 'edgegrid' && !effectiveAuth.disabled
      ? {
          clientToken: resolveStr(effectiveAuth.clientToken),
          accessToken: resolveStr(effectiveAuth.accessToken),
          clientSecret: resolveStr(effectiveAuth.clientSecret),
          ...(effectiveAuth.headersToSign ? { headersToSign: resolveStr(effectiveAuth.headersToSign) } : {}),
          ...(effectiveAuth.maxBodySize !== undefined ? { maxBodySize: effectiveAuth.maxBodySize } : {}),
        }
      : undefined;

  // ASAP config resolves here but mints at the wire — see
  // {@link ResolvedRequest.asap}.
  const asap: AsapCredentials | undefined =
    effectiveAuth.type === 'asap' && !effectiveAuth.disabled
      ? {
          algorithm: effectiveAuth.algorithm,
          issuer: resolveStr(effectiveAuth.issuer),
          audience: resolveStr(effectiveAuth.audience),
          keyId: resolveStr(effectiveAuth.keyId),
          privateKey: resolveStr(effectiveAuth.privateKey),
          ...(effectiveAuth.subject ? { subject: resolveStr(effectiveAuth.subject) } : {}),
          ...(effectiveAuth.claims ? { claims: resolveStr(effectiveAuth.claims) } : {}),
          ...(effectiveAuth.expiresInSeconds !== undefined ? { expiresInSeconds: effectiveAuth.expiresInSeconds } : {}),
        }
      : undefined;

  // JWT Bearer config resolves here but mints at the wire — see
  // {@link ResolvedRequest.jwt}.
  const jwt: JwtCredentials | undefined =
    effectiveAuth.type === 'jwt' && !effectiveAuth.disabled
      ? {
          algorithm: effectiveAuth.algorithm,
          secret: resolveStr(effectiveAuth.secret),
          ...(effectiveAuth.secretBase64 === true ? { secretBase64: true } : {}),
          privateKey: resolveStr(effectiveAuth.privateKey),
          payload: resolveStr(effectiveAuth.payload),
          ...(effectiveAuth.headers !== undefined ? { headers: resolveStr(effectiveAuth.headers) } : {}),
          ...(effectiveAuth.headerPrefix !== undefined ? { headerPrefix: resolveStr(effectiveAuth.headerPrefix) } : {}),
          addTo: effectiveAuth.addTo,
          ...(effectiveAuth.expiresInSeconds !== undefined ? { expiresInSeconds: effectiveAuth.expiresInSeconds } : {}),
        }
      : undefined;

  // HTTP Message Signature config resolves here but signs at the wire
  // — see {@link ResolvedRequest.httpSignature}.
  const httpSignature: HttpSignatureCredentials | undefined =
    effectiveAuth.type === 'http-signature' && !effectiveAuth.disabled
      ? {
          algorithm: effectiveAuth.algorithm,
          privateKey: resolveStr(effectiveAuth.privateKey),
          secret: resolveStr(effectiveAuth.secret),
          ...(effectiveAuth.secretBase64 === true ? { secretBase64: true } : {}),
          ...(effectiveAuth.keyId ? { keyId: resolveStr(effectiveAuth.keyId) } : {}),
          components: resolveStr(effectiveAuth.components),
          ...(effectiveAuth.contentDigest !== undefined ? { contentDigest: effectiveAuth.contentDigest } : {}),
          ...(effectiveAuth.label ? { label: resolveStr(effectiveAuth.label) } : {}),
          ...(effectiveAuth.created !== undefined ? { created: effectiveAuth.created } : {}),
          ...(effectiveAuth.expiresInSeconds !== undefined ? { expiresInSeconds: effectiveAuth.expiresInSeconds } : {}),
          ...(effectiveAuth.nonce !== undefined ? { nonce: effectiveAuth.nonce } : {}),
          ...(effectiveAuth.includeAlgorithm !== undefined ? { includeAlgorithm: effectiveAuth.includeAlgorithm } : {}),
          ...(effectiveAuth.tag ? { tag: resolveStr(effectiveAuth.tag) } : {}),
        }
      : undefined;

  // ── Body ────────────────────────────────────────────────────────
  const resolvedBody = buildResolvedBody(request.body, resolveStr);

  // Ensure a Content-Type header matches the body shape if the user
  // didn't set one. Skipped for `none` (no body), `form` (set by the
  // URLSearchParams path below), and `multipart` (set by the browser
  // with a generated boundary that we MUST NOT override).
  if (
    resolvedBody.type !== 'none' &&
    resolvedBody.type !== 'form' &&
    resolvedBody.type !== 'multipart' &&
    !headers.some((h) => h.key.toLowerCase() === 'content-type')
  ) {
    const ct = defaultContentType(resolvedBody);
    if (ct) headers.push({ key: 'Content-Type', value: ct });
  }

  return {
    resolved: {
      method: request.method,
      url: resolvedUrl,
      headers,
      params: enabledParams,
      ...(pathParams.length > 0 ? { pathParams } : {}),
      body: resolvedBody,
      // Cookie-jar policy. `'omit'` is the safe default when the request
      // doesn't explicitly opt in — even with `<all_urls>` granted, we
      // never ride the browser's cookie jar by accident. See ARCHITECTURE.md §14.
      credentialsMode: settings.credentialsMode === 'include' ? 'include' : 'omit',
      followRedirects: settings.followRedirects,
      timeoutMs: settings.timeoutMs,
      ...(awsSigV4 ? { awsSigV4 } : {}),
      ...(oauth1 ? { oauth1 } : {}),
      ...(hawk ? { hawk } : {}),
      ...(edgegrid ? { edgegrid } : {}),
      ...(asap ? { asap } : {}),
      ...(jwt ? { jwt } : {}),
      ...(httpSignature ? { httpSignature } : {}),
      ...(applied.dpop ? { dpop: applied.dpop } : {}),
      ...(authAttribution !== undefined ? { auth: authAttribution } : {}),
      ...(settingsAttribution !== undefined ? { inheritedSettings: settingsAttribution } : {}),
      ...(sentAsWritten !== undefined ? { sentAsWritten } : {}),
      ...(delegated !== null
        ? {
            delegated: delegatedKnobsOf(
              delegated.settings,
              scope.vault,
              options.workspaceId ?? getActiveWorkspaceId(),
              resolveStr,
            ),
            ...(settings.cookieJar === true ? { cookieJarKey: options.workspaceId ?? getActiveWorkspaceId() } : {}),
          }
        : {}),
    },
    totpUsed: totp.used,
    scope: scriptScopeOverResolver(resolver, context, scope.vault, totp, lookups),
    held: held ? { oauthToken: applied.oauthTokenHeld === true, entries: delegated?.entries ?? NO_ENTRIES } : null,
  };
}
