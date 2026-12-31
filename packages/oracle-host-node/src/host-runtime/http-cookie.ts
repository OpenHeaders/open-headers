/**
 * The one shape of a cookie this server sets for its own sign-in pages:
 * HttpOnly, `SameSite=Lax`, `Path=/`, a bounded life. Lax is what a
 * provider's redirect back needs — the cookie rides the top-level GET
 * that returns — and what keeps it off another site's POST.
 *
 * A name comes in two spellings because the `__Host-` prefix demands
 * `Secure`, and a `Secure` cookie on a plain-http bind is dropped by the
 * browser: the prefixed name where the browser sees https, the bare one
 * elsewhere.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ServerCookieName {
  /** `__Host-`-prefixed — set with `Secure` where the browser sees https. */
  readonly secure: string;
  /** The plain-http spelling. */
  readonly insecure: string;
}

function nameFor(name: ServerCookieName, secure: boolean): string {
  return secure ? name.secure : name.insecure;
}

/** Add one cookie to the response, beside any it already sets. */
export function setServerCookie(
  res: ServerResponse,
  name: ServerCookieName,
  value: string,
  maxAgeSeconds: number,
  secure: boolean,
): void {
  const parts = [`${nameFor(name, secure)}=${value}`, 'HttpOnly', 'SameSite=Lax', 'Path=/', `Max-Age=${maxAgeSeconds}`];
  if (secure) parts.push('Secure');
  const existing = res.getHeader('Set-Cookie');
  const kept = existing === undefined ? [] : Array.isArray(existing) ? existing : [String(existing)];
  res.setHeader('Set-Cookie', [...kept, parts.join('; ')]);
}

export function clearServerCookie(res: ServerResponse, name: ServerCookieName, secure: boolean): void {
  setServerCookie(res, name, '', 0, secure);
}

/** The cookie's value as the request carries it; '' when absent. */
export function readServerCookie(req: IncomingMessage, name: ServerCookieName, secure: boolean): string {
  const header = req.headers.cookie;
  if (typeof header !== 'string') return '';
  const wanted = `${nameFor(name, secure)}=`;
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(wanted)) return trimmed.slice(wanted.length);
  }
  return '';
}
