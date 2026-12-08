/**
 * `inspector-window-follow` — the tab a following Inspect window moves to.
 *
 * With following on the window shows the tab in front (`tab-in-front`). A
 * tab in front it cannot show is passed over, and the window stays as it
 * is: a page the browser will not let it enter, the window itself, and a
 * tab across the private line from the one it was last pressed on.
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
