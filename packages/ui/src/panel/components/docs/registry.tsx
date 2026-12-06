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

/** The page itself — every host whose surfaces draw the filter box lists
 *  it in its own Docs window, in a group of its own choosing. */
export const FILTER_SYNTAX_SECTION = {
  id: FILTER_SYNTAX_SECTION_ID,
  titleKey: 'panel.docs.nav.filterSyntax.title',
  summaryKey: 'panel.docs.nav.filterSyntax.summary',
  icon: <FilterOutlined />,
  Component: FilterSyntaxSection,
  parts: [
    { id: 'filter-text', titleKey: 'panel.docs.filterSyntax.textTitle' },
    { id: 'filter-negation', titleKey: 'panel.docs.filterSyntax.negationTitle' },
    { id: 'filter-phrase', titleKey: 'panel.docs.filterSyntax.phraseTitle' },
    { id: 'filter-domain', titleKey: 'panel.docs.filterSyntax.domainTitle' },
    { id: 'filter-status-code', titleKey: 'panel.docs.filterSyntax.statusCodeTitle' },
    { id: 'filter-method', titleKey: 'panel.docs.filterSyntax.methodTitle' },
    { id: 'filter-mime-type', titleKey: 'panel.docs.filterSyntax.mimeTypeTitle' },
    { id: 'filter-has-response-header', titleKey: 'panel.docs.filterSyntax.responseHeaderTitle' },
    { id: 'filter-larger-than', titleKey: 'panel.docs.filterSyntax.largerThanTitle' },
    { id: 'filter-from-cache', titleKey: 'panel.docs.filterSyntax.fromCacheTitle' },
    { id: 'filter-match-case', titleKey: 'panel.docs.filterSyntax.matchCaseTitle' },
    { id: 'filter-whole-word', titleKey: 'panel.docs.filterSyntax.wholeWordTitle' },
    { id: 'filter-regex', titleKey: 'panel.docs.filterSyntax.regexTitle' },
    { id: 'filter-other-inputs', titleKey: 'panel.docs.filterSyntax.otherInputsTitle' },
  ],
} as const satisfies DocSection;

export const PANEL_DOC_GROUPS = [
  {
    id: 'panel-filter',
    labelKey: 'panel.docs.nav.group.panel',
    sections: [FILTER_SYNTAX_SECTION],
  },
] as const satisfies readonly DocGroup[];

/** Section opened on first mount when no deep-link is pending. */
export const PANEL_DEFAULT_SECTION_ID = FILTER_SYNTAX_SECTION_ID;
