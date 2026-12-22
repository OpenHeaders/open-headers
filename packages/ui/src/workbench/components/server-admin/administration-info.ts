/**
 * The Administration panel's `(i)` — what a nav holds, a group a section
 * and a row a line with the sentence that says what its page covers. It
 * is built from the reader's own nav, so it names no page they have not.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import type { AdministrationNavGroup } from './administration-nav';

export function administrationInfo(groups: readonly AdministrationNavGroup[], t: Translate): InfoPopoverContent {
  const organization = groups.some((group) => group.id === 'organization');
  return {
    title: t('workbench.toolWindows.serverAdmin'),
    summary: t(
      organization
        ? 'workbench.toolWindows.info.serverAdmin.summary'
        : 'workbench.toolWindows.info.serverAdmin.workspaceSummary',
    ),
    sections: groups.map((group) => ({
      heading: t(group.labelKey),
      layout: 'stacked',
      items: group.rows.map((row) => ({ icon: row.icon, label: t(row.labelKey), desc: t(row.hintKey) })),
    })),
  };
}
