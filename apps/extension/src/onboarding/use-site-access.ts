import { useEffect, useState } from 'react';
import { getBrowserAPI } from '@/types/browser';

/**
 * Every website, as the browser is asked for it. Safari answers no to
 * `<all_urls>` even once every website is allowed, and yes to this.
 */
const EVERY_WEBSITE: chrome.permissions.Permissions = { origins: ['*://*/*'] };

/**
 * Whether the extension is allowed on every website, asked of the browser
 * when the page opens, each time the browser says an allowance was given
 * or taken back, and each time the page comes back into view — the person
 * allows it in the browser's own settings, away from the page. Null where
 * the browser has no answer.
 */
export function useSiteAccess(): boolean | null {
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let gone = false;
    const read = (): void => {
      void readSiteAccess().then((answer) => {
        if (!gone) setAllowed(answer);
      });
    };
    read();
    const permissions = getBrowserAPI().permissions;
    permissions?.onAdded?.addListener(read);
    permissions?.onRemoved?.addListener(read);
    window.addEventListener('focus', read);
    document.addEventListener('visibilitychange', read);
    return () => {
      gone = true;
      permissions?.onAdded?.removeListener(read);
      permissions?.onRemoved?.removeListener(read);
      window.removeEventListener('focus', read);
      document.removeEventListener('visibilitychange', read);
    };
  }, []);

  return allowed;
}

export async function readSiteAccess(): Promise<boolean | null> {
  try {
    const answer = await getBrowserAPI().permissions?.contains?.(EVERY_WEBSITE);
    return typeof answer === 'boolean' ? answer : null;
  } catch {
    return null;
  }
}
