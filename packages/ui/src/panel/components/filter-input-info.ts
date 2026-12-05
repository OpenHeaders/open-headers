/**
 * `(i)` info-popover content for the filter box — what typed text
 * matches, and what each of the three match toggles changes. t-first
 * builder; the glyphs ride raw as the row labels, the explanations key.
 *
 * `note` is one more line a surface says of its own filter (the Network
 * filter's property terms); `onMore` opens the host's Filter Syntax
 * page, where it has one.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { TOGGLE_GLYPHS } from './filter-toggle-glyphs';

export interface FilterInputInfoOptions {
  note?: string;
  onMore?: (() => void) | null;
}

export function getFilterInputInfo(t: Translate, { note, onMore }: FilterInputInfoOptions = {}): InfoPopoverContent {
  return {
    title: t('panel.filter.info.title'),
    summary: t('panel.filter.info.summary'),
    ...(note !== undefined ? { description: note } : {}),
    ...(onMore ? { headerLink: { label: t('workbench.editors.sectionInfo.moreInformation'), onClick: onMore } } : {}),
    sections: [
      {
        heading: t('panel.docs.filterSyntax.headingToggles'),
        items: [
          { label: TOGGLE_GLYPHS.matchCase, desc: t('panel.filter.info.matchCase') },
          { label: TOGGLE_GLYPHS.wholeWord, desc: t('panel.filter.info.wholeWord') },
          { label: TOGGLE_GLYPHS.regexMode, desc: t('panel.filter.info.regex') },
        ],
      },
    ],
  };
}
