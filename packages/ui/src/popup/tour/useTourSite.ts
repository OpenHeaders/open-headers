import { hostNavigation } from '@openheaders/core/navigation';
import { useEffect, useState } from 'react';
import { isRulePage } from '../home/home-counts';

/** The site of the tab the person is on, where rules can run on it. */
export interface TourSite {
  /** Its host, as an address bar shows it. */
  host: string;
  /** The filter of a rule for the whole site. */
  urlFilter: string;
}

/** Asked once, when the tour comes up; `null` until then, and on a page rules cannot run on. */
export function useTourSite(shown: boolean): TourSite | null {
  const [site, setSite] = useState<TourSite | null>(null);

  useEffect(() => {
    if (!shown) return;
    let cancelled = false;
    void hostNavigation
      .getActiveTab()
      .catch(() => null)
      .then((tab) => {
        const url = tab?.url;
        if (cancelled || !url || !isRulePage(url)) return;
        const address = new URL(url);
        setSite({ host: address.host, urlFilter: `${address.protocol}//${address.host}/*` });
      });
    return () => {
      cancelled = true;
    };
  }, [shown]);

  return site;
}
