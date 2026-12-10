/**
 * Boot-time wiring: route the DevTools panel's cookie-jar cache through
 * the SW-side `chrome.cookies.getAll` handler.
 *
 * `chrome.cookies` is not reachable from the panel page — only the SW
 * holds that API. The cache exposes `setCookieJarFetcher` so hosts can
 * install their own fetch path; here, an RPC to the SW which calls
 * `chrome.cookies.getAll({ url })` and returns the normalised jar.
 *
 * Imported once from `apps/extension/src/panel/index.tsx` at panel boot.
 */

import type {
  CookieWriteResult,
  JarCookie,
  JarCookieEdit,
  JarCookieKey,
  SiteJarCookie,
} from '@openheaders/ui/panel/host-cookie-jar';
import {
  invalidateJarCache,
  setCookieJarFetcher,
  setCookieJarWriter,
  setSiteCookieJarFetcher,
} from '@openheaders/ui/panel/host-cookie-jar';
import { call } from '@utils/bridge';
import { isChrome, isEdge } from '@utils/browser-api';
import { logger } from '@utils/logger';
import { inspectedTabId, observeInspectedTabId } from './inspected-tab-id';

logger.info('CookieJarHost', 'installed');

/** The tab the panel inspects, named on every jar read and clear: the
 *  background lists the partitioned cookies kept under its page's site
 *  beside the unpartitioned ones. */
function inspectedTab(): { tabId?: number } {
  const tabId = inspectedTabId();
  return tabId === null ? {} : { tabId };
}

// What was read for one tab does not stand for another.
observeInspectedTabId(() => invalidateJarCache());

setCookieJarFetcher(async (url: string): Promise<readonly JarCookie[] | null> => {
  try {
    const res = await call('fetchCookieJarForUrl', { url, ...inspectedTab() });
    return res?.cookies ?? null;
  } catch (err) {
    logger.info('CookieJarHost', `RPC ✗ ${url}: ${(err as Error).message}`);
    return null;
  }
});

setSiteCookieJarFetcher(async (url: string): Promise<readonly SiteJarCookie[] | null> => {
  try {
    const res = await call('fetchCookieJarForSite', { url, ...inspectedTab() });
    return res?.cookies ?? null;
  } catch (err) {
    logger.info('CookieJarHost', `site RPC ✗ ${url}: ${(err as Error).message}`);
    return null;
  }
});

setCookieJarWriter({
  // The jar's engine is the browser's own: its rules are known here.
  ...(isChrome || isEdge ? { engine: 'chromium' as const } : {}),
  async set(edit: JarCookieEdit): Promise<CookieWriteResult> {
    try {
      const res = await call('setCookieForUrl', { cookie: edit });
      if (res?.cookie) return { cookie: res.cookie };
      return { cookie: null, ...(res?.error ? { error: res.error } : {}) };
    } catch (err) {
      logger.info('CookieJarHost', `set ✗ ${edit.name}: ${(err as Error).message}`);
      return { cookie: null, error: (err as Error).message };
    }
  },
  async remove(key: JarCookieKey): Promise<boolean> {
    try {
      const res = await call('removeCookieForUrl', key);
      return res?.ok ?? false;
    } catch (err) {
      logger.info('CookieJarHost', `remove ✗ ${key.name}: ${(err as Error).message}`);
      return false;
    }
  },
  async clearSite(url: string): Promise<boolean> {
    try {
      const res = await call('clearCookiesForSite', { url, ...inspectedTab() });
      return res?.ok ?? false;
    } catch (err) {
      logger.info('CookieJarHost', `clear ✗ ${url}: ${(err as Error).message}`);
      return false;
    }
  },
});
