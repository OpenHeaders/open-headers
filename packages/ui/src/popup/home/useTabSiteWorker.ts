import { hostBridge } from '@openheaders/core/bridge';
import { hasCapability } from '@openheaders/core/capabilities';
import { hostNavigation } from '@openheaders/core/navigation';
import type { SiteWorkerState } from '@openheaders/core/types';
import { useCallback, useEffect, useState } from 'react';

export interface TabSiteWorker {
  /** What the worker of the site on the tab the person is on did to its rules. */
  state: SiteWorkerState;
  /** Leave the worker alone on that tab (`true`), or go past it again. */
  setStopped: (stopped: boolean) => void;
  /** Load that tab's page again: what was cleared is asked of the network. */
  reload: () => void;
  /** Load that tab's page again without its worker, as a forced reload does. */
  reloadPastWorker: () => void;
  /** Clear the copies left on that tab's site, which the person turned off. */
  clearCopies: () => void;
}

interface Read {
  /** The tab the state was read for: the acts go to it. */
  tabId: number | null;
  state: SiteWorkerState;
}

const NOT_READ: Read = { tabId: null, state: { handling: 'none', addresses: [] } };

/**
 * What a site's service worker did to the rules of the tab the person is
 * on, with the acts that answer it. Asked at mount, and again when the tab
 * changes and when the background says that tab's state changed.
 *
 * Only where the browser has Debug mode, which is where the background
 * steps in: elsewhere nothing is asked and nothing is said.
 */
export function useTabSiteWorker(): TabSiteWorker {
  const [read, setRead] = useState<Read>(NOT_READ);

  useEffect(() => {
    if (!hasCapability('cdpInspection')) return;
    let cancelled = false;
    let inFront: number | null = null;
    const ask = async (): Promise<void> => {
      const tab = await hostNavigation.getActiveTab().catch(() => null);
      if (cancelled) return;
      inFront = tab?.id ?? null;
      if (!tab) {
        setRead(NOT_READ);
        return;
      }
      const answer = await hostBridge.call('getSiteWorkerState', { tabId: tab.id }).catch(() => null);
      if (cancelled || inFront !== tab.id) return;
      setRead({ tabId: tab.id, state: answer?.state ?? NOT_READ.state });
    };

    void ask();
    const unobserveTab = hostNavigation.observeActiveTabContext(() => {
      void ask();
    });
    const unsubscribe = hostBridge.subscribe('siteWorkerStateChanged', (changed) => {
      if (changed.tabId === inFront) void ask();
    });
    return () => {
      cancelled = true;
      unobserveTab();
      unsubscribe();
    };
  }, []);

  const { tabId } = read;
  const setStopped = useCallback(
    (stopped: boolean) => {
      if (tabId === null) return;
      void hostBridge.call('setSiteWorkerBypassStopped', { tabId, stopped }).catch(() => {});
    },
    [tabId],
  );
  const reload = useCallback(() => {
    if (tabId === null) return;
    void hostBridge.call('reloadTab', { tabId }).catch(() => {});
  }, [tabId]);
  const reloadPastWorker = useCallback(() => {
    if (tabId === null) return;
    void hostBridge.call('reloadTab', { tabId, bypassCache: true }).catch(() => {});
  }, [tabId]);

  const clearCopies = useCallback(() => {
    if (tabId === null) return;
    void hostBridge.call('clearSiteWorkerCopies', { tabId }).catch(() => {});
  }, [tabId]);

  return { state: read.state, setStopped, reload, reloadPastWorker, clearCopies };
}
