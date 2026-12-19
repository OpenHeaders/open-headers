/**
 * What the sidebar's entrance hands a view: the data the mount handed
 * it, as it came, and every function the mount handed behind one door
 * (`Sidebar.tsx`). A view is drawn again when a piece of that data
 * changes, and at no other render of the mount.
 */

import type { SidebarActionProps, SidebarDataProps } from '../Sidebar';
import type { SidebarSearchHandle } from '../useTreeSearch';

export interface SidebarActions extends SidebarActionProps {
  /** Hands the host the view's speed-search, and takes it back with null. */
  takeSearchHandle: (handle: SidebarSearchHandle | null) => void;
}

export interface SidebarViewProps extends SidebarDataProps {
  actions: SidebarActions;
}

/** No entity carries the mark: what a view reads where the mount hands no set. */
export const NO_UIDS: ReadonlySet<string> = new Set();
