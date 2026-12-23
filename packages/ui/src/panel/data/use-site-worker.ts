/**
 * `useSiteWorker` — what the inspected tab's site service worker did to
 * its rules, and the person's word on it. Asked at mount and again each
 * time the background says it changed.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { hostNavigation } from '@openheaders/core/navigation';
import type { SiteWorkerState } from '@openheaders/core/types';
import { useCallback, useEffect, useState } from 'react';

const NONE: SiteWorkerState = { handling: 'none', addresses: [] };

export interface UseSiteWorkerResult {
  state: SiteWorkerState;
  /** Leave the worker alone on this tab (`true`), or go past it again. */
  setStopped: (stopped: boolean) => void;
  /** Load the tab's page again: what was cleared is asked of the network. */
  reload: () => void;
  /** Load the tab's page again without its worker, as a forced reload does. */
  reloadPastWorker: () => void;
  /** Clear the copies left on this tab's site, which the person turned off. */
  clearCopies: () => void;
  /** Turn this off for the tab's site (`true`), or on again. */
  setOff: (off: boolean) => void;
}

export function useSiteWorker(): UseSiteWorkerResult {
  const [state, setState] = useState<SiteWorkerState>(NONE);

  useEffect(() => {
    const tabId = hostNavigation.inspectedTabId();
    if (tabId == null) return;
    let cancelled = false;
    const ask = (): void => {
      void hostBridge
        .call('getSiteWorkerState', { tabId })
        .then((answer) => {
          if (!cancelled) setState(answer.state);
        })
        .catch(() => {});
    };
    ask();
    const unsubscribe = hostBridge.subscribe('siteWorkerStateChanged', (changed) => {
      if (changed.tabId === tabId) ask();
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const setStopped = useCallback((stopped: boolean) => {
    const tabId = hostNavigation.inspectedTabId();
    if (tabId == null) return;
    void hostBridge.call('setSiteWorkerBypassStopped', { tabId, stopped }).catch(() => {});
  }, []);

  const reload = useCallback(() => hostNavigation.reloadInspectedTab(), []);

  const reloadPastWorker = useCallback(() => {
    const tabId = hostNavigation.inspectedTabId();
    if (tabId == null) return;
    void hostBridge.call('reloadTab', { tabId, bypassCache: true }).catch(() => {});
  }, []);

  const clearCopies = useCallback(() => {
    const tabId = hostNavigation.inspectedTabId();
    if (tabId == null) return;
    void hostBridge.call('clearSiteWorkerCopies', { tabId }).catch(() => {});
  }, []);

  const setOff = useCallback((off: boolean) => {
    const tabId = hostNavigation.inspectedTabId();
    if (tabId == null) return;
    void hostBridge.call('setSiteWorkerOff', { tabId, off }).catch(() => {});
  }, []);

  return { state, setStopped, reload, reloadPastWorker, clearCopies, setOff };
}
