/**
 * One page of the Docs window: its area's mark, as over the area's own
 * list, before what it is filed under — its area, then its group's
 * label — and its own title; then the page as its host wrote it. A page opened afresh starts at its top, or with the part
 * asked for pinned under the row; a page come back to is shown where it
 * was left.
 */

import type React from 'react';
import { useCallback, useEffect, useRef } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DocsArrival, DocsReadTops } from './docs-reading';
import { type DocTarget, docFilingKeys } from './registry';
import { DocSectionContext, type SectionRegister, SectionRegistryContext } from './shared';

/** The room left between the row and a part a link landed on. */
const PART_GAP = 8;
/** How long the layout must hold still before a part stops being pinned. */
const SETTLE_MS = 180;

interface DocsPageProps {
  target: DocTarget;
  arrival: DocsArrival;
  tops: DocsReadTops;
  scrollRef: React.RefObject<HTMLDivElement | null>;
}

const DocsPage: React.FC<DocsPageProps> = ({ target, arrival, tops, scrollRef }) => {
  const t = useT();
  const anchors = useRef(new Map<string, HTMLDivElement>());
  const register = useCallback<SectionRegister>((id, el) => {
    if (el) anchors.current.set(id, el);
    else anchors.current.delete(id);
  }, []);

  const pageId = target.section.id;
  const partId = target.part?.id ?? null;
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    if (arrival.returned) {
      container.scrollTop = tops.pages.get(pageId) ?? 0;
      return;
    }
    if (partId === null) {
      container.scrollTop = 0;
      tops.pages.set(pageId, 0);
      return;
    }
    // Pinned again while the layout settles; once it holds still the
    // pin ends, so a later resize never pulls a reader back to the part.
    let settle: ReturnType<typeof setTimeout> | null = null;
    const pin = () => {
      const part = anchors.current.get(partId);
      if (!part) return;
      const box = container.getBoundingClientRect();
      const at = part.getBoundingClientRect();
      if (box.height === 0 || at.height === 0) return;
      container.scrollTop = Math.max(0, container.scrollTop + (at.top - box.top) - PART_GAP);
      tops.pages.set(pageId, container.scrollTop);
      if (settle) clearTimeout(settle);
      settle = setTimeout(() => observer.disconnect(), SETTLE_MS);
    };
    const observer = new ResizeObserver(pin);
    pin();
    observer.observe(container);
    return () => {
      observer.disconnect();
      if (settle) clearTimeout(settle);
    };
  }, [pageId, partId, arrival, tops, scrollRef]);

  const Page = target.section.Component;
  const [area, label] = docFilingKeys(target).map((key) => t(key));
  return (
    <SectionRegistryContext.Provider value={register}>
      <div
        ref={scrollRef}
        className="oh-docs-scroll oh-docs-page"
        onScroll={(e) => tops.pages.set(pageId, e.currentTarget.scrollTop)}
      >
        <div className="oh-docs-page-head">
          <span className="oh-docs-area-head-mark">{target.area.mark}</span>
          <div className="oh-docs-page-head-text">
            <div className="oh-docs-kicker">
              <span className="oh-docs-kicker-area">{area}</span>
              {label !== undefined && ` · ${label}`}
            </div>
            <h2 className="oh-docs-title">{t(target.section.titleKey)}</h2>
          </div>
        </div>
        <DocSectionContext.Provider value={target.section}>
          <Page />
        </DocSectionContext.Provider>
      </div>
    </SectionRegistryContext.Provider>
  );
};

export default DocsPage;
