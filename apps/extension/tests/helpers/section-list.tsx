/**
 * What a sidebar list is handed, for a suite that draws a section or a
 * list without a view above it.
 */

import type { ListFrame } from '@openheaders/ui/workbench/components/sidebar/frame/list-frame';
import { createOpenMenuRows } from '@openheaders/ui/workbench/components/sidebar/frame/open-menu-rows';
import { createRowReveal } from '@openheaders/ui/workbench/components/sidebar/frame/use-row-reveal';
import type { SectionList } from '@openheaders/ui/workbench/components/sidebar/frame/use-section-list';
import type { TreeRow } from '@openheaders/ui/workbench/components/sidebar/rows/tree-row';

/** A list's frame over a scroller of its own, which has no layout: jsdom gives none. */
export function listFrame(over: Partial<ListFrame> = {}): ListFrame {
  return { scroller: document.createElement('div'), pinnedIds: new Set(), reveal: createRowReveal(), ...over };
}

/** What a section's list shares with its view: each row drawn as its name, under its id. */
export function sectionList(over: Partial<SectionList> = {}): SectionList {
  return {
    renderRow: (row: TreeRow) => (
      <div data-testid="row" data-item-id={row.id}>
        {row.label}
      </div>
    ),
    pillOf: () => null,
    renamingId: null,
    openMenus: createOpenMenuRows(),
    reveal: createRowReveal(),
    selectedIds: new Set(),
    clearSelection: () => {},
    filterActive: false,
    ...over,
  };
}
