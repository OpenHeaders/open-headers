/**
 * The document a tab shows now, read live in the two ways a listed request
 * may name the document that made it: the browser's own id of the document,
 * and the debugger's loader of it.
 */

import { getBrowserAPI } from '@/types/browser';
import type { RawGetFrameTree } from '../correlator-host/cdp-raw-payloads';
import { ROOT_SESSION_ID } from '../correlator-host/cdp-session';
import type { CdpSessionSender } from '../correlator-host/cdp-session-sender';

/** The id of the document in the tab's main frame; none where the browser gives no such id. */
export async function documentShown(tabId: number): Promise<string | undefined> {
  const webNavigation = getBrowserAPI().webNavigation;
  if (!webNavigation?.getFrame) return undefined;
  try {
    const frame = await webNavigation.getFrame({ tabId, frameId: 0 });
    return frame?.documentId || undefined;
  } catch {
    return undefined;
  }
}

/** The loader of the document in the tab's main frame; none where no debugger is on the tab. */
export async function loaderShown(sender: CdpSessionSender, tabId: number): Promise<string | undefined> {
  try {
    const result = (await sender.sendOnSession(tabId, ROOT_SESSION_ID, 'Page.getFrameTree')) as
      | RawGetFrameTree
      | undefined;
    return result?.frameTree?.frame?.loaderId;
  } catch {
    return undefined;
  }
}
