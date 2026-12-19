/**
 * useExampleParent — the request a saved response hangs under, by the
 * example's uid: what opens the request's row when the example's tab
 * comes to the front. Null while the example is not in the mirror yet;
 * the reader is another function once the examples change, so whoever
 * waited for one asks again.
 */

import { useCallback } from 'react';

export function useExampleParent(
  byRequest: ReadonlyMap<string, readonly { uid: string }[]>,
): (exampleUid: string) => string | null {
  return useCallback(
    (exampleUid: string): string | null => {
      for (const [requestUid, examples] of byRequest) {
        if (examples.some((example) => example.uid === exampleUid)) return requestUid;
      }
      return null;
    },
    [byRequest],
  );
}
