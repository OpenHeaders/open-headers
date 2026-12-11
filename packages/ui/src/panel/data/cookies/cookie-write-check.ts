/**
 * What the browser would do with a cookie the form is about to write —
 * pure. A browser's cookie API answers a refused write with one sentence
 * that names no reason, and a write it accepts but stores nothing for
 * (an expiry already past) with no word at all. So the reasons are
 * worked out here, before the write, from the rules the browser applies:
 * what a name, a value, a path and a domain may hold, the name prefixes,
 * the attribute pairs, and the Secure cookie a plain one may not shadow.
 *
 * Two kinds of finding. A BLOCK is a write the browser refuses — Save
 * waits and the form says why, and where the reason is a cookie the jar
 * holds the block names it, for the form to point at. A NOTE is a write
 * the browser takes and stores differently from what the form shows.
 *
 * The rules every engine applies are always checked. The ones only
 * Chromium applies are checked where the host says its jar is one
 * (`engine`): another engine's jar is never held to them. The Secure
 * cookie a plain one may not shadow is such a rule — Chromium judges an
 * extension's write by the address it names, another engine by none.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { type CookieEditFormValues, isIpHost, isOneLabelHost } from './cookie-edit';
import { isHttpsJarUrl } from './cookie-hosts';
import type { CookieJarEngine, JarCookie } from './cookie-jar-cache';
import { cookiePartitionIdentity } from './cookie-partition';
import { isEditFormExpired } from './cookie-paste';

export interface CookieWriteContext {
  /** The engine of the jar the write goes to, where the host says it. */
  engine?: CookieJarEngine;
  /** The cookies the jar holds around the write — the Secure ones a
   *  plain cookie may not shadow are found among them. */
  jar?: readonly JarCookie[] | null;
  /** The address the form's jar is read through — a cookie that is not
   *  Secure is written through its scheme. */
  scopeUrl?: string;
  /** Unix ms — injected for deterministic tests. */
  now?: number;
}

/** One reason the browser would refuse the write. */
export interface CookieWriteBlock {
  /** The sentence the form says. */
  reason: string;
  /** The jar's cookies the reason names — none for a rule of the form alone. */
  cookies: readonly JarCookie[];
}

export interface CookieWriteCheck {
  /** Why the browser would refuse the write, the first reason first. */
  blocks: readonly CookieWriteBlock[];
  /** What the browser would store differently from what the form shows. */
  notes: readonly string[];
}

/** Bytes a name and its value may take together. */
const MAX_NAME_VALUE_BYTES = 4096;
/** The longest life a cookie is kept for, in seconds. */
const MAX_LIFETIME_SECONDS = 400 * 24 * 60 * 60;
// biome-ignore lint/suspicious/noControlCharactersInRegex: a cookie holds no control character — matching them is the rule
const CONTROL_CHAR = /[\u0000-\u001f\u007f]/;
/** What a host name alone never holds: a scheme, a port, a path, an escape. */
const NOT_A_HOST = /[\s/:;%@?#]/;
const SECURE_PREFIX = '__secure-';
const HOST_PREFIX = '__host-';
const HTTP_PREFIX = '__http-';
const HOST_HTTP_PREFIX = '__host-http-';

const NO_COOKIES: readonly JarCookie[] = [];

const encoder = new TextEncoder();

function byteLength(text: string): number {
  return encoder.encode(text).length;
}

/** A host a page reaches over plain http and the browser still trusts
 *  with Secure cookies. */
function isLoopbackHost(host: string): boolean {
  return host === 'localhost' || host.endsWith('.localhost') || host === '[::1]' || /^127(?:\.\d{1,3}){3}$/.test(host);
}

function bareDomain(domain: string): string {
  return domain.trim().replace(/^\./, '').toLowerCase();
}

/** Whether one host is the other, or a subdomain of it. */
function isSubdomainOf(host: string, parent: string): boolean {
  return host === parent || host.endsWith(`.${parent}`);
}

/** Whether a cookie's path covers a request path — the browser's own
 *  path match. */
function pathCovers(cookiePath: string, path: string): boolean {
  if (!path.startsWith(cookiePath)) return false;
  return cookiePath.length === path.length || cookiePath.endsWith('/') || path[cookiePath.length] === '/';
}

/**
 * The Secure cookies a plain write would shadow: same name and partition,
 * a domain on the same line of hosts, a path that covers the write's.
 * From a plain `http` address the browser leaves such a cookie alone and
 * refuses the write — unless the host is one it trusts with Secure
 * cookies over plain http. From `https` the write replaces the cookie,
 * so a form whose jar is read through `https` is never held by one.
 */
function shadowedSecureCookies(
  form: CookieEditFormValues,
  jar: readonly JarCookie[],
  scopeUrl: string | undefined,
): readonly JarCookie[] {
  if (form.secure || isHttpsJarUrl(scopeUrl)) return NO_COOKIES;
  const host = bareDomain(form.domain);
  if (isLoopbackHost(host)) return NO_COOKIES;
  const name = form.name.trim();
  const path = form.path.trim() || '/';
  const partition = cookiePartitionIdentity(form);
  return jar.filter((held) => {
    if (!held.secure || held.name !== name || cookiePartitionIdentity(held) !== partition) return false;
    const heldHost = bareDomain(held.domain);
    return (isSubdomainOf(host, heldHost) || isSubdomainOf(heldHost, host)) && pathCovers(held.path || '/', path);
  });
}

function prefixBlock(t: Translate, form: CookieEditFormValues, chromium: boolean): string | null {
  const name = form.name.trim().toLowerCase();
  const path = form.path.trim() || '/';
  const hostBlock = (): string | null => {
    if (!form.secure) return t('panel.inspector.cookies.edit.constraint.hostSecure');
    if (!form.hostOnly && !isIpHost(bareDomain(form.domain))) {
      return t('panel.inspector.cookies.edit.constraint.hostDomain');
    }
    return path === '/' ? null : t('panel.inspector.cookies.edit.constraint.hostPath');
  };
  const httpBlock = (prefix: string): string | null =>
    form.secure && form.httpOnly ? null : t('panel.inspector.cookies.edit.constraint.httpPrefix', { prefix });

  if (name.startsWith(SECURE_PREFIX)) {
    return form.secure ? null : t('panel.inspector.cookies.edit.constraint.securePrefix');
  }
  if (chromium && name.startsWith(HOST_HTTP_PREFIX)) return httpBlock('__Host-Http-') ?? hostBlock();
  if (chromium && name.startsWith(HTTP_PREFIX)) return httpBlock('__Http-');
  return name.startsWith(HOST_PREFIX) ? hostBlock() : null;
}

/**
 * The form held against the browser's rules. Run on the form with its
 * `{{var}}` templates RESOLVED — what a variable resolves to is what
 * the browser is handed.
 */
export function checkCookieWrite(
  t: Translate,
  form: CookieEditFormValues,
  context: CookieWriteContext = {},
): CookieWriteCheck {
  const now = context.now ?? Date.now();
  const chromium = context.engine === 'chromium';
  const blocks: CookieWriteBlock[] = [];
  const notes: string[] = [];
  const block = (reason: string | null, cookies: readonly JarCookie[] = NO_COOKIES): void => {
    if (reason !== null) blocks.push({ reason, cookies });
  };

  const name = form.name.trim();
  const path = form.path.trim() || '/';
  const host = bareDomain(form.domain);

  if (CONTROL_CHAR.test(name) || /[=;]/.test(name)) block(t('panel.inspector.cookies.edit.constraint.nameChars'));
  if (CONTROL_CHAR.test(form.value) || form.value.includes(';')) {
    block(t('panel.inspector.cookies.edit.constraint.valueChars'));
  } else if (form.value !== form.value.trim()) {
    block(t('panel.inspector.cookies.edit.constraint.valueSpaces'));
  }
  if (byteLength(name) + byteLength(form.value) > MAX_NAME_VALUE_BYTES) {
    block(t('panel.inspector.cookies.edit.constraint.size', { limit: MAX_NAME_VALUE_BYTES }));
  }
  if (host !== '' && !host.startsWith('[') && NOT_A_HOST.test(host)) {
    block(t('panel.inspector.cookies.edit.constraint.domain'));
  }
  if (!path.startsWith('/') || path.includes(';') || CONTROL_CHAR.test(path)) {
    block(t('panel.inspector.cookies.edit.constraint.path'));
  }
  block(prefixBlock(t, form, chromium));
  if (form.sameSite === 'no_restriction' && !form.secure) {
    block(
      t('panel.inspector.cookies.edit.constraint.sameSiteNone', {
        label: t('panel.inspector.cookies.edit.sameSite.noRestriction'),
      }),
    );
  }
  if (form.partitionKey && !form.secure) block(t('panel.inspector.cookies.edit.constraint.partitionedSecure'));
  if (isEditFormExpired(form, now)) block(t('panel.inspector.cookies.edit.constraint.expired'));
  const shadowed =
    chromium && context.jar != null ? shadowedSecureCookies(form, context.jar, context.scopeUrl) : NO_COOKIES;
  if (shadowed.length > 0) block(t('panel.inspector.cookies.edit.constraint.secureShadow', { name }), shadowed);

  if (chromium) {
    if (!form.hostOnly && (isIpHost(host) || isOneLabelHost(host))) {
      notes.push(t('panel.inspector.cookies.edit.storedNote.hostOnly', { host }));
    }
    const expiry = form.session ? undefined : form.expirationDate;
    if (expiry !== undefined && expiry > Math.floor(now / 1000) + MAX_LIFETIME_SECONDS) {
      notes.push(t('panel.inspector.cookies.edit.storedNote.expiryCap'));
    }
  }
  return { blocks, notes };
}
