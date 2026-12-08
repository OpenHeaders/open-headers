/**
 * `cdp-active-tab` — "the current attachable tab", the active-tab input of
 * {@link CdpAttachController} (used by the `active` / `both` scope modes),
 * derived from the tab in front (`tab-in-front`).
 *
 * The "no-thrash" rule (§ active mode): only an *attachable* tab in front
 * is ever taken. A non-attachable page in front (new-tab, `chrome://`,
 * extension page) is passed over, so the prior attachment is left in place
 * rather than detached and re-attached when focus passes through one on the
 * way to a real page. The held tab is only cleared (`null`) when it is
 * closed with no attachable tab in front, or when it itself goes to a
 * non-attachable address.
 *
 * Pure: no browser API. `tab-in-front` asks the browser and feeds it.
 */

import { isTrackableUrl } from '../modules/url-utils';
import type { TabInFront, TabInFrontEvent } from './tab-in-front';

export interface CdpActiveTab {
  /** The tab in front as the browser names it now — its id and address are all the scope reads — and the event that asked. */
  note(front: Pick<TabInFront, 'tabId' | 'url'> | null, event: TabInFrontEvent): void;
}

export interface CdpActiveTabOptions {
  /** The current attachable tab changed (`null` = none / cleared). */
  onActiveTab(tabId: number | null): void;
}

export function createCdpActiveTab(options: CdpActiveTabOptions): CdpActiveTab {
  let held: number | null = null;
  const hold = (next: number | null): void => {
    if (next === held) return;
    held = next;
    options.onActiveTab(next);
  };

  return {
    note(front, event) {
      if (front !== null && isTrackableUrl(front.url)) hold(front.tabId);
      else if (event.kind === 'closed' && event.tabId === held) hold(null);
      else if (event.kind === 'address' && event.tabId === held && !isTrackableUrl(event.url)) hold(null);
    },
  };
}
