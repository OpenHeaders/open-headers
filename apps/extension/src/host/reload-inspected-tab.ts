/**
 * Reload the page a panel inspects.
 *
 * `inspectedWindow.reload()` is the host's own call and stays the path
 * wherever the panel frame is bound to its tab. Two panel pages are not
 * bound. Safari's panel frame reads the tab id as −1 (see
 * `inspected-tab-id`), and a reload from there closes Web Inspector
 * instead of reloading the page, while a `tabs.reload` issued from that
 * frame does nothing. A panel page in a window of its own — the Inspect
 * window — has no `chrome.devtools` at all. In both the background
 * reloads the tab the page's address names.
 *
 * No-ops where nothing names a tab: the popup, the side panel, tests.
 */

import { call } from '@utils/bridge';
import { logger } from '@utils/logger';
import { inspectedTabId } from './inspected-tab-id';

interface InspectedWindowLike {
  tabId?: number;
  reload?: () => void;
}

export function reloadInspectedTab(): void {
  const inspectedWindow = (chrome as unknown as { devtools?: { inspectedWindow?: InspectedWindowLike } }).devtools
    ?.inspectedWindow;
  const boundTabId = inspectedWindow?.tabId;
  const unbound = typeof boundTabId === 'number' && boundTabId < 0;
  if (inspectedWindow && !unbound) {
    inspectedWindow.reload?.();
    return;
  }
  const tabId = inspectedTabId();
  if (tabId === null) return;
  void call('reloadTab', { tabId }).catch((error: Error) => {
    logger.info('Navigation', 'tab reload failed:', error.message);
  });
}
