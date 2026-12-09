/**
 * Where a window of the app may take itself — the rule `security.ts`
 * holds a window's own navigations and redirects to. Pure: no window,
 * no process, the platform handed in.
 *
 * A window states its rule when it is made: its own page and nowhere
 * else (a workbench window, which may reload), or nowhere at all (the
 * script room's window, which loads once and never moves).
 *
 * An address is PARSED and compared part by part — scheme, host with
 * its port, path. Nothing is decided by how an address begins: a host
 * may be written after a name and an `@`, and every file on the machine
 * shares the file scheme. An address that carries a name or a password,
 * or that does not parse, is nobody's own page.
 *
 * A file address is compared as the file it names: percent-escapes
 * read, and on Windows without regard to case, a drive letter's
 * included. Two spellings of one file that differ any other way (a
 * short name, a link) do not match, and the window stays where it is —
 * a window that reloads asks for the very address it was given.
 */

export type WindowNavigationRule =
  /** The window may load `page` again and go nowhere else. */
  | { kind: 'own-page'; page: string }
  /** The window never moves once its page is loaded. */
  | { kind: 'nowhere' };

export function ownPageOnly(page: string): WindowNavigationRule {
  return { kind: 'own-page', page };
}

export const NOWHERE: WindowNavigationRule = { kind: 'nowhere' };

/** Whether a window under `rule` may take itself to `address`. */
export function mayNavigate(rule: WindowNavigationRule, address: string, platform: NodeJS.Platform): boolean {
  return rule.kind === 'own-page' && isOwnPage(rule.page, address, platform);
}

/** Whether `address` is the page at `page` — the same document, whatever its query or fragment. */
export function isOwnPage(page: string, address: string, platform: NodeJS.Platform): boolean {
  const own = parsed(page);
  const target = parsed(address);
  if (own === null || target === null) return false;
  if (target.username !== '' || target.password !== '') return false;
  if (target.protocol !== own.protocol || target.host !== own.host) return false;
  if (own.protocol !== 'file:') return target.pathname === own.pathname;
  const ownFile = fileOf(own.pathname, platform);
  return ownFile !== null && ownFile === fileOf(target.pathname, platform);
}

function parsed(address: string): URL | null {
  try {
    return new URL(address);
  } catch {
    return null;
  }
}

/** The file a file address's path names, or null where its escapes do not read. */
function fileOf(pathname: string, platform: NodeJS.Platform): string | null {
  try {
    const file = decodeURIComponent(pathname);
    return platform === 'win32' ? file.toLowerCase() : file;
  } catch {
    return null;
  }
}
