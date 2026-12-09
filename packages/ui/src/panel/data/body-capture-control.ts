/**
 * What the host offers under the notice of a request whose content nothing
 * kept: its way to have the next one kept, for the browser tab the request
 * ran in, and — where the host knows a closer reason than the "no feed was
 * open" notice's own sentence — that reason in its place.
 *
 * The Response and Preview panes are shared by every host and know neither
 * a tab's identity nor a control plane, so the surface that mounts them
 * provides the offer — the in-browser panel a reload, its own Debug mode
 * switch or, on a tab the user paused, the pause and its Resume; the
 * workbench the owning browser's Debug mode control. A surface with
 * nothing to offer provides nothing, and the notice stands alone.
 */

import { createContext, type ReactNode, useContext } from 'react';
import type { PageReloadOffer } from './page-reload-offer';

export interface BodyCaptureOffer {
  /** The control under the notice. */
  readonly control: ReactNode;
  /** Said in place of the "no feed was open" notice's own sentence. */
  readonly detail?: string;
  /** The way forward is the request made again, and this is the host's
   *  reload: the notice draws it, behind the request's own "Send again"
   *  where it has one — beside the point once the page has loaded again
   *  without making the request. */
  readonly reload?: PageReloadOffer;
}

export const BodyCaptureControlContext = createContext<BodyCaptureOffer | null>(null);

export function useBodyCaptureControl(): BodyCaptureOffer | null {
  return useContext(BodyCaptureControlContext);
}
