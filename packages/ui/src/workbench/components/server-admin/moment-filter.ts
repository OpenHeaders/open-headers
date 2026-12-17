/**
 * A filter by when something last happened to a row: in the last day,
 * in the last week, not for a month, or never. The spans overlap, so
 * one is picked at a time. A row whose moment is not known — an older
 * server does not say it — is in none of them.
 */

import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { ListFilter } from './list-filter';

const DAY_MS = 86_400_000;

type Span = 'day' | 'week' | 'stale' | 'never';

const SPANS: ReadonlyArray<{ span: Span; label: MessageKey }> = [
  { span: 'day', label: 'workbench.serverAdmin.list.last24Hours' },
  { span: 'week', label: 'workbench.serverAdmin.list.last7Days' },
  { span: 'stale', label: 'workbench.serverAdmin.list.over30Days' },
  { span: 'never', label: 'workbench.serverAdmin.list.never' },
];

export function momentFilter<T>(
  momentOf: (row: T) => number | null | undefined,
  now: number,
  t: Translate,
): ListFilter<T> {
  return {
    single: true,
    values: SPANS.map(({ span, label }) => ({ value: span, label: t(label) })),
    has: (row, value) => {
      const moment = momentOf(row);
      if (moment === undefined) return false;
      if (moment === null) return value === 'never';
      if (value === 'day') return now - moment <= DAY_MS;
      if (value === 'week') return now - moment <= 7 * DAY_MS;
      return value === 'stale' && now - moment > 30 * DAY_MS;
    },
  };
}
