import { useEffect, useState } from 'react';
import { getBrowserAPI } from '@/types/browser';

/**
 * Whether the browser's toolbar holds the extension's button, asked of
 * the browser when the page opens and each time it comes back into
 * view — the person pins it in the browser's own menu, away from the
 * page. Null where the browser has no answer.
 */
export function useToolbarPin(): boolean | null {
  const [pinned, setPinned] = useState<boolean | null>(null);

  useEffect(() => {
    let gone = false;
    const read = (): void => {
      void readToolbarPin().then((answer) => {
        if (!gone) setPinned(answer);
      });
    };
    read();
    window.addEventListener('focus', read);
    document.addEventListener('visibilitychange', read);
    return () => {
      gone = true;
      window.removeEventListener('focus', read);
      document.removeEventListener('visibilitychange', read);
    };
  }, []);

  return pinned;
}

export async function readToolbarPin(): Promise<boolean | null> {
  try {
    const settings = await getBrowserAPI().action?.getUserSettings?.();
    return typeof settings?.isOnToolbar === 'boolean' ? settings.isOnToolbar : null;
  } catch {
    return null;
  }
}
