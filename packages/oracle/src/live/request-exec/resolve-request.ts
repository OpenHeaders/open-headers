/**
 * Request resolution — turns a domain {@link Request} into a
 * {@link ResolvedRequest} ready for the wire: every `{{ref}}` template
 * substituted against the 4-scope chain (vault > environment >
 * collection > workspace), the URL's `/:name` path parameters
 * substituted, auth folded into headers/query, query params appended,
 * and a default Content-Type chosen for the body shape.
 *
 * Pure + host-neutral. The one host-owned concern — refreshing an
 * expired OAuth token — is injected as the optional {@link OAuthRefreshFn}
 * hook: the browser SW passes its own flow runner's refresh leg; node
 * hosts inject `buildRefreshOAuthHook` from `./oauth-refresh`. A caller
 * that omits the hook attaches the last-synced bundle as-is.
 */

import { holdLookups } from '@openheaders/core/arrival-trust';
import type {
  AsapCredentials,
  AwsSigV4Credentials,
  DigestCredentials,
  EdgeGridCredentials,
  HawkCredentials,
  HttpSignatureCredentials,
  JwtCredentials,
  OAuth1Credentials,
} from '@openheaders/core/auth-signing';
import { collectRequestTemplateStrings } from '@openheaders/core/live';
import { boundDpopKeyOf, DPOP_TOKEN_TYPE, type OAuth2DpopProofMaterial } from '@openheaders/core/oauth';
import type { ScriptVariableScope } from '@openheaders/core/scripts';
import type {
  AuthConfig,
  ExecutedAuthAttribution,
  FormField,
  HttpMethod,
  HttpVersion,
  InheritedSettingSource,
  MultipartPart,
  Request,
  RequestBody,
  SentAsWrittenReference,
  TlsVersion,
} from '@openheaders/core/types';
import {
  appendQueryParams,
  collectRequestResolutionErrors,
  encodeBase64Bytes,
  isRequestResolvable,
  missingPathParamKeys,
  parsePathParamNames,
  substitutePathParams,
} from '@openheaders/core/utils';
import { collectTemplateVariableNames, type ResolutionError, resolveTemplate } from '@openheaders/core/variables';
import { getActiveWorkspaceId, peekActiveWorkspaceId } from '../../workspace/extension-workspace-store';
import { resolveProxyCredential } from '../dial-policy';
import { resolveClientCertificate } from '../tls-policy';
import { getTrustAnchorsForSend } from '../trust-anchors';
import { collectionUidForRequest, resolveRequestAuth, resolveRequestSettings } from './ancestor-chain';
import { type HeldResolution, readLeafHeld, settingsUnderHold } from './leaf-hold';
import { acquireOAuth2Bundle, type OAuthRefreshFn, oauth2AuthorizationValue } from './oauth2-bundle';
import { buildResolver } from './resolver-scope';
import { lookupsOf, scriptScopeOverResolver } from './script-scope';
import { createTotpUsageTracker, type TotpUsage } from './totp-usage';
import {
  batchRefusesSend,
  pathParamsAsWrittenOf,
  sentAsWrittenOf,
  type TookReference,
  UNRESOLVED_REQUEST_LEAD,
  underHeldHint,
  unresolvedReferenceLines,
} from './unresolved-references';
import { withholdVault } from './vault-reach';

/** Resolved, wire-ready request. Auth + params are folded into `url`
 *  + `headers`; the body is the resolved domain union. */
export interface ResolvedRequest {
  method: HttpMethod;
  url: string;
  headers: Array<{ key: string; value: string }>;
  /** The path parameters the URL named, with the values substituted
   *  into `url` — read-only context for the script snapshot. Absent
   *  when the URL names none. */
  pathParams?: Array<{ key: string; value: string }>;
  body: RequestBody;
  /** Wire-level cookie policy. `'omit'` unless the request opts into `'include'`. */
  credentialsMode: 'omit' | 'include';
  /** `false` maps to `'manual'`; `undefined`/`true` map to `'follow'`. */
  followRedirects?: boolean;
  /** `false` → the transport skips TLS certificate verification;
   *  `undefined`/`true` → verify (the runtime default). */
  sslVerification?: boolean;
  /** TLS negotiation floor; absent → the runtime default (1.2). */
  tlsMinVersion?: TlsVersion;
  /** TLS negotiation ceiling; absent → the runtime default (1.3). */
  tlsMaxVersion?: TlsVersion;
  /** OpenSSL-format cipher list; absent → the runtime's default suites. */
  tlsCipherSuites?: string;
  /** SNI server name presented instead of the URL's host, already
   *  resolved and trimmed; absent → the URL's host. */
  sniServerName?: string;
  /** Trust anchors (PEM) the honoring transport appends behind its
   *  runtime bundle — the workspace's trusted certificates followed by
   *  this device's pins, present only when either holds one. A trust
   *  list, never a secret; no per-request knob. */
  trustedRootsPem?: string[];
  /** How many of `trustedRootsPem` came from each scope — snapshot
   *  attribution (`trustedRootsApplied` / `deviceTrustApplied`). */
  trustAnchorCounts?: { workspace: number; device: number };
  /** HTTP version policy; absent / `'auto'` → ALPN offer of h2 +
   *  http/1.1 (the server picks). Explicit tokens pin the protocol —
   *  the transport fails honestly when it can't honor the pin. */
  httpVersion?: HttpVersion;
  /** Address the hostname resolves to at connect time; SNI / Host /
   *  cert verification keep the original hostname. Absent → DNS. */
  resolveToAddress?: string;
  /** Vault `client-certificate` entry NAME to present in the TLS
   *  handshake. Carried even when unresolved on this device — the
   *  transport owns that failure. Absent → no client certificate. */
  clientCertificateRef?: string;
  /** PEM material resolved from the vault entry named by
   *  `clientCertificateRef`; absent when the ref is absent OR the
   *  entry doesn't exist on this device. */
  clientCertificatePem?: string;
  /** See {@link clientCertificatePem}. */
  clientCertificateKeyPem?: string;
  /** See {@link clientCertificatePem}. */
  clientCertificatePassphrase?: string;
  /** Request-plane proxy routing mode. Absent → inherit the executing
   *  host's system plane; `'direct'` opts out of any ambient
   *  proxy; `'url'` routes through `proxyUrl`. */
  proxyMode?: 'direct' | 'url';
  /** HTTP(S) proxy the send tunnels through; absent → the mode above
   *  decides (inherit / direct). */
  proxyUrl?: string;
  /** Vault string entry NAME holding the proxy's `user:password`.
   *  Carried even when unresolved on this device — the transport owns
   *  that failure. Absent → unauthenticated proxy. */
  proxyCredentialRef?: string;
  /** The `user:password` value resolved from the vault entry named by
   *  `proxyCredentialRef`; absent when the ref is absent OR the entry
   *  doesn't exist on this device. */
  proxyCredential?: string;
  /** Local socket (Unix domain socket path or Windows named pipe) the
   *  send dials instead of a TCP connection; absent → TCP. */
  unixSocketPath?: string;
  /** Runtime-local cookie-jar key (the workspace id) — present only
   *  when the request opted into the jar. Absent → no jar. */
  cookieJarKey?: string;
  /** Per-request round-trip ceiling (ms). A workflow step's own
   *  per-attempt timeout takes precedence at execute time. */
  timeoutMs?: number;
  /** Per-request response-body cap (bytes); overrides the executor's
   *  default when present. */
  maxResponseBytes?: number;
  /** Redirect-chain cap; absent → the transport's default (20). */
  maxRedirects?: number;
  /** Keep the original method + body across 301/302/303 redirects. */
  followOriginalHttpMethod?: boolean;
  /** Keep the Authorization header on cross-origin redirect hops. */
  followAuthorizationHeader?: boolean;
  /**
   * AWS SigV4 credentials, templates already resolved — present only
   * when the effective auth is an enabled `aws-sigv4` config. Signing
   * happens at EXECUTE time (the wire executor derives the
   * `Authorization` / `X-Amz-Date` headers over the final wire shape),
   * never here: a resolve-time signature would be invalidated by any
   * pre-request script mutation.
   */
  awsSigV4?: AwsSigV4Credentials;
  /**
   * HTTP digest credentials, templates already resolved — present only
   * when the effective auth is an enabled `digest` config. Nothing is
   * computable here: the scheme is challenge/response, so the honoring
   * transport (node) answers the target's 401 `WWW-Authenticate`
   * challenge with one authorized resend of that hop — unless the
   * config opts out (`disableRetry`), which stands the leg down so the
   * 401 surfaces verbatim. Transports whose network stack can't drive
   * the second leg (the browser SW) ignore the carry and the target's
   * 401 is the actionable signal.
   */
  digest?: DigestCredentials & { disableRetry?: boolean };
  /**
   * OAuth 1.0a credentials, templates already resolved — present only
   * when the effective auth is an enabled `oauth1` config. Like SigV4,
   * signing happens at EXECUTE time (the wire executor derives the
   * `oauth_*` protocol params over the final wire shape), never here:
   * a resolve-time signature would be invalidated by any pre-request
   * script mutation.
   */
  oauth1?: OAuth1Credentials;
  /**
   * Hawk credentials, templates already resolved — present only when
   * the effective auth is an enabled `hawk` config. Like SigV4 and
   * OAuth1, signing happens at EXECUTE time (the wire executor derives
   * the `Authorization: Hawk …` header over the final wire shape),
   * never here: a resolve-time signature would be invalidated by any
   * pre-request script mutation. `includePayloadHash` opts the
   * executor into the payload integrity hash.
   */
  hawk?: HawkCredentials & { includePayloadHash?: boolean };
  /**
   * EdgeGrid credentials, templates already resolved — present only
   * when the effective auth is an enabled `edgegrid` config. Like the
   * other signing schemes the header is derived at EXECUTE time over
   * the final wire shape, never here.
   */
  edgegrid?: EdgeGridCredentials;
  /**
   * ASAP config, templates already resolved — present only when the
   * effective auth is an enabled `asap` config. The token mints at
   * EXECUTE time with a per-send `jti`, never here.
   */
  asap?: AsapCredentials;
  /**
   * JWT Bearer config, templates already resolved — present only when
   * the effective auth is an enabled `jwt` config. Like the other
   * signing schemes the token is minted at EXECUTE time (the wire
   * executor stamps `iat`/`exp` from the send-time clock when a
   * lifetime is set), never here.
   */
  jwt?: JwtCredentials;
  /**
   * HTTP Message Signature config (RFC 9421), templates already
   * resolved — present only when the effective auth is an enabled
   * `http-signature` config. Like SigV4 the signature is derived at
   * EXECUTE time over the FINAL wire shape (the covered components
   * read from the request the executor holds) and its headers ride
   * only from there.
   */
  httpSignature?: HttpSignatureCredentials;
  /**
   * DPoP proof material (RFC 9449) — present when the effective oauth2
   * bundle is bound to a key. The `Authorization: DPoP <token>` header
   * folds here like every bundle; the proof itself mints on the
   * TRANSPORT per hop (`htm` / `htu` are the hop's, the nonce the
   * origin's), never here.
   */
  dpop?: OAuth2DpopProofMaterial;
  /**
   * The auth this send applies and where it came from — the request's
   * own config or the ancestor pool entry its Inherit resolved to.
   * Resolve-time attribution the executor stamps on the snapshot
   * (success and error alike); absent when the request's own auth is
   * `none`.
   */
  auth?: ExecutedAuthAttribution;
  /**
   * The settings knobs an ANCESTOR supplied to this send — the
   * collection or folder each inherited value came from, in the HTTP
   * key order. Resolve-time attribution the executor stamps on the
   * snapshot (success and error alike); absent when every knob was
   * the request's own or the runtime default.
   */
  inheritedSettings?: InheritedSettingSource[];
  /**
   * The references this send carries AS WRITTEN — every `{{ref}}` no
   * scope answered, riding the wire verbatim (the resolver leaves them
   * literal). Resolve-time attribution the executor stamps on the
   * snapshot (success and error alike); absent when every reference
   * resolved. A secret manager's typed failure never rides: it refuses
   * the send instead.
   */
  sentAsWritten?: SentAsWrittenReference[];
}

export type { TotpUsage } from './totp-usage';

export interface ResolvedRequestOutcome {
  resolved: ResolvedRequest;
  /** Every TOTP vault entry the send used — the templates' at resolve,
   *  then LIVE: a code a script reads through `scope` joins the list,
   *  so a runner gates again after the pre-request chain and records
   *  after the wire (`totp-usage.ts`). */
  totpUsed: ReadonlyArray<TotpUsage>;
  /** The secret-manager references the copy path left literal in the
   *  resolved shape (`vault.X`) — a copied command carries the
   *  reference, never the value. Empty on a send. */
  secretManagerReferencesKept: ReadonlyArray<string>;
  /** What this send's scripts read through `oh.variables.get` /
   *  `oh.vault.get` — the resolver and context above, so a script sees
   *  exactly what a `{{ref}}` in the request would. */
  scope: ScriptVariableScope;
  /** `null` unless this device holds the send back (`leaf-hold.ts`);
   *  then what its resolution went without, for the runner to say. */
  held: HeldResolution | null;
}

export type { OAuthRefreshFn } from './oauth2-bundle';

export interface ResolveRequestOptions {
  workspaceId?: string;
  /** Tri-state: string pins an env, explicit `null` resolves with no
   *  environment, absent defers to the scope's active pointer. */
  environmentId?: string | null;
  stepCaptures?: ReadonlyMap<string, ReadonlyMap<string, string>>;
  /** Host hook to refresh an expired OAuth token before attaching it. */
  refreshOAuth?: OAuthRefreshFn;
  /**
   * Resolve the `kind: 'secret-manager'` vault entries the request
   * references through their providers (a provider may prompt). The
   * send paths do; the copy-as-command path passes `false` so a
   * resolved secret never enters a copied command (L3) and copying
   * never prompts — those references stay LITERAL in the resolved
   * shape (`{{vault.X}}`, named in `secretManagerReferencesKept`) and
   * never gate the copy on their own.
   */
  resolveSecretManager?: boolean;
  /** The send was asked from another device: it reads no vault entry
   *  of this host (`vault-reach.ts`). Absent = asked from this one. */
  offDevice?: boolean;
}

/** Thrown when a `{{ref}}` in the request REFUSES the send — a secret
 *  manager's typed failure (the core resolver's `refusesSend`), or any
 *  miss on the copy-as-command path, which never writes a literal it
 *  cannot name. A plain miss on a send never throws: the reference
 *  rides as written and the resolved shape names it. The message names
 *  every unresolved reference with its reason (the response pane
 *  renders the message as-is), and `errors` carries them structurally. */
export class UnresolvedRequestError extends Error {
  readonly errors: readonly ResolutionError[];
  constructor(message: string, errors: readonly ResolutionError[] = []) {
    super(message);
    this.name = 'UnresolvedRequestError';
    this.errors = errors;
  }
}

/**
 * The gate's refusal, one line per unresolved reference with its hint
 * — a secret manager's typed failure (authorize, fix the reference,
 * make it available here) reads apart from a plain miss. On the
 * copy-as-command path a secret-manager entry is not a miss at all:
 * its value is resolved only when sending and never enters a copied
 * command, so those references say exactly that.
 */
export function unresolvedRequestMessage(
  errors: readonly ResolutionError[],
  secretManagerNamesKeptUnresolved?: ReadonlySet<string>,
): string {
  if (errors.length === 0) {
    return `${UNRESOLVED_REQUEST_LEAD} Define them in vault, environment, collection, workspace, or a live workflow before sending.`;
  }
  return `${UNRESOLVED_REQUEST_LEAD} ${unresolvedReferenceLines(errors, secretManagerNamesKeptUnresolved).join(' ')}`;
}

export async function resolveRequest(
  request: Request,
  options: ResolveRequestOptions,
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
  const { auth: effectiveAuth, attribution: authAttribution } = resolveRequestAuth(request, scopeWorkspaceId);
  // The settings knobs cascade over the same chain — the request's own
  // defined knob wins, an absent one reads the nearest ancestor that
  // sets it (THE core rule). The effective knobs compose the tail of
  // the resolved request below, and an inherited SNI template passes
  // the gate exactly like the request's own.
  const { settings, attribution: settingsAttribution } = resolveRequestSettings('http', request, scopeWorkspaceId);
  const gated: Request = { ...request, ...settings, auth: effectiveAuth };

  // The secret-manager entries this send may resolve are exactly the
  // names its templates reference — the effective request's, so an
  // inherited bearer's `{{vault.X}}` counts and a disabled row's does
  // not. Nothing else is ever probed or prompted for.
  const secretNames =
    options.resolveSecretManager === false
      ? undefined
      : collectTemplateVariableNames(collectRequestTemplateStrings(gated));
  // The collection the leaf lives in, off the same ancestor chain the
  // auth walk uses — the tree index, never the request's stored path.
  // Its variables are the send's collection scope, and it is the unit
  // trust at arrival may hold.
  const collectionId = collectionUidForRequest(request, scopeWorkspaceId);
  // Trust at arrival, read ONCE for this send (`leaf-hold.ts`): a held
  // send resolves through the held lookups below, reads no token in
  // `applyAuth`, names no vault entry by a setting, and its runner runs
  // no script of it.
  const held = await readLeafHeld(scopeWorkspaceId, collectionId);
  const dial = settingsUnderHold(held, settings);
  // The same-device law (`vault-reach.ts`): a send asked from another
  // device reads no vault entry. A held send reads none already, and
  // names what it took under the hold's own line.
  const offDevice = options.offDevice === true && !held;
  const { resolver, context: scope } = await buildResolver(
    options.workspaceId,
    options.stepCaptures,
    secretNames,
    options.environmentId,
    held || offDevice,
  );
  const context = { collectionId, environmentId: options.environmentId };
  const hold = held ? holdLookups(lookupsOf(resolver, context)) : null;
  const withheld = offDevice ? withholdVault(lookupsOf(resolver, context)) : null;
  const lookups = hold ?? withheld ?? lookupsOf(resolver, context);
  const took: TookReference | undefined =
    hold === null ? undefined : (error) => hold.took(error.namespace, error.variableName);

  // The gate: a `{{ref}}` no scope answers rides AS WRITTEN (the
  // resolver leaves it literal; the send names it in `sentAsWritten`
  // and the response says what the server made of it), while a secret
  // manager's typed failure refuses the send — one rule by reason, the
  // core resolver's `refusesSend`, the session kinds' too. A reference
  // a held send's lookups took rides the same way, under its own line.
  const resolvable = isRequestResolvable(gated, lookups.flat, lookups.scoped);
  const secretManagerReferencesKept: string[] = [];
  let sentAsWritten: SentAsWrittenReference[] | undefined;
  if (!resolvable) {
    const collected = collectRequestResolutionErrors(gated, lookups.flat, lookups.scoped);
    const errors = withheld === null ? collected : withheld.named(collected);
    // The copy-as-command path never resolves a secret-manager entry:
    // its references stay literal and gate nothing on their own (the
    // copied command carries the reference, never the value); beside a
    // real miss they are named for what they are, not as misses — and
    // a copied command never carries a miss it cannot name, so any
    // other miss still refuses the copy.
    const copying = options.resolveSecretManager === false;
    const keptUnresolved = new Set(
      copying ? scope.vault.secrets.filter((s) => s.kind === 'secret-manager').map((s) => s.name) : [],
    );
    const isKept = (error: ResolutionError): boolean =>
      (error.namespace === 'vault' || error.namespace === null) && keptUnresolved.has(error.variableName);
    const refuses = copying ? errors.some((error) => !isKept(error)) : batchRefusesSend(errors);
    if (refuses) {
      // A refusal names a reference the hold took under the hold's line.
      const named = took === undefined ? errors : underHeldHint(errors, took);
      throw new UnresolvedRequestError(unresolvedRequestMessage(named, keptUnresolved), named);
    }
    if (copying) {
      for (const error of errors) secretManagerReferencesKept.push(error.reference);
    } else {
      sentAsWritten = sentAsWrittenOf(errors, took);
    }
  }

  // A path parameter the URL names and no row fills rides AS WRITTEN —
  // the `:name` segment stays on the wire and the send names it beside
  // the references above, the one posture for every miss. The copy
  // path carries the literal too; nothing to name there.
  const pathParamsAsWritten = missingPathParamKeys(request.url, request.pathParams);
  if (pathParamsAsWritten.length > 0 && options.resolveSecretManager !== false) {
    sentAsWritten = [...(sentAsWritten ?? []), ...pathParamsAsWrittenOf(pathParamsAsWritten)];
  }

  // Every kind:'totp' entry this send consumes — the templates' now,
  // the scripts' reads later through the same tracker.
  const totp = createTotpUsageTracker(scope.vault);

  const resolveStr = (s: string): string => {
    const result = resolveTemplate(s, lookups.flat, lookups.scoped);
    totp.observe(result.variables);
    return result.result;
  };

  // ── URL: path params substituted (each value a template field,
  //    resolved once per name, encoded as one segment), then the
  //    query params ──
  const pathParams = resolvePathParams(request, resolveStr);
  const pathValues = pathParamSubstitutions(pathParams, pathParamsAsWritten);
  let resolvedUrl = substitutePathParams(request.url, (name) => pathValues.get(name) ?? null, resolveStr);
  const enabledParams = request.params
    .filter((p) => (p.enabled ?? true) && p.key.trim())
    .map((p) => ({ key: resolveStr(p.key), value: resolveStr(p.value) }));

  // ── Headers ──
  const headers: Array<{ key: string; value: string }> = request.headers
    .filter((h) => (h.enabled ?? true) && h.key.trim())
    .map((h) => ({ key: resolveStr(h.key), value: resolveStr(h.value) }));

  // ── Auth folds into headers/params ──
  const applied = await applyAuth(effectiveAuth, headers, enabledParams, resolveStr, {
    workspaceId: scope.workspaceId ?? undefined,
    refreshOAuth: options.refreshOAuth,
    held,
  });

  // SigV4 credentials resolve here but sign at execute time — see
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

  // Digest credentials resolve here but answer the challenge at the
  // wire — see {@link ResolvedRequest.digest}.
  const digest: (DigestCredentials & { disableRetry?: boolean }) | undefined =
    effectiveAuth.type === 'digest' && !effectiveAuth.disabled
      ? {
          username: resolveStr(effectiveAuth.username),
          password: resolveStr(effectiveAuth.password),
          ...(effectiveAuth.disableRetry === true ? { disableRetry: true } : {}),
        }
      : undefined;

  // OAuth1 credentials resolve here but sign at execute time — see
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

  // Hawk credentials resolve here but sign at execute time — see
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

  // EdgeGrid credentials resolve here but sign at execute time — see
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

  // ASAP config resolves here but mints at execute time — see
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

  // JWT Bearer config resolves here but mints at execute time — see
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

  // HTTP Message Signature config resolves here but signs at execute
  // time — see {@link ResolvedRequest.httpSignature}.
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

  // Append params after auth — api-key-in-query lives in enabledParams.
  resolvedUrl = appendQueryParams(resolvedUrl, enabledParams);

  // ── Client certificate (ref → PEM against the local vault) ──
  const clientCertificate = resolveClientCertificate(dial.settings.clientCertificateRef, scope.vault);
  // ── SNI override — a template like the URL; an empty resolution
  //    reads as no override ──
  const sniServerName = settings.sniServerName !== undefined ? resolveStr(settings.sniServerName).trim() : '';

  // ── Proxy credential (ref → user:password against the local vault) ──
  const proxyCredential = resolveProxyCredential(dial.settings.proxyCredentialRef, scope.vault);

  // ── Trust anchors (the workspace the run resolved against + this device) ──
  // Same workspace pin the cookie jar keys on: an unpinned send
  // resolved against the runtime-Active workspace.
  const trustAnchors = getTrustAnchorsForSend(scope.workspaceId ?? peekActiveWorkspaceId());

  // ── Body ──
  const resolvedBody = buildResolvedBody(request.body, resolveStr);

  // Ensure a Content-Type matches the body shape if the user didn't set
  // one. Skipped for `none`, `form` (set by the urlencoded encoder), and
  // `multipart` (set by the host with a generated boundary).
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
      ...(pathParams.length > 0 ? { pathParams } : {}),
      body: resolvedBody,
      // Every knob below is the EFFECTIVE value — the request's own,
      // else the nearest ancestor's, else absent (the runtime default).
      credentialsMode: settings.credentialsMode === 'include' ? 'include' : 'omit',
      followRedirects: settings.followRedirects,
      sslVerification: settings.sslVerification,
      tlsMinVersion: settings.tlsMinVersion,
      tlsMaxVersion: settings.tlsMaxVersion,
      tlsCipherSuites: settings.tlsCipherSuites,
      ...(sniServerName !== '' ? { sniServerName } : {}),
      ...(trustAnchors !== undefined
        ? {
            trustedRootsPem: trustAnchors.pems,
            trustAnchorCounts: { workspace: trustAnchors.workspace, device: trustAnchors.device },
          }
        : {}),
      httpVersion: settings.httpVersion,
      resolveToAddress: settings.resolveToAddress,
      ...clientCertificate,
      proxyMode: settings.proxyMode,
      proxyUrl: settings.proxyUrl,
      ...proxyCredential,
      unixSocketPath: settings.unixSocketPath,
      // The jar is keyed by the workspace the run resolved against, so
      // sessions never bleed across workspaces. An unpinned send
      // resolved against the runtime-Active workspace's mirrors, so its
      // jar key is that workspace's id — the same key the jar
      // inspection RPCs resolve an omitted workspaceId to.
      ...(settings.cookieJar === true ? { cookieJarKey: scope.workspaceId ?? getActiveWorkspaceId() } : {}),
      timeoutMs: settings.timeoutMs,
      maxResponseBytes: settings.maxResponseBytes,
      maxRedirects: settings.maxRedirects,
      followOriginalHttpMethod: settings.followOriginalHttpMethod,
      followAuthorizationHeader: settings.followAuthorizationHeader,
      ...(awsSigV4 ? { awsSigV4 } : {}),
      ...(digest ? { digest } : {}),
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
    },
    totpUsed: totp.used,
    secretManagerReferencesKept,
    scope: scriptScopeOverResolver(resolver, context, scope.vault, totp, lookups),
    held: held ? { oauthToken: applied.oauthTokenHeld === true, entries: dial.entries } : null,
  };
}

/**
 * The path parameters the URL names, in path order, each with its row's
 * value resolved — a name no row fills carries the empty string (the
 * script snapshot's read-only list says what the send had).
 */
export function resolvePathParams(
  request: Request,
  resolveStr: (s: string) => string,
): Array<{ key: string; value: string }> {
  const rows = new Map((request.pathParams ?? []).map((p) => [p.key, p.value]));
  return parsePathParamNames(request.url).map(({ name }) => ({ key: name, value: resolveStr(rows.get(name) ?? '') }));
}

/**
 * The values `substitutePathParams` puts on the wire: every resolved
 * row but the as-written names, so a `:name` no row fills keeps its
 * text instead of becoming an empty segment. Both executors fold
 * through this.
 */
export function pathParamSubstitutions(
  pathParams: ReadonlyArray<{ key: string; value: string }>,
  asWritten: readonly string[],
): Map<string, string> {
  const skip = new Set(asWritten);
  return new Map(pathParams.filter((p) => !skip.has(p.key)).map((p) => [p.key, p.value]));
}

interface ApplyAuthOptions {
  workspaceId?: string;
  refreshOAuth?: OAuthRefreshFn;
  /** The send is held back on this device: its OAuth token is not read. */
  held?: boolean;
}

/** What `applyAuth` hands back beyond the folded headers / params:
 *  the DPoP proof material when the oauth2 bundle is key-bound, and
 *  the word that a held send's token was not read. */
export interface AppliedAuth {
  dpop?: OAuth2DpopProofMaterial;
  oauthTokenHeld?: true;
}

/**
 * Auth contributions REPLACE a same-key user header rather than
 * duplicating it (duplicate `Authorization` values would combine on
 * the wire into garbage). The Headers tab mirrors this: a user row
 * that collides with the auth-generated header renders struck through.
 */
function setAuthHeader(headers: Array<{ key: string; value: string }>, key: string, value: string): void {
  const lower = key.toLowerCase();
  for (let i = headers.length - 1; i >= 0; i--) {
    if (headers[i].key.toLowerCase() === lower) headers.splice(i, 1);
  }
  headers.push({ key, value });
}

export async function applyAuth(
  auth: AuthConfig,
  headers: Array<{ key: string; value: string }>,
  params: Array<{ key: string; value: string }>,
  resolveStr: (s: string) => string,
  opts: ApplyAuthOptions,
): Promise<AppliedAuth> {
  // `disabled` suspends the contribution without discarding the config
  // (the Headers table's auth-row checkbox drives it).
  if (auth.disabled || auth.type === 'none' || auth.type === 'inherit') return {};
  if (auth.type === 'basic') {
    const u = resolveStr(auth.username);
    const p = resolveStr(auth.password);
    // RFC 7617 mandates UTF-8. Encode the pair as UTF-8 bytes then
    // base64 the bytes so non-ASCII credentials (`pässwörd`) don't throw.
    const token = encodeBase64Bytes(new TextEncoder().encode(`${u}:${p}`));
    setAuthHeader(headers, 'Authorization', `Basic ${token}`);
    return {};
  }
  if (auth.type === 'bearer') {
    setAuthHeader(headers, 'Authorization', `Bearer ${resolveStr(auth.token)}`);
    return {};
  }
  if (auth.type === 'api-key') {
    const k = resolveStr(auth.key);
    const v = resolveStr(auth.value);
    if (auth.in === 'header') setAuthHeader(headers, k, v);
    else params.push({ key: k, value: v });
    return {};
  }
  if (auth.type === 'aws-sigv4') {
    // Nothing folds here — SigV4 signs the FINAL wire shape at execute
    // time (see ResolvedRequest.awsSigV4); the resolver only resolves
    // the credential templates.
    return {};
  }
  if (auth.type === 'digest') {
    // Nothing folds here either — digest is challenge/response, so the
    // honoring transport derives the Authorization header from the
    // target's 401 (see ResolvedRequest.digest); the resolver only
    // resolves the credential templates.
    return {};
  }
  if (auth.type === 'oauth1') {
    // Nothing folds here — OAuth1 signs the FINAL wire shape at execute
    // time (see ResolvedRequest.oauth1); the resolver only resolves the
    // credential templates.
    return {};
  }
  if (auth.type === 'hawk') {
    // Nothing folds here — Hawk signs the FINAL wire shape at execute
    // time (see ResolvedRequest.hawk); the resolver only resolves the
    // credential templates.
    return {};
  }
  if (auth.type === 'edgegrid') {
    // Nothing folds here — EdgeGrid signs the FINAL wire shape at
    // execute time (see ResolvedRequest.edgegrid); the resolver only
    // resolves the credential templates.
    return {};
  }
  if (auth.type === 'asap') {
    // Nothing folds here — the ASAP token mints at execute time (see
    // ResolvedRequest.asap); the resolver only resolves the config
    // templates.
    return {};
  }
  if (auth.type === 'jwt') {
    // Nothing folds here — the JWT mints at execute time (see
    // ResolvedRequest.jwt); the resolver only resolves the config
    // templates.
    return {};
  }
  if (auth.type === 'http-signature') {
    // Nothing folds here — the signature is derived at execute time
    // over the FINAL wire shape (see ResolvedRequest.httpSignature);
    // the resolver only resolves the config templates.
    return {};
  }
  if (auth.type === 'oauth2') {
    // Access tokens live in the per-workspace token store. Fetch the
    // bundle, renew if expired + renewable without a user agent (a
    // refresh token, or a grant that re-runs from the config) + a host
    // refresh hook are available, then attach `Authorization: <type>
    // <access_token>`. The hook owns its failure semantics: returning
    // `null` means a recoverable refresh failure (we attach the stale
    // bundle so the target's 401 is the actionable signal); throwing
    // means an unexpected error the caller should surface. A held send
    // reads no bundle at all and goes with no token.
    if (opts.held) return { oauthTokenHeld: true };
    const bundle = await acquireOAuth2Bundle(auth, {
      ...(opts.workspaceId !== undefined ? { workspaceId: opts.workspaceId } : {}),
      ...(opts.refreshOAuth !== undefined ? { refreshOAuth: opts.refreshOAuth } : {}),
    });
    if (bundle) {
      const dpopKey = boundDpopKeyOf(bundle);
      if (dpopKey !== undefined) {
        // A DPoP-bound token MUST ride `Authorization: DPoP` (RFC 9449
        // §7.1) — the binding wins the scheme over a set prefix and
        // over query mode; the transport mints the proof per hop.
        setAuthHeader(headers, 'Authorization', `${DPOP_TOKEN_TYPE} ${bundle.accessToken}`);
        return { dpop: { key: dpopKey, accessToken: bundle.accessToken } };
      }
      if (auth.sendAs === 'query') {
        params.push({ key: 'access_token', value: bundle.accessToken });
      } else {
        setAuthHeader(headers, 'Authorization', oauth2AuthorizationValue(auth, bundle));
      }
    }
  }
  return {};
}

/**
 * Build the resolved body payload. Exhaustive over the discriminated
 * union — every variant runs its templatable fields through `resolveStr`
 * so the wire body never carries a literal `{{ref}}`. Disabled rows on
 * form / multipart are carried with `enabled: false` (the wire boundary
 * filters them) and skip `resolveStr` so they can't burn TOTP cooldown.
 */
export function buildResolvedBody(body: RequestBody, resolveStr: (s: string) => string): RequestBody {
  switch (body.type) {
    case 'none':
      return { type: 'none' };
    case 'json':
      return { type: 'json', content: resolveStr(body.content) };
    case 'xml':
      return { type: 'xml', content: resolveStr(body.content) };
    case 'text':
      return body.rawFormat !== undefined
        ? { type: 'text', content: resolveStr(body.content), rawFormat: body.rawFormat }
        : { type: 'text', content: resolveStr(body.content) };
    case 'graphql': {
      const resolved: RequestBody = { type: 'graphql', content: resolveStr(body.content) };
      if (body.graphqlVariables !== undefined) resolved.graphqlVariables = resolveStr(body.graphqlVariables);
      if (body.operationName !== undefined) resolved.operationName = body.operationName;
      return resolved;
    }
    case 'form': {
      const resolvedParts: FormField[] = body.formParts.map((part) => {
        if (part.enabled === false) return { ...part };
        return { ...part, key: resolveStr(part.key), value: resolveStr(part.value) };
      });
      return { type: 'form', formParts: resolvedParts };
    }
    case 'multipart': {
      const resolvedParts: MultipartPart[] = body.multipartParts.map((part) => {
        if (part.enabled === false) return part;
        const name = resolveStr(part.name);
        if (part.kind === 'text') {
          return { kind: 'text', uid: part.uid, name, value: resolveStr(part.value), enabled: part.enabled };
        }
        return { kind: 'file', uid: part.uid, name, fileRefs: part.fileRefs, enabled: part.enabled };
      });
      return { type: 'multipart', multipartParts: resolvedParts };
    }
    default: {
      const _exhaustive: never = body;
      void _exhaustive;
      return { type: 'none' };
    }
  }
}

/**
 * Default Content-Type for the resolved body shape. `null` for variants
 * whose Content-Type is set elsewhere (`form`, `multipart`, `none`). For
 * `text` the rawFormat hint picks `text/javascript` / `text/html`.
 */
export function defaultContentType(body: RequestBody): string | null {
  switch (body.type) {
    case 'json':
      return 'application/json';
    case 'xml':
      return 'application/xml';
    case 'text':
      if (body.rawFormat === 'javascript') return 'text/javascript';
      if (body.rawFormat === 'html') return 'text/html';
      return 'text/plain';
    case 'graphql':
      return 'application/json';
    default:
      return null;
  }
}
