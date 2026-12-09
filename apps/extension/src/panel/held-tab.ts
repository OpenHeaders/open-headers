/**
 * The Inspect window's page keeps to the tab its hold names.
 *
 * The background keeps the hold — which window it opened, on which tab —
 * and a press on another tab moves it there. The window's page reads its own
 * hold (`own-hold`) at its start and on every change, and points itself at
 * the tab the hold names without loading again. A page no hold names is
 * moved by nothing. A hold that names no tab — a following window whose tab
 * closed — moves nothing either: the page stays where it was, as it does
 * when the hold ends.
 */

import { moveInspectedTabId } from '@/host/inspected-tab-id';
import { watchOwnHold } from '@/panel/own-hold';

export function startHeldTab(): void {
  watchOwnHold((hold) => {
    if (hold && hold.tabId !== null) moveInspectedTabId(hold.tabId);
  });
}
