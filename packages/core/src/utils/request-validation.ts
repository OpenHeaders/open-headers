/**
 * Request completeness validation — shared between desktop and extension.
 *
 * Mirrors the rule-validation pattern: a pure function that answers the
 * single question "does this request have enough set to actually send?"
 *
 * Incomplete requests can still be saved and edited — they just can't
 * be executed. The executor rejects an empty URL at the wire boundary;
 * this helper lets upstream surfaces (Live Workflow steps, manual send
 * buttons) refuse to even try, and render the
 * right UI hint instead of a generic "Failed to fetch."
 *
 * Completeness rules:
 *   - URL required (non-empty after trim). A templated URL (`{{env.X}}`)
 *     counts as present — resolution happens at execute time.
 *   - A path parameter the URL names (`/:id`) with no value row does
 *     NOT make the request incomplete: the executors send the segment
 *     as written (`:id` on the wire) and name it in the snapshot's
 *     `sentAsWritten`, the posture an unresolved `{{ref}}` has.
 *     {@link missingPathParamKeys} is that list.
 *   - Method is always set (schema enforces the picklist). No check needed.
 *   - Body has no must-fill-in fields — empty bodies are valid for every
 *     BodyType.
 *   - Auth per variant:
 *     · `none` / `inherit`            — always complete.
 *     · `basic`                        — `username` non-empty (password may be blank).
 *     · `bearer`                       — `token` non-empty.
 *     · `api-key`                      — `key` and `value` non-empty.
 *     · `oauth2`                       — schema already pins `credentialRef`,
 *                                        `tokenEndpoint`, `clientId` via
 *                                        `minLength(1)`, so any persisted
 *                                        OAuth2 config is structurally
 *                                        complete. Whether a TOKEN has
 *                                        been obtained is a runtime state
 *                                        (see oauth-token-store), not a
 *                                        request-completeness concern.
 *     · `digest`                       — `username` non-empty (password may
 *                                        be blank), mirroring basic.
 *     · `oauth1`                       — `consumerKey` non-empty (the one
 *                                        param every signed request must
 *                                        carry; an empty consumer secret
 *                                        is a legal signing key); the RSA
 *                                        family also needs `privateKey`.
 *     · `hawk`                         — `authId` non-empty (the one
 *                                        attribute every Hawk header must
 *                                        carry; an empty key is a legal
 *                                        HMAC key).
 *     · `jwt`                          — the family's signing key
 *                                        non-empty: `secret` for HS*,
 *                                        `privateKey` for RS/PS/ES.
 */

import { collectRequestTemplateStrings } from '../live/request-scan';
import type { PathParam, Request } from '../types/request';
import type { ResolvedVariable } from '../types/variable';
import {
  type ReferencesReading,
  type ResolutionEnvSnapshot,
  type ResolutionError,
  resolveTemplate,
  type ScopedLookupFn,
  waitsForRun,
} from '../variables';
import { logger } from './logger';
import { parsePathParamNames } from './url';

/**
 * The path parameters the URL names whose row is absent or blank —
 * in path order. The one list behind the executors' sent-as-written
 * attribution, the editor's hint and the URL bar's red token; empty
 * when every named parameter has a value.
 */
export function missingPathParamKeys(url: string, pathParams: ReadonlyArray<PathParam> | undefined): string[] {
  const names = parsePathParamNames(url);
  if (names.length === 0) return [];
  const valued = new Set<string>();
  for (const row of pathParams ?? []) {
    if (row.value.trim() !== '') valued.add(row.key);
  }
  return names.map((n) => n.name).filter((name) => !valued.has(name));
}

/**
 * Returns `true` when the request has the minimum fields the executor
 * needs to dispatch. Works on `Omit<Request, 'uid' | 'path' | 'schemaVersion' | 'version'>`
 * too so pre-save editor drafts can be validated without faking storage fields.
 */
export function isRequestComplete(
  request: Request | Omit<Request, 'uid' | 'path' | 'schemaVersion' | 'version'>,
): boolean {
  // Trust boundary: same contract as `isRequestResolvable` — persisted
  // rows the renderer reads raw can be malformed (a missing `auth`
  // variant field would throw out of the switch below); answer
  // "incomplete" (draft badge, Send gated) instead of throwing into
  // the render path.
  try {
    return isRequestCompleteUnsafe(request);
  } catch (err) {
    logger.debug('RequestValidation', `malformed request treated as incomplete: ${(err as Error).message}`);
    return false;
  }
}

function isRequestCompleteUnsafe(
  request: Request | Omit<Request, 'uid' | 'path' | 'schemaVersion' | 'version'>,
): boolean {
  if (!request.url?.trim()) return false;

  const auth = request.auth;
  switch (auth.type) {
    case 'none':
    case 'inherit':
      return true;
    case 'basic':
      // Password may legitimately be blank (some providers accept
      // username-only Basic auth); username is the non-negotiable bit.
      return auth.username.trim().length > 0;
    case 'bearer':
      return auth.token.trim().length > 0;
    case 'api-key':
      return auth.key.trim().length > 0 && auth.value.trim().length > 0;
    case 'oauth2':
      // Schema enforces credentialRef / tokenEndpoint / clientId each
      // non-empty. Token obtainment is a runtime state; we don't gate
      // completeness on "has the user authorized yet?" because the
      // request can still be dispatched (the API 401s and the user
      // sees that).
      return true;
    case 'aws-sigv4':
      // Both credential fields are needed to compute a signature at
      // all — a partial config can't even produce a well-formed
      // Authorization header (unlike oauth2, where the 401 is the
      // actionable signal). The scope pair may stay blank: the signer
      // derives it from an AWS host at send time, and a blank service
      // on a foreign host is the send error. sessionToken stays
      // optional.
      return auth.accessKeyId.trim().length > 0 && auth.secretAccessKey.trim().length > 0;
    case 'edgegrid':
      // The two tokens ride in the header and the secret keys the
      // signature — all three are the credential; the rest is minted
      // per send or optional.
      return (
        auth.clientToken.trim().length > 0 && auth.accessToken.trim().length > 0 && auth.clientSecret.trim().length > 0
      );
    case 'asap':
      // The reference's own validation: the issuer, audience and key
      // id ride as claims / the kid header, the private key signs.
      // Subject defaults to the issuer; the expiry to one hour.
      return (
        auth.issuer.trim().length > 0 &&
        auth.audience.trim().length > 0 &&
        auth.keyId.trim().length > 0 &&
        auth.privateKey.trim().length > 0
      );
    case 'digest':
      // Mirrors basic: username is the non-negotiable bit; password may
      // legitimately be blank. Everything else (realm, nonce, algorithm,
      // qop) arrives on the server's challenge at send time.
      return auth.username.trim().length > 0;
    case 'oauth1':
      // `oauth_consumer_key` is the one param every signed request must
      // carry; an empty consumer secret is a legal signing key and the
      // token pair is absent on one-legged calls. The RSA family can't
      // sign at all without the private key (§3.4.3).
      if (auth.consumerKey.trim().length === 0) return false;
      if (auth.signatureMethod.startsWith('RSA')) return (auth.privateKey ?? '').trim().length > 0;
      return true;
    case 'hawk':
      // `id` is the one attribute every Hawk header must carry; an
      // empty key is a legal HMAC key (the oauth1 consumer-secret
      // argument) and everything else is optional or minted per send.
      return auth.authId.trim().length > 0;
    case 'jwt':
      // The signing key is the one must-have, per family: the HS
      // secret or the asymmetric PEM. Everything else defaults ({}
      // payload, Bearer prefix) or is minted per send.
      return auth.algorithm.startsWith('HS') ? auth.secret.trim().length > 0 : auth.privateKey.trim().length > 0;
    case 'http-signature':
      // The signing key is the one must-have, per family: the HMAC
      // secret or the asymmetric PEM. The covered list may be empty
      // (§7.2.1 discourages it, the RFC allows it) and every parameter
      // is minted per send or optional.
      return auth.algorithm === 'hmac-sha256' ? auth.secret.trim().length > 0 : auth.privateKey.trim().length > 0;
  }
}

/**
 * Machine-readable reason a request is incomplete. `null` when
 * complete. Mirrors the shape of a `StructuralIssue` — lets upstream
 * validators (Live Workflow step-validator, request editor banner)
 * render a specific message instead of a boolean.
 */
export type RequestIncompleteReason =
  | 'missing-url'
  | 'basic-missing-username'
  | 'bearer-missing-token'
  | 'api-key-missing-key'
  | 'api-key-missing-value'
  | 'aws-sigv4-missing-access-key'
  | 'aws-sigv4-missing-secret-key'
  | 'edgegrid-missing-client-token'
  | 'edgegrid-missing-access-token'
  | 'edgegrid-missing-client-secret'
  | 'asap-missing-issuer'
  | 'asap-missing-audience'
  | 'asap-missing-key-id'
  | 'asap-missing-private-key'
  | 'digest-missing-username'
  | 'oauth1-missing-consumer-key'
  | 'oauth1-missing-private-key'
  | 'hawk-missing-auth-id'
  | 'jwt-missing-secret'
  | 'jwt-missing-private-key'
  | 'http-signature-missing-secret'
  | 'http-signature-missing-private-key';

// ── Variable-resolution gating ─────────────────────────────────────

/**
 * Does every `{{...}}` reference in this request resolve against the
 * supplied lookups? Mirrors `isRuleResolvable` in `rule-validation` —
 * the executor refuses to dispatch when false, so literal `{{env.X}}`
 * never hits the wire.
 *
 * Pure — no resolver instance required. Callers supply the same
 * lookup shape `resolveTemplate` takes; the helper can be used from
 * the extension background (request-executor, live-chain-adapter) and
 * the renderer (Send button gate, inline error) without coupling.
 */
export function isRequestResolvable(
  request: Request | Omit<Request, 'uid' | 'path' | 'schemaVersion' | 'version'>,
  lookup: (name: string) => ResolvedVariable | null,
  scopedLookup?: ScopedLookupFn,
  env?: ResolutionEnvSnapshot,
): boolean {
  // `collectRequestTemplateStrings` types on the templated field list,
  // which a draft without uid / path satisfies.
  //
  // Trust boundary: this gate runs over PERSISTED entities the renderer
  // reads raw from host storage (git-synced workspace files, rows
  // written by another version). A malformed row — e.g. a `form` body
  // missing `formParts` — must answer "not resolvable" (greyed row,
  // Send gated), never throw into the render path and take the whole
  // workbench down with it.
  try {
    const strings = collectRequestTemplateStrings(request);
    for (const s of strings) {
      if (!s) continue;
      const { errors } = resolveTemplate(s, lookup, scopedLookup, env);
      if (errors.length > 0) return false;
    }
    return true;
  } catch (err) {
    logger.debug('RequestValidation', `malformed request treated as unresolvable: ${(err as Error).message}`);
    return false;
  }
}

/**
 * Every `{{...}}` reference in the request that fails to resolve, one
 * entry per distinct reference with the first reason seen — the
 * executor's gate names them in its refusal so a secret manager's typed
 * failure (authorize / fix the reference / make it available) reads
 * apart from a plain miss. Same walk and trust boundary as
 * {@link isRequestResolvable}; a malformed request answers an empty
 * list, and the caller's gate keeps refusing it.
 */
export function collectRequestResolutionErrors(
  request: Request | Omit<Request, 'uid' | 'path' | 'schemaVersion' | 'version'>,
  lookup: (name: string) => ResolvedVariable | null,
  scopedLookup?: ScopedLookupFn,
  env?: ResolutionEnvSnapshot,
): ResolutionError[] {
  const byReference = new Map<string, ResolutionError>();
  try {
    for (const s of collectRequestTemplateStrings(request as Request)) {
      if (!s) continue;
      for (const error of resolveTemplate(s, lookup, scopedLookup, env).errors) {
        if (!byReference.has(error.reference)) byReference.set(error.reference, error);
      }
    }
  } catch (err) {
    logger.debug('RequestValidation', `malformed request yields no resolution errors: ${(err as Error).message}`);
  }
  return [...byReference.values()];
}

/**
 * How the references a scan hands back read together, for a request's
 * row that says it: a miss reads `unresolved`; with no miss, a
 * reference that waits for a run reads `no-value` — a live variable
 * that holds no value yet, a step's capture read outside a run. The
 * scan is a request kind's own field list, so a row never marks a field
 * its send does not resolve. Same trust boundary as
 * {@link isRequestResolvable}: a malformed row reads `unresolved` and
 * never throws into a render.
 */
export function scannedReferencesReading(
  scan: () => readonly string[],
  lookup: (name: string) => ResolvedVariable | null,
  scopedLookup?: ScopedLookupFn,
): ReferencesReading {
  try {
    let reading: ReferencesReading = 'resolved';
    for (const s of scan()) {
      if (!s) continue;
      for (const error of resolveTemplate(s, lookup, scopedLookup).errors) {
        if (!waitsForRun(error)) return 'unresolved';
        reading = 'no-value';
      }
    }
    return reading;
  } catch (err) {
    logger.debug('RequestValidation', `malformed request reads unresolved: ${(err as Error).message}`);
    return 'unresolved';
  }
}

/** {@link scannedReferencesReading} over an HTTP request's fields. */
export function requestReferencesReading(
  request: Request | Omit<Request, 'uid' | 'path' | 'schemaVersion' | 'version'>,
  lookup: (name: string) => ResolvedVariable | null,
  scopedLookup?: ScopedLookupFn,
): ReferencesReading {
  return scannedReferencesReading(() => collectRequestTemplateStrings(request), lookup, scopedLookup);
}

export function requestIncompleteReason(
  request: Request | Omit<Request, 'uid' | 'path' | 'schemaVersion' | 'version'>,
): RequestIncompleteReason | null {
  if (!request.url?.trim()) return 'missing-url';

  const auth = request.auth;
  switch (auth.type) {
    case 'none':
    case 'inherit':
      return null;
    case 'basic':
      return auth.username.trim().length > 0 ? null : 'basic-missing-username';
    case 'bearer':
      return auth.token.trim().length > 0 ? null : 'bearer-missing-token';
    case 'api-key':
      if (!auth.key.trim()) return 'api-key-missing-key';
      if (!auth.value.trim()) return 'api-key-missing-value';
      return null;
    case 'oauth2':
      return null;
    case 'aws-sigv4':
      if (!auth.accessKeyId.trim()) return 'aws-sigv4-missing-access-key';
      if (!auth.secretAccessKey.trim()) return 'aws-sigv4-missing-secret-key';
      return null;
    case 'edgegrid':
      if (!auth.clientToken.trim()) return 'edgegrid-missing-client-token';
      if (!auth.accessToken.trim()) return 'edgegrid-missing-access-token';
      if (!auth.clientSecret.trim()) return 'edgegrid-missing-client-secret';
      return null;
    case 'asap':
      if (!auth.issuer.trim()) return 'asap-missing-issuer';
      if (!auth.audience.trim()) return 'asap-missing-audience';
      if (!auth.keyId.trim()) return 'asap-missing-key-id';
      if (!auth.privateKey.trim()) return 'asap-missing-private-key';
      return null;
    case 'digest':
      return auth.username.trim().length > 0 ? null : 'digest-missing-username';
    case 'oauth1':
      if (!auth.consumerKey.trim()) return 'oauth1-missing-consumer-key';
      if (auth.signatureMethod.startsWith('RSA') && !(auth.privateKey ?? '').trim()) {
        return 'oauth1-missing-private-key';
      }
      return null;
    case 'hawk':
      return auth.authId.trim().length > 0 ? null : 'hawk-missing-auth-id';
    case 'jwt':
      if (auth.algorithm.startsWith('HS')) {
        return auth.secret.trim().length > 0 ? null : 'jwt-missing-secret';
      }
      return auth.privateKey.trim().length > 0 ? null : 'jwt-missing-private-key';
    case 'http-signature':
      if (auth.algorithm === 'hmac-sha256') {
        return auth.secret.trim().length > 0 ? null : 'http-signature-missing-secret';
      }
      return auth.privateKey.trim().length > 0 ? null : 'http-signature-missing-private-key';
  }
}
