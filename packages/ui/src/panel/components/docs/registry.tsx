/**
 * Docs registry for the DevTools panel surface. Surfaced through the
 * panel's docs tool-window via the shared `DocsPanel` component.
 *
 * Per-header reference lives in inline `<InfoPopover>` triggers on the
 * Headers tab — NOT in this docs registry. Keeping header info out of
 * the docs panel preserves the user's debugging flow: clicking `(i)`
 * pops anchored context instead of shoving them into a separate
 * reading surface.
 */

import { FilterOutlined } from '@ant-design/icons';
import type { DocGroup, DocSection } from '@openheaders/ui/shared/docs/registry';
import { FilterSyntaxSection } from './sections/filter-syntax';

/** The Filter Syntax page — the read behind every filter box's `(i)`. */
export const FILTER_SYNTAX_SECTION_ID = 'filter-syntax';

/** The page as a section of `group` — every host whose surfaces draw
 *  the filter box lists it in its own Docs window, under its own group. */
export function filterSyntaxSection(group: string): DocSection {
  return {
    id: FILTER_SYNTAX_SECTION_ID,
    titleKey: 'panel.docs.nav.filterSyntax.title',
    summaryKey: 'panel.docs.nav.filterSyntax.summary',
    group,
    icon: <FilterOutlined />,
    Component: FilterSyntaxSection,
  };
}

const FILTER_SYNTAX_GROUP: DocGroup = {
  id: 'panel-filter',
  labelKey: 'panel.docs.nav.group.panel',
  sections: [filterSyntaxSection('panel-filter')],
};

export const PANEL_DOC_GROUPS: readonly DocGroup[] = [FILTER_SYNTAX_GROUP];

/** Section opened on first mount when no deep-link is pending. */
export const PANEL_DEFAULT_SECTION_ID = FILTER_SYNTAX_SECTION_ID;
