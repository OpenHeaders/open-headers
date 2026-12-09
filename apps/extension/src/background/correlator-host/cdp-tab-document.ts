/**
 * `cdp-tab-document` — "this tab holds a new page the debugger may
 * enter", the outcome-clearing input of {@link CdpAttachController}.
 *
 * The reconciler remembers a refused or dropped attachment for the page
 * the tab was on, so it does not keep knocking on a page the browser will
 * not open to it. A main-frame commit is a new page: the remembered
 * outcome no longer describes it, and the tab gets one more try.
 *
 * Only a trackable address is reported — a browser page would be refused
 * again, and reporting it would only repeat the fault. A reload commits
 * like any navigation, so a page reloaded without what blocked it is
 * tried again too.
 *
 * The chrome plumbing lives here so the controller stays effect-only over
 * its injected inputs. Inert when `webNavigation` is unavailable.
 */

import { webNavigation } from '@utils/browser-api.js';
import { logger } from '@utils/logger';
import { isTrackableUrl } from '../modules/url-utils';

export interface CdpTabDocument {
  /** Detach the listener. Tests / SW shutdown only. */
  dispose(): void;
}

export interface CdpTabDocumentOptions {
  /** The tab's main frame committed a page at a trackable address. */
  onDocument(tabId: number): void;
}

export function startCdpTabDocument(options: CdpTabDocumentOptions): CdpTabDocument {
  const committed = webNavigation?.onCommitted;
  if (!committed) {
    logger.info('CdpTabDocument', 'webNavigation API unavailable — attach retry on a new page disabled');
    return { dispose: () => {} };
  }

  const onCommitted = (details: chrome.webNavigation.WebNavigationTransitionCallbackDetails): void => {
    if (details.frameId !== 0 || !isTrackableUrl(details.url)) return;
    options.onDocument(details.tabId);
  };

  committed.addListener(onCommitted);
  return {
    dispose: () => {
      try {
        committed.removeListener(onCommitted);
      } catch {
        /* already gone — SW shutdown */
      }
    },
  };
}
