/**
 * The browser's windows and tabs, as the host reads them (`browserWindows`),
 * for as long as the component that asks is mounted: the host reads the
 * browser only while someone listens.
 *
 * `null` on a host that cannot read a browser; an empty list until the
 * first read answers.
 */

import { type BrowserWindowView, getCapability } from '@openheaders/core/capabilities';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

const NO_CHANGES = (): void => {};

export function useBrowserWindows(): readonly BrowserWindowView[] | null {
  const browser = useMemo(() => getCapability('browserWindows')?.() ?? null, []);
  const subscribe = useCallback((onChange: () => void) => browser?.subscribe(onChange) ?? NO_CHANGES, [browser]);
  const read = useCallback(() => browser?.get() ?? null, [browser]);
  return useSyncExternalStore(subscribe, read);
}
