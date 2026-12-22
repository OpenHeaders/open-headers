import { hostBridge } from '@openheaders/core/bridge';
import { hostNavigation } from '@openheaders/core/navigation';
import type { ActiveRule } from '@openheaders/core/types';
import { useEffect, useState } from 'react';

export interface TabRules {
  /** The active tab's address; `undefined` until the first answer, and for a tab with none. */
  url: string | undefined;
  /** The rules worth showing for that tab; `null` until the first answer. */
  rules: readonly ActiveRule[] | null;
}

const NOT_ASKED: TabRules = { url: undefined, rules: null };

/**
 * The rules that apply on the tab the person is on. Asked at mount, and
 * again when the tab navigates or changes, when stored rules change, when
 * the background tracks a new address of the page, and when what a site's
 * service worker did to the rules of a tab changes.
 */
export function useTabRules(): TabRules {
  const [state, setState] = useState<TabRules>(NOT_ASKED);

  useEffect(() => {
    let cancelled = false;
    const ask = async (): Promise<void> => {
      const tab = await hostNavigation.getActiveTab().catch(() => null);
      if (cancelled) return;
      if (!tab) {
        setState({ url: undefined, rules: [] });
        return;
      }
      const answer = await hostBridge
        .call('getActiveRulesForTab', { tabId: tab.id, tabUrl: tab.url })
        .catch(() => null);
      if (cancelled) return;
      setState({ url: tab.url, rules: answer?.activeRules ?? [] });
    };

    void ask();
    const unobserveTab = hostNavigation.observeActiveTabContext(() => {
      void ask();
    });
    const unsubscribeTracked = hostBridge.subscribe('trackedUrlsUpdated', () => {
      void ask();
    });
    // A rule a site's service worker holds back is left out of the answer.
    const unsubscribeSiteWorker = hostBridge.subscribe('siteWorkerStateChanged', () => {
      void ask();
    });
    return () => {
      cancelled = true;
      unobserveTab();
      unsubscribeTracked();
      unsubscribeSiteWorker();
    };
  }, []);

  return state;
}
