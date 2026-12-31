/**
 * HTTP surface of the OIDC login flow (Phase 5 slice 3), riding the
 * daemon's composed bind like pairing and `/mcp`:
 *
 *   - `GET  /auth/oidc/meta`     — is SSO configured + provider label;
 *     the served web app's login gate probes this to decide whether to
 *     render the SSO button. JSON, no secrets, no state.
 *   - `GET  /auth/oidc/start`    — top-level navigation entry: mints
 *     state/nonce/PKCE plus a login-binding nonce and 302s to the
 *     provider's authorization URL. `?authorize=<id>` is the
 *     authorization arm (the client sign-in plan §14.4): the pending
 *     authorization's id parks in the pending login and the callback
 *     lands where the consent router sends a browser for that record,
 *     with WHO signed in and no approval — a link to this route is
 *     never a decision. Where the web app draws the consent the
 *     callback lands `/#authorize=<id>&oidc=<claim>`, a session to
 *     claim and the card to press; on the server-rendered page it
 *     hands who signed in to the OAuth plane, which keeps it as that
 *     browser's proof of its approver, and the page offers Approve.
 *     A refused sign-in lands beside the record with its reason. The
 *     binding nonce rides back to the
 *     browser as an HttpOnly SameSite=Lax cookie (`__Host-`-prefixed
 *     with `Secure` when the effective scheme is https; a host-scoped
 *     fallback name on plain-http binds, where `Secure` cookies would
 *     be silently dropped and brick the login).
 *   - `GET  /auth/oidc/callback` — the provider's redirect target:
 *     requires the binding cookie to match the pending flow (the
 *     login-CSRF gate), then completes the flow (code exchange +
 *     ID-token verify + directory join + session-token mint) and 302s
 *     back into the SPA with a one-time claim code in the fragment
 *     (`/#oidc=<code>`) — never the token itself. Failures redirect
 *     with `/#oidc-error=<reason>` so the gate renders them in-band.
 *     The cookie is cleared on every callback outcome.
 *   - `POST /auth/oidc/claim`    — the SPA swaps the one-shot claim
 *     code for the session token, then validates it with a real
 *     HELLO/WELCOME like any pasted token. 404 on an unknown/expired
 *     code (a brute-force signal for the admission limiter).
 *
 * The whole `/auth/oidc/` prefix is claimed when the handler is
 * composed — unknown subpaths answer 404 rather than falling through
 * to the static SPA handler, which would serve HTML under an auth URL.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { hostLogger as logger } from '@openheaders/core/logger';
import { resolveExternalOrigin } from '../../host-runtime/external-origin';
import { readRawBody } from '../../host-runtime/http-body';
import {
  clearServerCookie,
  readServerCookie,
  type ServerCookieName,
  setServerCookie,
} from '../../host-runtime/http-cookie';
import type { Approver } from '../oauth/approver-proof';
import { type ConsentRouter, fallbackConsentLocation, spaConsentClaimLocation } from '../oauth/consent-route';
import { type DaemonOidcService, PENDING_LOGIN_TTL_MS } from './oidc-service';

const SCOPE = 'OidcHttp';

export const OIDC_PATH_PREFIX = '/auth/oidc/';
const META_PATH = '/auth/oidc/meta';
const START_PATH = '/auth/oidc/start';
const CALLBACK_PATH = '/auth/oidc/callback';
const CLAIM_PATH = '/auth/oidc/claim';

/** `__Host-` demands `Secure` + `Path=/` — usable only when the browser sees https (or loopback). */
export const BINDING_COOKIE_SECURE = '__Host-oh-oidc-bind';
/** Plain-http binds (loopback dev, acknowledged insecure LAN) — `Secure` there would drop the cookie. */
export const BINDING_COOKIE_INSECURE = 'oh-oidc-bind';

export interface OidcHttpHandlerOptions {
  readonly service: DaemonOidcService;
  /**
   * Explicit external origin for the provider redirect (config
   * `oidc.redirectOrigin`). Absent = derived per request from the
   * admission-validated `Host` header, `X-Forwarded-Proto`-aware when
   * a trusted proxy fronts the daemon.
   */
  readonly redirectOrigin?: string;
  /** Same trust posture as the admission control's peer resolution. */
  readonly trustedProxy?: boolean;
  /**
   * Where the authorization arm lands after the provider round-trip.
   * Absent = a host that composes no web app; the server-rendered
   * consent page stands.
   */
  readonly consent?: ConsentRouter;
  /**
   * The OAuth plane's keeper of the server page's proof: who a
   * provider sign-in said stands at this browser, for one record. The
   * callback hands it the person and never an approval.
   */
  readonly rememberApprover: (req: IncomingMessage, res: ServerResponse, id: string, approver: Approver) => void;
}

/** Composition contract shared with healthz/pairing/mcp: `true` = response owned. */
export type OidcHttpHandler = (req: IncomingMessage, res: ServerResponse) => boolean;

function jsonResponse(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.end(JSON.stringify(payload));
}

function redirectResponse(res: ServerResponse, location: string): void {
  res.statusCode = 302;
  res.setHeader('Location', location);
  res.setHeader('Cache-Control', 'no-store');
  // The authorization URL carries state/nonce; the claim redirect
  // carries the one-shot code in its fragment. Neither may leak via
  // Referer chains.
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.end();
}

function methodNotAllowed(res: ServerResponse, allow: string): void {
  res.statusCode = 405;
  res.setHeader('Allow', allow);
  res.end();
}

function notFound(res: ServerResponse): void {
  jsonResponse(res, 404, { ok: false });
}

const BINDING_COOKIE: ServerCookieName = { secure: BINDING_COOKIE_SECURE, insecure: BINDING_COOKIE_INSECURE };

function setBindingCookie(res: ServerResponse, value: string, secure: boolean): void {
  setServerCookie(res, BINDING_COOKIE, value, Math.floor(PENDING_LOGIN_TTL_MS / 1000), secure);
}

/** The authorization id's shape — base64url, never a path segment's worth of anything else. */
const AUTHORIZATION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

export function createOidcHttpHandler(options: OidcHttpHandlerOptions): OidcHttpHandler {
  const { service } = options;
  const consentLocation = (req: IncomingMessage, id: string, error?: string): string =>
    options.consent ? options.consent.location(req, id, error) : fallbackConsentLocation(id, error);

  // Host has already passed the admission matrix's `known` posture on
  // this route, so it names an address the daemon legitimately answers as.
  const externalOrigin = (req: IncomingMessage): string =>
    resolveExternalOrigin(req, { override: options.redirectOrigin, trustedProxy: options.trustedProxy });

  return (req, res) => {
    const pathOnly = (req.url ?? '').split('?', 1)[0];
    if (!pathOnly.startsWith(OIDC_PATH_PREFIX)) return false;

    if (pathOnly === META_PATH) {
      if (req.method !== 'GET') {
        methodNotAllowed(res, 'GET');
        return true;
      }
      jsonResponse(res, 200, { enabled: true, provider: service.providerLabel() });
      return true;
    }

    if (pathOnly === START_PATH) {
      if (req.method !== 'GET') {
        methodNotAllowed(res, 'GET');
        return true;
      }
      const origin = externalOrigin(req);
      const secure = origin.startsWith('https:');
      // A personal-seat key pasted at the seat-limit refusal rides the
      // start navigation as a query param. It is not a bearer secret —
      // possession admits nobody without also completing SSO as the
      // licensee — so URL exposure carries no privilege.
      const query = new URL(req.url ?? '', 'http://placeholder').searchParams;
      const personalLicense = query.get('individual_license') ?? '';
      // The authorization arm's id — an opaque base64url handle;
      // anything else is not an id and starts an ordinary login.
      const authorize = query.get('authorize') ?? '';
      const authorizationId = AUTHORIZATION_ID_PATTERN.test(authorize) ? authorize : '';
      // The rendering this browser returns to decides what the sign-in
      // ends in: the web app claims a session and shows the card; the
      // server page holds none and is handed who signed in.
      const signsIn = options.consent?.spaHosts(req) ?? false;
      void (async () => {
        try {
          const begun = await service.beginLogin(origin, {
            ...(personalLicense ? { personalLicense } : {}),
            ...(authorizationId ? { authorization: { id: authorizationId, signsIn } } : {}),
          });
          if (begun.ok) {
            setBindingCookie(res, begun.bindingNonce, secure);
            redirectResponse(res, begun.authorizationUrl);
            return;
          }
          redirectResponse(res, `/#oidc-error=${encodeURIComponent(begun.reason)}`);
        } catch (err) {
          logger.warn(SCOPE, 'start failed', err);
          redirectResponse(res, '/#oidc-error=provider-unavailable');
        }
      })();
      return true;
    }

    if (pathOnly === CALLBACK_PATH) {
      if (req.method !== 'GET') {
        methodNotAllowed(res, 'GET');
        return true;
      }
      const query = new URL(req.url ?? '', 'http://placeholder').searchParams;
      // The binding cookie is spent by this callback whatever the
      // outcome — success, refusal, or provider error.
      const secure = externalOrigin(req).startsWith('https:');
      const bindingNonce = readServerCookie(req, BINDING_COOKIE, secure);
      clearServerCookie(res, BINDING_COOKIE, secure);
      const idpError = query.get('error');
      if (idpError) {
        logger.warn(SCOPE, `provider returned error=${idpError}`);
        redirectResponse(res, '/#oidc-error=idp-error');
        return true;
      }
      const code = query.get('code');
      const state = query.get('state');
      if (!code || !state || !bindingNonce) {
        redirectResponse(res, '/#oidc-error=state-mismatch');
        return true;
      }
      void (async () => {
        try {
          const completed = await service.completeLogin({ code, state, bindingNonce });
          if (completed.ok) {
            // The authorization arm lands on the consent rendering with
            // who signed in and the record still pending — the person's
            // press there is the approval, on either grant.
            if (completed.kind === 'approver') {
              options.rememberApprover(req, res, completed.authorizationId, {
                userId: completed.userId,
                email: completed.email,
              });
              redirectResponse(res, fallbackConsentLocation(completed.authorizationId));
              return;
            }
            if (completed.authorizationId !== undefined) {
              redirectResponse(res, spaConsentClaimLocation(completed.authorizationId, completed.claimCode));
              return;
            }
            redirectResponse(res, `/#oidc=${encodeURIComponent(completed.claimCode)}`);
            return;
          }
          if (completed.authorizationId !== undefined) {
            // The authorization arm's refusal lands beside the record,
            // which renders it as a fixed sentence and offers the
            // provider again.
            redirectResponse(res, consentLocation(req, completed.authorizationId, completed.reason));
            return;
          }
          redirectResponse(res, `/#oidc-error=${encodeURIComponent(completed.reason)}`);
        } catch (err) {
          logger.warn(SCOPE, 'callback failed', err);
          redirectResponse(res, '/#oidc-error=exchange-failed');
        }
      })();
      return true;
    }

    if (pathOnly === CLAIM_PATH) {
      if (req.method !== 'POST') {
        methodNotAllowed(res, 'POST');
        return true;
      }
      void (async () => {
        const raw = await readRawBody(req).catch(() => '');
        let claimCode = '';
        try {
          const parsed: unknown = raw ? JSON.parse(raw) : null;
          if (parsed && typeof parsed === 'object' && 'code' in parsed) {
            const value = (parsed as { code?: unknown }).code;
            if (typeof value === 'string') claimCode = value;
          }
        } catch {
          // Malformed body falls through to the empty-code 404 below.
        }
        const claimed = claimCode ? service.claimToken(claimCode) : null;
        if (!claimed) {
          notFound(res);
          return;
        }
        jsonResponse(res, 200, { ok: true, secret: claimed.secret });
      })();
      return true;
    }

    // Claimed prefix, unknown subpath — never let the SPA fallback serve
    // HTML under an auth URL.
    notFound(res);
    return true;
  };
}
