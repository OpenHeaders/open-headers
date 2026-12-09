/**
 * The Docs window's navigation, handed down a host's tree.
 *
 * A host that mounts the Docs window mounts `<DocsNavProvider>` above
 * everything that may ask for a page, and says how its window is shown
 * (`setReveal`). Below it:
 *
 *   • `useDocsNav()` — the navigation itself. Its identity never
 *     changes, so a component that only asks (`openDocs`) is never
 *     re-rendered by an ask.
 *   • `useDocsNavState()` — the place shown, for the window that draws it.
 */

import type React from 'react';
import { createContext, useContext, useState, useSyncExternalStore } from 'react';
import { createDocsNav, type DocsNav, type DocsNavState } from './docs-nav';

const DocsNavContext = createContext<DocsNav | null>(null);

export const DocsNavProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [nav] = useState(createDocsNav);
  return <DocsNavContext.Provider value={nav}>{children}</DocsNavContext.Provider>;
};

export function useDocsNav(): DocsNav {
  const nav = useContext(DocsNavContext);
  if (!nav) throw new Error('useDocsNav must be used within DocsNavProvider');
  return nav;
}

/**
 * Non-throwing variant — `null` when no `DocsNavProvider` is mounted
 * above. For optional UI like a "Learn more in the docs" link that
 * hides where the Docs window is not reachable (settings hosted outside
 * the workbench tree).
 */
export function useOptionalDocsNav(): DocsNav | null {
  return useContext(DocsNavContext);
}

export function useDocsNavState(): DocsNavState {
  const nav = useDocsNav();
  return useSyncExternalStore(nav.subscribe, nav.getState);
}
