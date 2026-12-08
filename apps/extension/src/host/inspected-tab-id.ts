/**
 * The tab a DevTools panel inspects.
 *
 * `chrome.devtools.inspectedWindow.tabId` is the host's own answer and
 * wins wherever it names a real tab. Safari answers −1 inside the panel
 * frame — only its devtools page reads the real id — so the devtools page
 * also passes the id on the panel URL, under the same parameter a panel
 * page loaded in a regular tab (the Inspect window, e2e harnesses) uses
 * to scope its feeds. That address is the one place such a page keeps its
 * tab, so pointing it at another tab is a change of its address.
 */

/** Query parameter carrying the inspected tab id on the panel page URL. */
export const INSPECTED_TAB_PARAM = 'ohInspectTabId';

function inspectedTabIdFromUrl(): number | null {
  if (typeof window === 'undefined' || !window.location?.search) return null;
  const raw = new URLSearchParams(window.location.search).get(INSPECTED_TAB_PARAM);
  if (raw === null) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id >= 0 ? id : null;
}

/**
 * Whether this page runs inside the browser's developer tools. A panel
 * page in a window of its own — the Inspect window — does not.
 */
export function insideDevtools(): boolean {
  return (chrome as unknown as { devtools?: object }).devtools !== undefined;
}

/**
 * The inspected tab's id, or `null` when nothing names one (popup, side
 * panel, tests) — the panel-only hooks that scope to this id then no-op.
 */
export function inspectedTabId(): number | null {
  const devtools = (chrome as unknown as { devtools?: { inspectedWindow?: { tabId?: number } } }).devtools;
  const id = devtools?.inspectedWindow?.tabId;
  if (typeof id === 'number' && id >= 0) return id;
  return inspectedTabIdFromUrl();
}

const moveListeners = new Set<() => void>();

/**
 * Hear the inspected tab change. Only a panel page in a window of its own
 * is ever pointed at another tab ({@link moveInspectedTabId}); inside the
 * browser's developer tools the tab is the one they were opened on.
 */
export function observeInspectedTabId(onChange: () => void): () => void {
  moveListeners.add(onChange);
  return () => {
    moveListeners.delete(onChange);
  };
}

/**
 * Point a panel page in a window of its own at another tab without loading
 * it again. The address moves, so a reload lands on the same tab, and every
 * observer hears it. Nothing happens inside the browser's developer tools,
 * or for the tab the page is already on.
 */
export function moveInspectedTabId(tabId: number): void {
  if (insideDevtools() || inspectedTabId() === tabId) return;
  const url = new URL(window.location.href);
  url.searchParams.set(INSPECTED_TAB_PARAM, String(tabId));
  window.history.replaceState(window.history.state, '', url);
  for (const listener of [...moveListeners]) listener();
}
