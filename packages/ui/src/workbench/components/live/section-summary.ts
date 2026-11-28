/**
 * What a shut section of the workflow view's panel says on its line (the
 * workflow runs plan, Decisions log, S39): how many it holds in words,
 * or that it holds none; and for a section that is set or not, "Off".
 */

import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';

/** What is counted, by the key that says the count. */
const COUNT_KEY = {
  rows: 'workbench.editors.live.sections.rowCount',
  values: 'workbench.editors.live.sections.valueCount',
  steps: 'workbench.editors.live.sections.stepCount',
  captures: 'workbench.editors.live.run.row.captures',
} as const satisfies Record<string, MessageKey>;

/** "2 rows", "1 capture" — "None" where there is none. */
export function countSummary(t: Translate, what: keyof typeof COUNT_KEY, count: number): string {
  return count === 0 ? t('workbench.editors.live.priority.none') : t(COUNT_KEY[what], { count });
}

/** A section with nothing set. */
export function offSummary(t: Translate): string {
  return t('workbench.editors.live.sections.off');
}
