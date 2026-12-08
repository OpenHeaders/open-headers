/**
 * `inspector-window-follow` — the tab a following Inspect window moves to,
 * and the session it has of that tab.
 *
 * With following on the window shows the tab in front (`tab-in-front`). A
 * tab in front it cannot show is passed over, and the window stays as it
 * is: a page the browser will not let it enter, the window itself, and a
 * tab across the private line from the one it was last pressed on.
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

/** The session a following window has of a tab, under the turn-on it follows by. */
export function followedSession(
  turnOn: { readonly followId: string; readonly followFrom: InspectorWindowHold['followFrom'] },
  tabId: number,
): string {
  return turnOn.followFrom?.tabId === tabId ? turnOn.followFrom.token : `${turnOn.followId}:${tabId}`;
}
