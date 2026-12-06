/**
 * The Docs pages the DevTools panel brings: Filter Syntax. The panel's
 * Docs window lists this area after the workbench's own
 * (`PanelDocsWindow`), and so does a workbench that draws the filter
 * box.
 *
 * Per-header reference lives in inline `<InfoPopover>` triggers on the
 * Headers tab — NOT in this docs registry. Keeping header info out of
 * the docs panel preserves the user's debugging flow: clicking `(i)`
 * pops anchored context instead of shoving them into a separate
 * reading surface.
 */

import { FilterOutlined } from '@ant-design/icons';
import type { DocArea, DocIdOf } from '@openheaders/ui/shared/docs/registry';
import {
  FilterOtherInputsSection,
  FilterPropertiesSection,
  FilterTextSection,
  FilterTogglesSection,
} from './sections/filter-syntax';

/** Filter Syntax — the read behind every filter box, a page a kind of
 *  token. Every host whose surfaces draw the filter box lists this area
 *  in its own Docs window. */
export const FILTER_SYNTAX_AREA = {
  id: 'filter-syntax',
  nameKey: 'panel.docs.nav.filterSyntax.title',
  summaryKey: 'panel.docs.nav.filterSyntax.summary',
  mark: <FilterOutlined />,
  groups: [
    {
      sections: [
        {
          id: 'filter-syntax-text',
          titleKey: 'panel.docs.filterSyntax.headingText',
          summaryKey: 'panel.docs.nav.filterText.summary',
          icon: <FilterOutlined />,
          Component: FilterTextSection,
          parts: [
            { id: 'filter-text', titleKey: 'panel.docs.filterSyntax.textTitle' },
            { id: 'filter-negation', titleKey: 'panel.docs.filterSyntax.negationTitle' },
            { id: 'filter-phrase', titleKey: 'panel.docs.filterSyntax.phraseTitle' },
          ],
        },
        {
          id: 'filter-syntax-properties',
          titleKey: 'panel.docs.filterSyntax.headingProperty',
          summaryKey: 'panel.docs.nav.filterProperties.summary',
          icon: <FilterOutlined />,
          Component: FilterPropertiesSection,
          parts: [
            { id: 'filter-domain', titleKey: 'panel.docs.filterSyntax.domainTitle' },
            { id: 'filter-status-code', titleKey: 'panel.docs.filterSyntax.statusCodeTitle' },
            { id: 'filter-method', titleKey: 'panel.docs.filterSyntax.methodTitle' },
            { id: 'filter-mime-type', titleKey: 'panel.docs.filterSyntax.mimeTypeTitle' },
            { id: 'filter-has-response-header', titleKey: 'panel.docs.filterSyntax.responseHeaderTitle' },
            { id: 'filter-larger-than', titleKey: 'panel.docs.filterSyntax.largerThanTitle' },
            { id: 'filter-from-cache', titleKey: 'panel.docs.filterSyntax.fromCacheTitle' },
          ],
        },
        {
          id: 'filter-syntax-toggles',
          titleKey: 'panel.docs.filterSyntax.headingToggles',
          summaryKey: 'panel.docs.nav.filterToggles.summary',
          icon: <FilterOutlined />,
          Component: FilterTogglesSection,
          parts: [
            { id: 'filter-match-case', titleKey: 'panel.docs.filterSyntax.matchCaseTitle' },
            { id: 'filter-whole-word', titleKey: 'panel.docs.filterSyntax.wholeWordTitle' },
            { id: 'filter-regex', titleKey: 'panel.docs.filterSyntax.regexTitle' },
          ],
        },
        {
          id: 'filter-syntax-other-inputs',
          titleKey: 'panel.docs.filterSyntax.otherInputsTitle',
          summaryKey: 'panel.docs.nav.filterOtherInputs.summary',
          icon: <FilterOutlined />,
          Component: FilterOtherInputsSection,
        },
      ],
    },
  ],
} as const satisfies DocArea;

/** A page of Filter Syntax, or a part of one — what the panel's own
 *  surfaces ask its Docs window for. */
export type PanelDocId = DocIdOf<readonly [typeof FILTER_SYNTAX_AREA]>;

/** The page a filter box's `(i)` card opens: the one on its three toggles. */
export const FILTER_BOX_DOC_ID: PanelDocId = 'filter-syntax-toggles';
