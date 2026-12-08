/**
 * Surface identity resolvers — browser-extension host bindings.
 *
 * The host-neutral identity builder lives in
 * `@openheaders/ui/shared/awareness/surface-identity`; this module supplies the
 * platform-specific half for each extension surface:
 *
 * - **Popup** can't be focused programmatically by another surface
 *   (popups dismiss on focus loss); navigation is omitted.
 * - **Workbench** runs in a regular browser tab. `chrome.tabs.getCurrent()`
 *   resolves the `(tabId, windowId)` peer-addressable pair, and
 *   `document.title` is the entity-aware tab title.
 * - **DevTools panel** runs inside the DevTools window with no `tabs`
 *   permission for itself; `chrome.devtools.inspectedWindow.tabId` is
 *   the tab it inspects, which is what the user wants to switch back
 *   to in order to bring this DevTools instance into view.
 * - **Side panel** has its own page realm and can be re-opened with
 *   `chrome.sidePanel.open({ windowId })`.
 *
 * Each host ships its own analogous resolver module — Electron resolves
 * navigation from its window manager, the web app from the browser
 * history API — and calls `buildIdentity` with the same contract.
 */

import {
  buildIdentity,
  observeDocumentTitle,
  type SurfaceIdentityHandle,
} from '@openheaders/ui/shared/awareness/surface-identity';
import { inspectedTabId, observeInspectedTabId } from './inspected-tab-id';

/** Lookup of `chrome.tabs.getCurrent()` (workbench / sidepanel) wrapped
 *  to tolerate Firefox's promise-returning shape. */
function getCurrentTab(): Promise<chrome.tabs.Tab | null> {
  return new Promise((resolve) => {
    try {
      const api: typeof chrome.tabs | undefined = chrome.tabs;
      if (!api?.getCurrent) {
        resolve(null);
        return;
      }
      // Firefox returns a Promise; Chrome calls the callback. We invoke
      // with the callback in both shapes — Firefox's polyfill ignores
      // the callback when a promise is also returned, so handling both
      // arms is safe.
      const maybe = api.getCurrent((tab) => resolve(tab ?? null)) as
        | Promise<chrome.tabs.Tab | undefined>
        | undefined
        | void;
      if (maybe && typeof (maybe as Promise<chrome.tabs.Tab | undefined>).then === 'function') {
        (maybe as Promise<chrome.tabs.Tab | undefined>).then((tab) => resolve(tab ?? null)).catch(() => resolve(null));
      }
    } catch {
      resolve(null);
    }
  });
}

/** One tab's title (its hostname where it has none) — reads
 *  `chrome.tabs.get(tabId)` and re-reads on `chrome.tabs.onUpdated`
 *  events scoped to that tab so the context follows page navigations and
 *  title changes (e.g. SPAs that update document.title client-side).
 *  Applies the RAW page title/hostname; viewers compose the
 *  "DevTools — …" framing in their own locale. */
function observeTabContext(tabId: number, apply: (context: string) => void): () => void {
  const buildContext = (tab: chrome.tabs.Tab | undefined): string => {
    if (!tab) return '';
    if (tab.title && tab.title.trim().length > 0) return tab.title;
    if (tab.url) {
      try {
        return new URL(tab.url).hostname;
      } catch {
        /* fall through */
      }
    }
    return '';
  };

  let disposed = false;
  const refresh = (): void => {
    try {
      chrome.tabs.get(tabId, (tab) => {
        // Reading lastError clears it; the tab may have closed.
        void chrome.runtime.lastError;
        if (disposed) return;
        apply(buildContext(tab));
      });
    } catch {
      /* ignore — apply stays at last known value */
    }
  };
  refresh();

  const listener = (changedId: number, changeInfo: { title?: string; url?: string; status?: string }): void => {
    if (changedId !== tabId) return;
    if (changeInfo.title === undefined && changeInfo.url === undefined && changeInfo.status === undefined) return;
    refresh();
  };
  try {
    chrome.tabs.onUpdated?.addListener(listener);
  } catch {
    /* permissions may be missing in some packaging; fall back to one-shot */
  }

  return () => {
    disposed = true;
    try {
      chrome.tabs.onUpdated?.removeListener(listener);
    } catch {
      /* ignore */
    }
  };
}

/** Inspected-tab source for DevTools panels — the context of the tab
 *  the panel inspects, taken up again on the new tab when the panel is
 *  pointed at another. */
function observeInspectedTab(apply: (context: string) => void): () => void {
  if (!chrome.tabs?.get) return () => {};
  const watch = (): (() => void) => {
    const tabId = inspectedTabId();
    return tabId === null ? () => {} : observeTabContext(tabId, apply);
  };
  let stop = watch();
  const stopMoves = observeInspectedTabId(() => {
    stop();
    stop = watch();
  });
  return () => {
    stopMoves();
    stop();
  };
}

/** Workbench tab identity — context tracks `document.title` so other
 *  surfaces see the same string the user sees on the browser tab strip
 *  (e.g. `"#4 New Header Rule — Open Headers"`). Peer-addressable by
 *  `(tabId, windowId)`. */
export function resolveWorkbenchIdentity(initialContext?: string): SurfaceIdentityHandle {
  return buildIdentity({
    appId: 'extension',
    surfaceKind: 'workbench',
    initialContext,
    observeContext: observeDocumentTitle,
    resolveNavigation: async () => {
      const tab = await getCurrentTab();
      if (!tab || tab.id === undefined || tab.windowId === undefined) return null;
      return {
        kind: 'chrome-tab',
        tabId: tab.id,
        windowId: tab.windowId,
        url: tab.url,
      };
    },
  });
}

/** Popup identity — tracks the popup's own document.title. Not
 *  peer-addressable; popups dismiss on focus loss. */
export function resolvePopupIdentity(initialContext?: string): SurfaceIdentityHandle {
  return buildIdentity({
    appId: 'extension',
    surfaceKind: 'popup',
    initialContext,
    observeContext: observeDocumentTitle,
  });
}

/** Side panel identity — tracks document.title; re-openable via
 *  `chrome.sidePanel.open({ windowId })`. */
export function resolveSidePanelIdentity(initialContext?: string): SurfaceIdentityHandle {
  return buildIdentity({
    appId: 'extension',
    surfaceKind: 'sidepanel',
    initialContext,
    observeContext: observeDocumentTitle,
    resolveNavigation: async () => {
      const tab = await getCurrentTab();
      if (!tab || tab.windowId === undefined) return null;
      return { kind: 'side-panel', windowId: tab.windowId, tabId: tab.id };
    },
  });
}

/** DevTools panel identity — context tracks the *inspected* tab's
 *  title (the page the user opened DevTools on), not the panel's own
 *  document.title. Peer-addressable indirectly via the inspected tab;
 *  switching to that tab brings the user adjacent to the DevTools
 *  window where this panel lives. A panel pointed at another tab names
 *  that tab from then on. */
export function resolveDevPanelIdentity(initialContext?: string): SurfaceIdentityHandle {
  return buildIdentity({
    appId: 'extension',
    surfaceKind: 'devpanel',
    initialContext,
    observeContext: observeInspectedTab,
    resolveNavigation: async () => {
      try {
        const tabId = inspectedTabId();
        if (tabId === null) return null;
        return { kind: 'devtools-inspected-tab', inspectedTabId: tabId };
      } catch {
        return null;
      }
    },
    observeNavigation: observeInspectedTabId,
  });
}
