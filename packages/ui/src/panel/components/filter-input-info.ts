/**
 * `(i)` info-popover content for the filter box — what typed text
 * matches, and what each of the three match toggles changes. t-first
 * builder; the glyphs ride raw as the row labels, the explanations key
 * and end in the toggle's chord as the platform writes it (`shortcuts`;
 * empty for a toggle left unbound).
 *
 * `note` is one more line a surface says of its own filter (the Network
 * filter's property terms); `onMore` opens the host's Filter Syntax
 * page, where it has one.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { TEXT_MATCH_GLYPHS } from '@openheaders/ui/shared/search';
import type { FilterToggle } from './filter-toggle-shortcuts';

export interface FilterInputInfoOptions {
  shortcuts: Readonly<Record<FilterToggle, string>>;
  note?: string;
  onMore?: (() => void) | null;
}

export function getFilterInputInfo(
  t: Translate,
  { shortcuts, note, onMore }: FilterInputInfoOptions,
): InfoPopoverContent {
  return {
    title: t('panel.filter.info.title'),
    summary: t('panel.filter.info.summary'),
    ...(note !== undefined ? { description: note } : {}),
    ...(onMore ? { headerLink: { label: t('workbench.editors.sectionInfo.moreInformation'), onClick: onMore } } : {}),
    sections: [
      {
        heading: t('panel.docs.filterSyntax.headingToggles'),
        items: [
          {
            label: TEXT_MATCH_GLYPHS.matchCase,
            desc: t('panel.filter.info.matchCase', { shortcut: shortcuts.matchCase }).trimEnd(),
          },
          {
            label: TEXT_MATCH_GLYPHS.wholeWord,
            desc: t('panel.filter.info.wholeWord', { shortcut: shortcuts.wholeWord }).trimEnd(),
          },
          {
            label: TEXT_MATCH_GLYPHS.regexMode,
            desc: t('panel.filter.info.regex', { shortcut: shortcuts.regexMode }).trimEnd(),
          },
        ],
      },
    ],
  };
}
