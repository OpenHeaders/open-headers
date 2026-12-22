/**
 * How far back the audit log is read, at the head of the page's header
 * row, where a list the page holds whole has its search: any time, or
 * the last hour, day, week or month. One span at a time; the log is read
 * again for each.
 */

import { Segmented } from 'antd';
import type React from 'react';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';

/** The choice that leaves the log as far back as the server keeps it. */
const ANY_TIME = 0;

const SPANS: ReadonlyArray<{ ms: number; label: MessageKey }> = [
  { ms: ANY_TIME, label: 'workbench.serverAdmin.audit.filterAnyTime' },
  { ms: 3_600_000, label: 'workbench.serverAdmin.audit.rangeLastHour' },
  { ms: 86_400_000, label: 'workbench.serverAdmin.audit.rangeLast24Hours' },
  { ms: 7 * 86_400_000, label: 'workbench.serverAdmin.audit.rangeLast7Days' },
  { ms: 30 * 86_400_000, label: 'workbench.serverAdmin.audit.rangeLast30Days' },
];

const AuditSpan: React.FC<{
  sinceMs: number | undefined;
  onSince: (sinceMs: number | undefined) => void;
}> = ({ sinceMs, onSince }) => {
  const t = useT();
  return (
    <Segmented<number>
      size="small"
      value={sinceMs ?? ANY_TIME}
      onChange={(ms) => onSince(ms === ANY_TIME ? undefined : ms)}
      aria-label={t('workbench.serverAdmin.audit.colWhen')}
      options={SPANS.map(({ ms, label }) => ({
        value: ms,
        label: <span data-span={ms}>{t(label)}</span>,
      }))}
      data-testid="server-admin-audit-span"
    />
  );
};

export default AuditSpan;
