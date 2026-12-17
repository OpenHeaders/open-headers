/**
 * Nav Cleanup — installs the `chrome.webNavigation` listeners that drop a
 * tab's tracked-URL set on main-frame navigation: all of it as one begins,
 * and, as the new page commits, what the page before it listed meanwhile.
 * Lives in the rule-engine driver because it operates on
 * `tabsWithActiveRules`, the same state `match-tracker` writes to.
 *
 * Not a `chrome.webRequest.*` subscriber — invariant 7 is unaffected.
 */

import { getBrowserAPI } from '@/types/browser';
import { triggerBadgeIfActive, type UpdateBadge } from './badge-trigger';
import { dropPageBefore, dropTabTracking } from './match-tracker';

export interface NavCleanupOptions {
  readonly updateBadge: UpdateBadge;
}

export function installNavCleanup(options: NavCleanupOptions): () => void {
  const api = getBrowserAPI().webNavigation;
  if (!api?.onBeforeNavigate) return noop;

  const listener = (details: chrome.webNavigation.WebNavigationBaseCallbackDetails) => {
    if (details.frameId !== 0) return;
    dropTabTracking(details.tabId);
    triggerBadgeIfActive(details.tabId, options.updateBadge);
  };

  const onCommitted = (details: chrome.webNavigation.WebNavigationTransitionCallbackDetails) => {
    if (details.frameId === 0) dropPageBefore(details.tabId);
  };

  api.onBeforeNavigate.addListener(listener);
  api.onCommitted?.addListener(onCommitted);
  return () => {
    api.onBeforeNavigate.removeListener(listener);
    api.onCommitted?.removeListener(onCommitted);
  };
}

function noop(): void {
  /* no webNavigation API on this platform */
}
