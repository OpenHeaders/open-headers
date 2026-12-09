/**
 * Where the parts of a spec's page stand in its view. The sections' tabs
 * stay at the view's top once the document's head has scrolled away, so
 * a part shows under them and one brought to the top stands under them.
 */

/** The room a part keeps over it where it is brought to the top. */
const TOP_GAP = 8;

/** Where a part brought to the top stands: under the tabs as they stand once the head is gone. */
function topLine(container: Element, tabs: Element | null): number {
  return container.getBoundingClientRect().top + (tabs?.getBoundingClientRect().height ?? 0) + TOP_GAP;
}

/** The top of the room the page's parts show in. */
export function partsTop(container: Element, tabs: Element | null): number {
  const top = container.getBoundingClientRect().top;
  return tabs === null ? top : Math.max(top, tabs.getBoundingClientRect().bottom);
}

/** Whether any of an element stands between two edges of the view. */
export function shows(top: number, bottom: number, element: Element): boolean {
  const box = element.getBoundingClientRect();
  return box.bottom > top && box.top < bottom;
}

export function bringToTop(container: HTMLElement, tabs: Element | null, part: Element): void {
  container.scrollTop += part.getBoundingClientRect().top - topLine(container, tabs);
}

/**
 * The section the view starts in: the last whose heading has reached the
 * top, the first before any has. A page scrolled to its end is in its
 * last section, whose heading may have no room to reach the top.
 */
export function sectionInView(container: HTMLElement, tabs: Element | null): string | null {
  const sections = container.querySelectorAll('section[data-section]');
  if (sections.length === 0) return null;
  const ended = container.scrollTop > 0 && container.scrollTop + container.clientHeight >= container.scrollHeight - 1;
  let inView = sections[ended ? sections.length - 1 : 0];
  if (!ended) {
    const line = topLine(container, tabs) + 1;
    for (const section of sections) {
      if ((section.firstElementChild ?? section).getBoundingClientRect().top > line) break;
      inView = section;
    }
  }
  return inView.getAttribute('data-section');
}
