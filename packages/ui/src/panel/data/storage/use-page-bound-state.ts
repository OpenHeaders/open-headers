/**
 * State that belongs to the page it was set on — a Storage section's
 * choice of places. A move to another page starts it over; a value set
 * before the page is known (a jump that opens the window) is the first
 * page's.
 */

import { useCallback, useState } from 'react';

interface Bound<T> {
  pageKey: string;
  value: T;
}

/**
 * @param pageKey what names the page (`''` while it is not known yet)
 * @param fresh the value a page starts with
 */
export function usePageBoundState<T>(pageKey: string, fresh: T): [T, (change: (current: T) => T) => void] {
  const [stored, setStored] = useState<Bound<T>>({ pageKey, value: fresh });
  let bound = stored;
  if (pageKey !== '' && stored.pageKey !== pageKey) {
    bound = stored.pageKey === '' ? { ...stored, pageKey } : { pageKey, value: fresh };
    setStored(bound);
  }
  const update = useCallback((change: (current: T) => T) => {
    setStored((prev) => ({ ...prev, value: change(prev.value) }));
  }, []);
  return [bound.value, update];
}
