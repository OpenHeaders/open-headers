/**
 * `inspector-window-follow` — the tab a following Inspect window moves to,
 * whether it stays for a tab in front it cannot show, and the session it has
 * of a tab.
 *
 * With following on the window shows the tab in front (`tab-in-front`). A
 * tab in front it cannot show is passed over, and the window stays as it
 * is: a page the browser will not let it enter, the window itself, and a
 * tab across the private line from the one it was last pressed on. For a
 * page it may not enter, and for one across the private line, the window
 * says that it stays (`passesOver`); the window itself in front, and no
 * tab named, change nothing of what it said.
 *
 * A turn-on of following names one session a tab, so a tab the window comes
 * back to is the session it left and its list goes on. The tab the turn-on
 * found the window on keeps the session it had. A new turn-on names every
 * session anew.
 *
 * Pure: no browser API. `inspector-window` asks it and makes the move.
 */

import type { InspectorWindowHold } from '@/shared/inspector-window-hold';
import { isTrackableUrl } from '../modules/url-utils';
import type { TabInFront } from './tab-in-front';

/** The tab the window should move to now, or `null` to stay as it is. */
export function tabToFollow(front: TabInFront | null, hold: InspectorWindowHold): number | null {
  if (!hold.follow || front === null) return null;
  if (front.tabId === hold.tabId || front.windowId === hold.windowId) return null;
  if (front.incognito !== hold.incognito) return null;
  return isTrackableUrl(front.url) ? front.tabId : null;
}

/**
 * Whether a following window stays where it is because the tab in front is
 * one it cannot show. The window itself in front, and no tab named, say
 * nothing new: what `was` so stays so.
 */
export function passesOver(front: TabInFront | null, hold: InspectorWindowHold, was: boolean): boolean {
  if (!hold.follow) return false;
  if (front === null || front.windowId === hold.windowId) return was;
  if (front.tabId === hold.tabId) return false;
  return front.incognito !== hold.incognito || !isTrackableUrl(front.url);
}

/** The session a following window has of a tab, under the turn-on it follows by. */
export function followedSession(
  turnOn: { readonly followId: string; readonly followFrom: InspectorWindowHold['followFrom'] },
  tabId: number,
): string {
  return turnOn.followFrom?.tabId === tabId ? turnOn.followFrom.token : `${turnOn.followId}:${tabId}`;
}
