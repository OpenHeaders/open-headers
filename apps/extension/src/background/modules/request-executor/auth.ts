/**
 * Auth injection — folds the request's `AuthConfig` into the resolved
 * headers / structured params (basic, bearer, api-key, oauth2 with
 * silent refresh-on-expiry).
 */

import {
  boundDpopKeyOf,
  canRenewSilently,
  DPOP_TOKEN_TYPE,
  isExpired as isOAuthTokenExpired,
  type OAuth2DpopProofMaterial,
} from '@openheaders/core/oauth';
import type { AuthConfig } from '@openheaders/core/types';
import { getTokenBundle as getOAuthTokenBundle } from '@openheaders/oracle/entity/oauth-token-store';
import { logger } from '@utils/logger';
import { OAuth2FlowError, refreshCredential as refreshOAuthCredential } from '../oauth-flow';

/**
 * Auth contributions REPLACE a same-key user header rather than
 * duplicating it — the wire builder appends, so a stale user
 * `Authorization` row would combine with the auth value into garbage.
 * The Headers tab renders the colliding user row struck through on
 * this promise. Twin of the oracle resolver's helper.
 */
function setAuthHeader(headers: Array<{ key: string; value: string }>, key: string, value: string): void {
  const lower = key.toLowerCase();
  for (let i = headers.length - 1; i >= 0; i--) {
    if (headers[i].key.toLowerCase() === lower) headers.splice(i, 1);
  }
  headers.push({ key, value });
}

/** What `applyAuth` hands back beyond the folded headers / params:
 *  the DPoP proof material when the oauth2 bundle is key-bound, and
 *  the word that a held send's token was not read — twin of the oracle
 *  resolver's `AppliedAuth`. */
export interface AppliedAuth {
  dpop?: OAuth2DpopProofMaterial;
  oauthTokenHeld?: true;
}

/** `held` is a send this device holds back: its OAuth token is not read. */
export async function applyAuth(
  auth: AuthConfig,
  headers: Array<{ key: string; value: string }>,
  params: Array<{ key: string; value: string }>,
  resolveStr: (s: string) => string,
  held = false,
): Promise<AppliedAuth> {
  // `disabled` suspends the contribution without discarding the config
  // (the Headers table's auth-row checkbox drives it) — twin of the
  // oracle resolver's check.
  if (auth.disabled || auth.type === 'none' || auth.type === 'inherit') return {};
  if (auth.type === 'basic') {
    const u = resolveStr(auth.username);
    const p = resolveStr(auth.password);
    // RFC 7617 mandates UTF-8. `btoa` throws on non-ASCII, so we
    // encode the credential pair as UTF-8 bytes first, then base64 the
    // byte string. Without this, a password like `pässwörd` crashes
    // the executor with `InvalidCharacterError` before fetch is even
    // called.
    const bytes = new TextEncoder().encode(`${u}:${p}`);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    const token = btoa(binary);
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
    // Nothing folds here — SigV4 signs the FINAL wire shape in
    // `executeResolved` (see ResolvedRequest.awsSigV4); the resolver
    // only resolves the credential templates. Twin of the oracle arm.
    return {};
  }
  if (auth.type === 'oauth1') {
    // Nothing folds here — OAuth1 signs the FINAL wire shape in
    // `executeResolved` (see ResolvedRequest.oauth1); the resolver
    // only resolves the credential templates. Twin of the oracle arm.
    return {};
  }
  if (auth.type === 'hawk') {
    // Nothing folds here — Hawk signs the FINAL wire shape in
    // `executeResolved` (see ResolvedRequest.hawk); the resolver
    // only resolves the credential templates. Twin of the oracle arm.
    return {};
  }
  if (auth.type === 'edgegrid') {
    // Nothing folds here — EdgeGrid signs the FINAL wire shape in
    // `executeResolved` (see ResolvedRequest.edgegrid); the resolver
    // only resolves the credential templates. Twin of the oracle arm.
    return {};
  }
  if (auth.type === 'asap') {
    // Nothing folds here — the ASAP token mints at the wire in
    // `executeResolved` (see ResolvedRequest.asap); the resolver only
    // resolves the config templates. Twin of the oracle arm.
    return {};
  }
  if (auth.type === 'jwt') {
    // Nothing folds here — the JWT mints at the wire in
    // `executeResolved` (see ResolvedRequest.jwt); the resolver only
    // resolves the config templates. Twin of the oracle arm.
    return {};
  }
  if (auth.type === 'http-signature') {
    // Nothing folds here — the signature is derived at the wire in
    // `executeResolved` over the FINAL shape (see
    // ResolvedRequest.httpSignature); the resolver only resolves the
    // config templates. Twin of the oracle arm.
    return {};
  }
  if (auth.type === 'digest') {
    // Digest is challenge/response, and the browser's fetch stack has
    // no seat for the second leg — the SW skips the contribution like
    // a disabled one and the target's 401 is the actionable signal
    // (the OAuth2 silent-failure precedent). Node-runtime hosts drive
    // the exchange in their transport instead.
    return {};
  }
  if (auth.type === 'oauth2') {
    // OAuth2 access tokens live in the SW's per-workspace token
    // store (ARCHITECTURE §18). We fetch the bundle, renew if expired
    // + renewable without a user agent (a refresh token, or a grant
    // that re-runs from the config — twin of the oracle arm), then
    // attach the `Authorization: Bearer <access_token>` header.
    //
    // Silent failures on the send path are the right default here:
    // a missing/expired token surfaces in the response panel as a
    // 401 from the target API, which is more actionable for the
    // user than an extension-generated error. The Status pill +
    // observability log capture the detail either way. A held send
    // reads no bundle at all and goes with no token.
    if (held) return { oauthTokenHeld: true };
    let bundle = await getOAuthTokenBundle(auth.credentialRef);
    if (bundle && isOAuthTokenExpired(bundle) && canRenewSilently(auth, Boolean(bundle.refreshToken))) {
      try {
        bundle = await refreshOAuthCredential(auth);
      } catch (err) {
        if (err instanceof OAuth2FlowError) {
          logger.info('RequestExecutor', `OAuth refresh failed for ${auth.credentialRef}: ${err.message}`);
        } else {
          throw err;
        }
      }
    }
    if (bundle) {
      const dpopKey = boundDpopKeyOf(bundle);
      if (dpopKey !== undefined) {
        // A DPoP-bound token MUST ride `Authorization: DPoP` (RFC 9449
        // §7.1) — the binding wins the scheme over a set prefix and
        // over query mode; the wire executor mints the proof.
        setAuthHeader(headers, 'Authorization', `${DPOP_TOKEN_TYPE} ${bundle.accessToken}`);
        return { dpop: { key: dpopKey, accessToken: bundle.accessToken } };
      }
      if (auth.sendAs === 'query') {
        // Legacy URI Query Parameter method (RFC 6750 §2.3) — the UI
        // warns the user this is deprecated; we still honor it for
        // providers that require it.
        params.push({ key: 'access_token', value: bundle.accessToken });
      } else {
        // A set Header Prefix wins over the bundle's token_type — twin
        // of the oracle arm.
        const prefix = auth.headerPrefix?.trim() ? auth.headerPrefix.trim() : bundle.tokenType;
        setAuthHeader(headers, 'Authorization', `${prefix} ${bundle.accessToken}`);
      }
    }
  }
  return {};
}
