/** How far back the When head narrows the audit log: one span at a time, counted back from now. */

import type { MessageKey } from '@openheaders/i18n';

export const AUDIT_SPANS: ReadonlyArray<{ ms: number; label: MessageKey }> = [
  { ms: 3_600_000, label: 'workbench.serverAdmin.audit.rangeLastHour' },
  { ms: 86_400_000, label: 'workbench.serverAdmin.audit.rangeLast24Hours' },
  { ms: 7 * 86_400_000, label: 'workbench.serverAdmin.audit.rangeLast7Days' },
  { ms: 30 * 86_400_000, label: 'workbench.serverAdmin.audit.rangeLast30Days' },
];
