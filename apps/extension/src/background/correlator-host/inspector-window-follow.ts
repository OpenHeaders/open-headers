/**
 * `inspector-window-follow` — the tab a following Inspect window moves to,
 * why a window stays where it is though another tab is in front, and the
 * session it has of a tab.
 *
 * With following on the window shows the tab in front (`tab-in-front`). A
 * tab in front it cannot show is passed over, and the window stays as it
 * is: a page the browser will not let it enter, the window itself, and a
 * tab across the private line from the one it was last pressed on. Nor does
 * it leave a tab while its page holds an unsaved edit: a move would drop it.
 *
 * A window that stays though another tab is in front says why
 * (`whyStays`): a tab it cannot show, or an unsaved edit. The window itself
 * in front, and no tab named, change nothing of what it said; what it said
 * stands only while its cause does.
 *
 * The tab that counts as focused is the active one of the browser window
 * the person was last in (`focusedWindow`) — never the Inspect window, which
 * is in front itself whenever it is clicked into.
 *
 * A turn-on of following names one session a tab, so a tab the window comes
 * back to is the session it left and its list goes on. The tab the turn-on
 * found the window on keeps the session it had. A new turn-on names every
 * session anew.
 *
 * Pure: no browser API. `inspector-window` asks it and makes the move.
 */

import type { InspectorWindowHold, InspectorWindowStays } from '@/shared/inspector-window-hold';
import { isTrackableUrl } from '../modules/url-utils';
import type { TabInFront } from './tab-in-front';

/** Whether an unsaved edit keeps the window on the tab it holds. One that holds none has nothing to keep it on. */
export function heldByEdit(hold: InspectorWindowHold): boolean {
  return hold.unsaved && hold.tabId !== null;
}

/** The tab the window should move to now, or `null` to stay as it is. */
export function tabToFollow(front: TabInFront | null, hold: InspectorWindowHold): number | null {
  if (!hold.follow || front === null || heldByEdit(hold)) return null;
  if (front.tabId === hold.tabId || front.windowId === hold.windowId) return null;
  if (front.incognito !== hold.incognito) return null;
  return isTrackableUrl(front.url) ? front.tabId : null;
}

/**
 * Why the window stays where it is though another tab is in front (`null` =
 * it does not, or none is). A following window stays for a tab it cannot
 * show, and for an unsaved edit where it would have moved. With following
 * off only a press that an unsaved edit held back makes it say so
 * (`was`), until the edit is saved or its own tab is in front.
 */
export function whyStays(
  front: TabInFront | null,
  hold: InspectorWindowHold,
  was: InspectorWindowStays | null,
): InspectorWindowStays | null {
  const still = was === 'unsaved-edit' ? (heldByEdit(hold) ? was : null) : hold.follow ? was : null;
  if (front === null || front.windowId === hold.windowId) return still;
  if (front.tabId === hold.tabId) return null;
  if (!hold.follow) return still;
  if (front.incognito !== hold.incognito || !isTrackableUrl(front.url)) return 'cannot-show';
  return heldByEdit(hold) ? 'unsaved-edit' : null;
}

/**
 * The browser window the person was last in — the one whose active tab
 * counts as focused: that of the tab in front. With the Inspect window
 * itself in front, or no tab named, the one that was stands (`was`).
 */
export function focusedWindow(front: TabInFront | null, hold: InspectorWindowHold, was: number | null): number | null {
  return front === null || front.windowId === hold.windowId ? was : front.windowId;
}

/** The session a following window has of a tab, under the turn-on it follows by. */
export function followedSession(
  turnOn: { readonly followId: string; readonly followFrom: InspectorWindowHold['followFrom'] },
  tabId: number,
): string {
  return turnOn.followFrom?.tabId === tabId ? turnOn.followFrom.token : `${turnOn.followId}:${tabId}`;
}
