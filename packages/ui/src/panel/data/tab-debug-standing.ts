/**
 * How Debug mode stands on the browser tab a surface shows, for a sentence
 * that depends on what keeps a request now and for the control that changes
 * it. The surface that knows the tab provides it; one that knows none
 * provides nothing, and such a sentence stays in its general form.
 */

import { createContext, type ReactNode, useContext } from 'react';

/**
 * What keeps the tab's requests whole now:
 *
 *   - `nothing`    — neither the debugger nor the browser's DevTools;
 *   - `paused`     — Debug mode is on and the user's Cancel keeps this tab out;
 *   - `debug-mode` — the debugger is on the tab, or on its way onto it;
 *   - `devtools`   — the browser's DevTools, open behind the panel.
 */
export type TabKeeping = 'nothing' | 'paused' | 'debug-mode' | 'devtools';

export interface TabDebugStanding {
  readonly keeping: TabKeeping;
  /**
   * Since when the debugger on the tab now has been there, in wall-clock ms: a
   * request that started earlier was watched by another attachment, or by
   * none. Absent while no debugger is on the tab, and while one is on its way.
   */
  readonly debuggerSinceMs?: number;
  /** The way to bring Debug mode onto the tab: its switch, or the Resume of a pause. Absent where it is on. */
  readonly control?: ReactNode;
}

export const TabDebugStandingContext = createContext<TabDebugStanding | null>(null);

export function useTabDebugStanding(): TabDebugStanding | null {
  return useContext(TabDebugStandingContext);
}
