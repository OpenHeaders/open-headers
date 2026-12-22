/**
 * The Export press of the Audit page: the whole log as it is narrowed,
 * read from the server and handed over as a file, with whether one is
 * being made and what the last one failed with.
 */

import { useState } from 'react';
import { auditJsonl, downloadAuditJsonl } from './audit-export';
import { type AuditFilters, readAuditForExport } from './audit-query';
import type { AuditNames } from './audit-search';

export interface AuditExport {
  readonly exporting: boolean;
  readonly error: string | null;
  exportNow(): Promise<void>;
}

export function useAuditExport(filters: AuditFilters, names: AuditNames): AuditExport {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function exportNow(): Promise<void> {
    setExporting(true);
    setError(null);
    try {
      downloadAuditJsonl(auditJsonl(await readAuditForExport(filters, names)));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setExporting(false);
    }
  }

  return { exporting, error, exportNow };
}
