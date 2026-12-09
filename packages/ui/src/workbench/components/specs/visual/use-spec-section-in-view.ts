/**
 * The section a spec's page shows at the top of its view, for the tab
 * that marks it. It follows the page as it is scrolled, as its parts
 * open and fold, and as its room changes size.
 *
 * A section brought to the top by its own name is held as the one in
 * view for as long as the page stays where that left it: the page's
 * last sections may have no room to reach the top, and the tab pressed
 * is the one marked all the same.
 */

import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SpecPage } from '../spec-page';
import { sectionInView } from './spec-page-view';

export interface SpecSectionInView {
  /** The outline key of the section the view starts in. */
  section: string | null;
  /** Says the section just brought to the top by its own name. */
  hold: (section: string) => void;
}

export function useSpecSectionInView(
  containerRef: RefObject<HTMLElement | null>,
  tabsRef: RefObject<HTMLElement | null>,
  page: SpecPage | null,
): SpecSectionInView {
  const [section, setSection] = useState<string | null>(null);
  const heldRef = useRef<{ section: string; top: number } | null>(null);

  const read = useCallback(() => {
    const container = containerRef.current;
    if (container === null) return;
    const held = heldRef.current;
    if (held !== null && container.scrollTop === held.top) {
      setSection(held.section);
      return;
    }
    heldRef.current = null;
    setSection(sectionInView(container, tabsRef.current));
  }, [containerRef, tabsRef]);

  const hold = useCallback(
    (brought: string) => {
      const container = containerRef.current;
      if (container === null) return;
      heldRef.current = { section: brought, top: container.scrollTop };
      setSection(brought);
    },
    [containerRef],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: a page read anew holds new sections, in what may be a new element
  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;
    read();
    container.addEventListener('scroll', read, { passive: true });
    const sizes = new ResizeObserver(read);
    sizes.observe(container);
    if (container.firstElementChild !== null) sizes.observe(container.firstElementChild);
    return () => {
      container.removeEventListener('scroll', read);
      sizes.disconnect();
    };
  }, [containerRef, read, page]);

  return useMemo(() => ({ section, hold }), [section, hold]);
}
