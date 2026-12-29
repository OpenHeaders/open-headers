/**
 * In-tab import reports — the web host's answers for the four channels
 * the extension SW and the desktop app already serve, over the same
 * store. The tab is where an import is made, so its reports are kept in
 * the tab's own storage, a workspace at a time: the report of a page's
 * import is written, a pasted source finds its earlier report, and the
 * Data page's Reports row exports and clears them. Nothing of them goes
 * up the wire.
 */

import type { ImportReport } from '@openheaders/core/import';
import {
  clearImportReports,
  findImportReportBySourceHash,
  listImportReports,
  recordImportReport,
} from '@openheaders/oracle/entity/import-reports-store';

const IMPORT_REPORT_CHANNELS = [
  'recordImportReport',
  'listImportReports',
  'clearImportReports',
  'findImportReportBySourceHash',
] as const;

export function isImportReportsChannel(type: unknown): type is (typeof IMPORT_REPORT_CHANNELS)[number] {
  return typeof type === 'string' && (IMPORT_REPORT_CHANNELS as readonly string[]).includes(type);
}

export async function dispatchImportReportsRpc(
  type: (typeof IMPORT_REPORT_CHANNELS)[number],
  message: Record<string, unknown>,
): Promise<unknown> {
  if (type === 'recordImportReport') {
    try {
      await recordImportReport(message.report as ImportReport);
      return { success: true };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }
  if (type === 'listImportReports') {
    try {
      const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : undefined;
      return { reports: await listImportReports(workspaceId) };
    } catch {
      return { reports: [] };
    }
  }
  if (type === 'clearImportReports') {
    try {
      await clearImportReports();
      return { success: true };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }
  try {
    const sourceHash = typeof message.sourceHash === 'string' ? message.sourceHash : '';
    return { report: await findImportReportBySourceHash(sourceHash) };
  } catch {
    return { report: null };
  }
}
