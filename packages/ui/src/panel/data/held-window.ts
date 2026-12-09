/**
 * The Inspect window a panel page is held in, as its host says it
 * (`heldInspectorWindow`): the view of the window, the ask to follow the tab
 * in front, the word that the page holds an unsaved edit, and the window's
 * title.
 *
 * Nothing on a page the host does not hold as such a window — inside the
 * browser's developer tools, and on every other host.
 */

import {
  getCapability,
  type HeldInspectorWindowApi,
  type HeldInspectorWindowView,
} from '@openheaders/core/capabilities';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

const NO_CHANGES = (): void => {};
const APP_NAME = 'Open Headers';

export interface HeldWindow {
  readonly view: HeldInspectorWindowView;
  /** Ask the host to turn following on or off; the view changes when the host's record does. */
  setFollow(follow: boolean): Promise<{ ok: boolean }>;
}

/** The host's reader of the window this page is held in, the same for the page's life (`null` = none here). */
function useHeldWindowApi(): HeldInspectorWindowApi | null {
  return useMemo(() => getCapability('heldInspectorWindow')?.() ?? null, []);
}

/** The window this page is held in, as it stands now (`null` = the host holds none here). */
export function useHeldWindow(): HeldWindow | null {
  const held = useHeldWindowApi();
  const subscribe = useCallback((onChange: () => void) => held?.subscribe(onChange) ?? NO_CHANGES, [held]);
  const read = useCallback(() => held?.get() ?? null, [held]);
  const view = useSyncExternalStore(subscribe, read);
  return useMemo(
    () => (held && view ? { view, setFollow: (follow: boolean) => held.setFollow(follow) } : null),
    [held, view],
  );
}

/**
 * The held window's title names the tab it is on — or says it has none —
 * for as long as the page is held. A page nothing holds keeps its own title.
 */
export function useHeldWindowTitle(view: HeldInspectorWindowView | null): void {
  const t = useT();
  const name = view === null ? null : view.tab === null ? t('panel.heldWindow.noTab') : view.tab.title || view.tab.host;
  useEffect(() => {
    if (!name) return;
    const own = document.title;
    document.title = `${name} — ${APP_NAME}`;
    return () => {
      document.title = own;
    };
  }, [name]);
}

/**
 * Tell the host whether this page holds an edit not yet saved — at its
 * mount and whenever that changes — so the window stays on its tab while it
 * does: a move would drop the edit.
 */
export function useHeldWindowUnsaved(unsaved: boolean): void {
  const held = useHeldWindowApi();
  useEffect(() => {
    void held?.setUnsaved(unsaved).catch(() => {});
  }, [held, unsaved]);
}
