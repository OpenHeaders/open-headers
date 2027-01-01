/**
 * gRPC call setup — what a gRPC request brings to ANY exchange with its
 * server, prepared once and asked by both exchanges the request has: a
 * call of one of its methods (`execute.ts`) and an ask of the server
 * for its own definition (`reflect.ts`). Host-neutral, the executor's
 * own pipeline: the 4-scope template resolution HTTP sends ride (the
 * oracle's, or a host-injected one for page realms), the settings
 * cascade over the ancestor chain, the address, the session credential
 * resolved over the ancestor pool, the TLS and dial policies, the
 * metadata rows, and the device's hold read at its two seats.
 *
 * Two steps, because a call's hooks run between them and a credential
 * is made for one path:
 *
 *   1. {@link prepareGrpcCallSetup} — everything resolved, nothing
 *      minted. The exchange then resolves what is its own through
 *      `resolve` (a call's message), so every miss lands in the one
 *      batch `target()` gates.
 *   2. `usedCodesRefusal()` and `mintCredential(path, metadata)` —
 *      the one-time-code gate, then the credential made for the path
 *      onto the metadata as it stands (a call's Before invoke hook may
 *      have rewritten it; a signature covers the path, so an exchange
 *      that dials two paths mints for each).
 *
 * Failure discipline is the executor's: a refusal is a sentence the
 * exchange puts on its own answer with `attribution()`, never a throw.
 */

import type { AuthCarrier } from '@openheaders/core/auth-inheritance';
import type { SettingsCarrier } from '@openheaders/core/settings-inheritance';
import { NO_TOTP_COOLDOWN, type TotpCooldownPlane, type TotpUsageTracker } from '@openheaders/core/totp';
import type { ExecutedGrpcSnapshot, ExecutedHeldBack, GrpcRequest } from '@openheaders/core/types';
import { collectTemplateStringsDeep, type UnresolvedReferences } from '@openheaders/core/variables';
import { peekActiveWorkspaceId } from '../../workspace/extension-workspace-store';
import { sessionDialPolicy } from '../dial-policy';
import {
  type ResolvedRequestSettings,
  resolveRequestSettings,
  resolveSessionAuth,
} from '../request-exec/ancestor-chain';
import { settingsUnderHold } from '../request-exec/leaf-hold';
import type { OAuthRefreshFn } from '../request-exec/oauth2-bundle';
import type { ScriptScopeResolution } from '../request-exec/script-scope';
import { type SessionHold, sessionUnderHold } from '../request-exec/session-hold';
import {
  buildOracleSessionResolution,
  NO_WORKSPACE_VARIABLE_LAYER,
  type SessionPrepare,
  type SessionReferencesSecret,
  type SessionResolve,
  type SessionTakeWorkspaceVariable,
} from '../request-exec/session-resolution';
import {
  batchRefusesSend,
  sentAsWrittenAttribution,
  UNRESOLVED_REQUEST_LEAD,
  unresolvedReferencesMessage,
} from '../request-exec/unresolved-references';
import { mintSessionCredential, resolveSessionCredential } from '../session-credential';
import { sessionTlsPolicy } from '../tls-policy';
import { getTrustAnchorsForSend } from '../trust-anchors';
import type { GrpcScriptChains } from './script-plane';
import type { GrpcTransportHeader, GrpcTransportStreamRequest } from './transport';

/** Metadata keys the transport owns — user rows carrying them are
 *  dropped rather than colliding with the wire ceremony. */
const RESERVED_METADATA_KEYS = new Set(['content-type', 'te', 'grpc-timeout']);

/** Whether a metadata key is one an exchange may carry — never a
 *  pseudo-header, never one of the transport's own. */
export function isCallerMetadataKey(key: string): boolean {
  return !key.startsWith(':') && !RESERVED_METADATA_KEYS.has(key.toLowerCase());
}

export interface GrpcCallSetupOptions {
  /** `null` = the runtime-Active workspace via the module mirrors;
   *  a string pins that workspace's scopes (forwarded sends). */
  workspaceId: string | null;
  /** Tri-state: string pins an env, explicit `null` resolves with no
   *  environment, absent defers to the scope's active pointer. */
  environmentId: string | null | undefined;
  /** The exchange was asked from another device: the setup's own
   *  resolution reads no vault entry of this host (`vault-reach.ts`). */
  offDevice?: boolean;
  /** Host hook renewing an expired OAuth 2.0 token before the exchange
   *  attaches it; absent = the stored bundle attaches as it is. */
  refreshOAuth?: OAuthRefreshFn;
  /**
   * Host-injected template resolution — for surfaces whose variable
   * scopes live OUTSIDE the oracle module mirrors (the extension
   * workbench page executes in-page against the renderer mirrors, so
   * the oracle entity stores are empty there — the session executors'
   * seam). When present the setup builds NO resolver of its own: this
   * function resolves every template of the exchange (target, metadata,
   * a call's message), adding every unresolved reference to the
   * caller's collector with its reason. `workspaceId` /
   * `environmentId` are then the injector's concern — the closure
   * carries its own scope context.
   */
  resolution?: SessionResolve;
  /** Host-injected pre-pass before the exchange's templates resolve (the
   *  `resolution` twin): the secret-manager entries they reference,
   *  asked of the host's broker. Absent = nothing to prepare. */
  prepareResolution?: SessionPrepare;
  /** Host-injected write half (the `resolution` twin): a workspace
   *  variable one of a call's hooks wrote, put into the layer the
   *  closure resolves through. Absent = the injector keeps no such layer. */
  takeWorkspaceVariable?: SessionTakeWorkspaceVariable;
  /** Host-injected "names a secret-manager entry" check (the
   *  `resolution` twin): a metadata pair or a call's composed message
   *  whose template does is stamped secret-bearing so the timeline masks
   *  it (the Secret Providers plan's L3). Absent = nothing is stamped. */
  referencesSecret?: SessionReferencesSecret;
  /**
   * Host-injected TOTP cooldown plane (the `resolution` twin): the
   * per-batch tracker the closure feeds, the gate and the record over
   * the host's store — a page realm asks its service worker's. Absent
   * with an injected resolution = no gate, no record.
   */
  totp?: TotpCooldownPlane;
  /**
   * Host-injected hold (the `resolution` twin): this device holds the
   * exchange back, and the injected halves already answer nothing it
   * keeps secret (`session-hold.ts`). Absent with an injected
   * resolution = not held; the setup's own resolution reads the record
   * itself.
   */
  held?: SessionHold;
  /** Host-injected ancestor auth chain (outer → inner) — for page
   *  realms whose oracle mirrors are empty (the `resolution` twin);
   *  absent = the setup walks the tree index. */
  authChain?: readonly AuthCarrier[];
  /** Host-injected ancestor settings carriers (outer → inner) — for
   *  page realms whose oracle mirrors are empty (the `authChain` twin);
   *  absent = the setup walks the tree index. */
  settingsChain?: readonly SettingsCarrier[];
}

/** What the exchange itself brings to the setup. */
export interface GrpcCallSetupAsker {
  /** The templates the exchange will resolve — the pre-pass asks a
   *  secret manager for the entries they name and for nothing else. */
  templates: readonly string[];
  /** The exchange's script chains, composed where the device's hold is
   *  read (a held exchange runs none and says which); `null` = an
   *  exchange that runs no script. */
  composeScriptChains: (() => GrpcScriptChains) | null;
}

/** The templates of everything a request brings to any exchange — its
 *  own strings but the message a call alone composes. */
export function grpcDialTemplates(request: GrpcRequest): string[] {
  const { message: _message, ...dial } = request;
  return collectTemplateStringsDeep(dial);
}

/** The resolve-time stamps every settled answer carries — the auth the
 *  exchange applied, the settings an ancestor supplied, the references
 *  it carried as written, and what a held exchange went without. */
export type GrpcCallAttribution = Pick<
  ExecutedGrpcSnapshot,
  'auth' | 'inheritedSettings' | 'sentAsWritten' | 'heldBack'
>;

/** The dial as the transport seam reads it, less what one exchange
 *  decides for itself: its authority, its path, its metadata, its deadline. */
export type GrpcCallDial = Omit<GrpcTransportStreamRequest, 'authority' | 'path' | 'metadata' | 'timeoutMs'>;

export type GrpcMintedMetadata =
  | { ok: true; metadata: GrpcTransportHeader[]; secretMetadataKeys: string[] }
  | { ok: false; error: string };

export interface GrpcCallSetup {
  /** Resolve one more template of the exchange into the setup's batch —
   *  its misses are gated by `target()`, its codes by `usedCodesRefusal()`. */
  resolve(template: string): string;
  /** Whether templates name a secret-manager entry (names only). */
  referencesSecret: SessionReferencesSecret;
  /** The resolution a call's hooks read variables through. */
  scriptResolution: ScriptScopeResolution;
  /** The exchange's one-time-code batch; `null` where no plane tracks. */
  usedCodes: TotpUsageTracker | null;
  /** `null` unless this device holds the exchange back. */
  hold: SessionHold | null;
  /** What a held exchange went without; `undefined` when nothing. */
  heldBack: ExecutedHeldBack | undefined;
  /** The chains a call's hooks run from; `null` mounts no script plane. */
  scriptChains: GrpcScriptChains | null;
  /** The effective settings — the request's own over its ancestors'. */
  settings: ResolvedRequestSettings<'grpc'>['settings'];
  dial: GrpcCallDial;
  /** The request's own metadata rows, resolved, the transport's keys dropped. */
  metadata: GrpcTransportHeader[];
  /** The keys among `metadata` whose templates named a secret-manager
   *  entry — the names side of the redaction law (L3). */
  secretMetadataKeys: string[];
  /** The stamps as they stand now — read at each settle. */
  attribution(): GrpcCallAttribution;
  /**
   * The gate and the address — one rule by reason, the HTTP send's: a
   * secret manager's typed failure refuses the exchange, every other
   * miss rides as written; then the scheme-free authority, refused
   * when empty.
   */
  target(): { authority: string } | { error: string };
  /** A code already used inside its window refuses the exchange with
   *  the HTTP send's wording; `null` = go on. */
  usedCodesRefusal(): Promise<string | null>;
  /** The server read the exchange's codes — a response head arrived. */
  recordUsedCodes(): void;
  /**
   * The credential made for `path` onto `metadata` — an OAuth 2.0 token
   * read from the store, a JWT stamped with this instant, a signature
   * over the path. A row already carrying the same key wins: adding
   * beside it would send the field twice. A held exchange and one with
   * no credential come back as given.
   */
  mintCredential(path: string, metadata: readonly GrpcTransportHeader[]): Promise<GrpcMintedMetadata>;
}

export type GrpcCallSetupResult =
  | { ok: true; setup: GrpcCallSetup }
  | { ok: false; error: string; attribution: GrpcCallAttribution };

export async function prepareGrpcCallSetup(
  request: GrpcRequest,
  options: GrpcCallSetupOptions,
  asker: GrpcCallSetupAsker,
): Promise<GrpcCallSetupResult> {
  // ── Variable resolution (the HTTP sends' exact pipeline) ──
  // An injected resolution short-circuits the oracle-side resolver
  // entirely — the host's closure carries its own scope context (and
  // no vault: the client-certificate ref then passes through bare).
  const oracleResolution =
    options.resolution === undefined ? await buildOracleSessionResolution(request, options) : null;
  const resolveWith = options.resolution ?? oracleResolution?.resolve;
  if (resolveWith === undefined) {
    return { ok: false, error: 'No template resolution available for this call.', attribution: {} };
  }
  // The workspace trust list rides the session dial — the pin the
  // scope resolved against, else the runtime-Active one.
  const trustedRootsPem = getTrustAnchorsForSend(options.workspaceId ?? peekActiveWorkspaceId())?.pems;
  // The pre-pass: the exchange's own strings name the secret-manager
  // entries it resolves — a provider may prompt; nothing the exchange
  // never references is asked.
  const prepare: SessionPrepare = oracleResolution?.prepare ?? options.prepareResolution ?? (() => null);
  await prepare(asker.templates);
  const referencesSecret: SessionReferencesSecret =
    oracleResolution?.referencesSecret ?? options.referencesSecret ?? (() => false);
  const totp = oracleResolution?.totp ?? options.totp ?? NO_TOTP_COOLDOWN;
  const takeWorkspaceVariable =
    oracleResolution?.takeWorkspaceVariable ?? options.takeWorkspaceVariable ?? NO_WORKSPACE_VARIABLE_LAYER;
  // Trust at arrival as the resolution read it for this exchange.
  const hold = oracleResolution !== null ? oracleResolution.held : (options.held ?? null);
  let heldBack: ExecutedHeldBack | undefined;
  const unresolved: UnresolvedReferences = new Map();
  // The exchange's TOTP batch: every code it carries — the templates'
  // here, a call's Before invoke reads through the same tracker — gated
  // before the wire, recorded once a response head arrived (an exchange
  // that never reached the server burned nothing).
  const usedCodes = totp.tracker();
  const resolve = (template: string): string => resolveWith(template, unresolved, usedCodes);

  // The settings knobs cascade over the ancestor chain — the request's
  // own defined knob wins, an absent one reads the nearest ancestor
  // that sets it (THE core rule; the injected chain serves page realms
  // whose oracle mirrors are empty). Every knob below reads the
  // EFFECTIVE value; the ancestor-supplied ones stamp the answer. A
  // held exchange whose resolution reads a vault names no entry of it
  // by a setting (`leaf-hold.ts`); an injected resolution reads none,
  // held or not, and its settings stay as resolved.
  const { settings: effective, attribution: inheritedSettings } = resolveRequestSettings(
    'grpc',
    request,
    options.workspaceId,
    options.settingsChain,
  );
  const { settings, entries: entriesNotRead } = settingsUnderHold(
    oracleResolution !== null && hold !== null,
    effective,
  );

  const url = resolve(request.url);
  // Session credential — the request's own subset config, or Inherit
  // resolved over the ancestor pool chain (THE core rule; the injected
  // chain serves page realms whose oracle mirrors are empty). A
  // resolved type outside the gRPC mask fails the exchange by NAME —
  // never a silent none; every settled answer carries the attribution.
  const sessionAuth = resolveSessionAuth(
    'grpc',
    { uid: request.uid, path: request.path, url, auth: request.auth },
    options.workspaceId,
    options.authChain,
  );
  const authAttribution = sessionAuth.attribution;
  const attribution = (): GrpcCallAttribution => {
    const sentAsWritten = sentAsWrittenAttribution(unresolved, hold?.took);
    return {
      ...(authAttribution !== undefined ? { auth: authAttribution } : {}),
      ...(inheritedSettings !== undefined ? { inheritedSettings } : {}),
      ...(sentAsWritten !== undefined ? { sentAsWritten } : {}),
      ...(heldBack !== undefined ? { heldBack } : {}),
    };
  };
  if (sessionAuth.refusal !== null) return { ok: false, error: sessionAuth.refusal, attribution: attribution() };
  const authorityOverride = request.authority !== undefined ? resolve(request.authority).trim() : '';
  const tlsPolicy = sessionTlsPolicy({
    request: settings,
    trustedRootsPem,
    vault: oracleResolution?.vault,
    resolve,
  });
  const dialPolicy = sessionDialPolicy(settings, oracleResolution?.vault);
  const dial: GrpcCallDial = {
    tls: request.tls !== false,
    ...tlsPolicy,
    ...dialPolicy,
    ...(authorityOverride !== '' ? { authorityOverride } : {}),
    ...(settings.keepaliveIntervalMs !== undefined ? { keepaliveIntervalMs: settings.keepaliveIntervalMs } : {}),
    ...(settings.keepaliveTimeoutMs !== undefined ? { keepaliveTimeoutMs: settings.keepaliveTimeoutMs } : {}),
    ...(settings.unixSocketPath !== undefined ? { unixSocketPath: settings.unixSocketPath } : {}),
  };
  const metadata: GrpcTransportHeader[] = [];
  const secretMetadataKeys: string[] = [];
  for (const row of request.metadata) {
    if (row.enabled === false || !row.key.trim()) continue;
    const key = resolve(row.key);
    if (!isCallerMetadataKey(key)) continue;
    metadata.push({ key, value: resolve(row.value) });
    if (referencesSecret([row.key, row.value])) secretMetadataKeys.push(key);
  }
  // Auth injection — the resolved credential becomes an `authorization`
  // metadata pair (an api-key rides its own key) at the SAME resolve
  // pass user rows ride, so the injected value is host-neutral
  // (in-process and forwarded exchanges inject identically); it MINTS
  // once per path in `mintCredential`. The hooks' chains compose here
  // beside it, so a held exchange's one seat (`session-hold.ts`) takes
  // both: no hook runs, no token is read, and every settle says so.
  const session = sessionUnderHold(
    hold,
    asker.composeScriptChains !== null ? asker.composeScriptChains() : null,
    resolveSessionCredential(sessionAuth.auth, resolve),
    entriesNotRead,
  );
  const { credential } = session;
  heldBack = session.heldBack;
  // The names side of the redaction law: the credential whose template
  // names a secret-manager entry carries its value on the wire — its
  // keys are stamped so the timeline masks them.
  const credentialReferencesSecret = referencesSecret(collectTemplateStringsDeep(sessionAuth.auth));

  return {
    ok: true,
    setup: {
      resolve,
      referencesSecret,
      scriptResolution: { prepare, resolve: resolveWith, takeWorkspaceVariable },
      usedCodes,
      hold,
      heldBack,
      scriptChains: session.chains,
      settings,
      dial,
      metadata,
      secretMetadataKeys,
      attribution,
      target() {
        if (batchRefusesSend(unresolved.values())) {
          return { error: unresolvedReferencesMessage(UNRESOLVED_REQUEST_LEAD, unresolved) };
        }
        const authority = stripAuthorityScheme(url.trim());
        return authority ? { authority } : { error: 'URL is empty' };
      },
      usedCodesRefusal: async () => (usedCodes !== null ? await totp.refusal(usedCodes.used) : null),
      recordUsedCodes() {
        if (usedCodes !== null) totp.record(usedCodes.used);
      },
      async mintCredential(path, given) {
        const minted = given.map((m) => ({ key: m.key, value: m.value }));
        const secretKeys = [...secretMetadataKeys];
        if (credential === null) return { ok: true, metadata: minted, secretMetadataKeys: secretKeys };
        const authority = stripAuthorityScheme(url.trim());
        let wire: Awaited<ReturnType<typeof mintSessionCredential>>;
        try {
          wire = await mintSessionCredential(credential, {
            url: `${dial.tls ? 'https' : 'http'}://${authority}${path}`,
            headers: minted,
            ...(options.workspaceId !== null ? { workspaceId: options.workspaceId } : {}),
            ...(options.refreshOAuth !== undefined ? { refreshOAuth: options.refreshOAuth } : {}),
            now: new Date(),
          });
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : String(err) };
        }
        // A query placement never reaches a gRPC exchange — the mask
        // refused it by name — so the minted header pairs are the whole
        // credential, lowercased the way gRPC metadata keys ride.
        for (const pair of wire.headers) {
          const key = pair.key.toLowerCase();
          if (minted.some((m) => m.key.toLowerCase() === key)) continue;
          minted.push({ key, value: pair.value });
          if (credentialReferencesSecret) secretKeys.push(key);
        }
        return { ok: true, metadata: minted, secretMetadataKeys: secretKeys };
      },
    },
  };
}

/**
 * The schema's authority is scheme-free, but a pasted target often
 * carries one — strip the schemes users actually paste rather than
 * failing the connect on a malformed authority. The TLS question
 * stays with the editor's lock flag.
 */
export function stripAuthorityScheme(url: string): string {
  return url.replace(/^(?:grpcs?|https?):\/\//i, '').replace(/\/+$/, '');
}
