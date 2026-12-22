/**
 * The audit log as a file: a line of JSON a line of the log, as the
 * server answered it, in the order given — the format the command line's
 * export writes.
 */

import type { AuditLine } from './audit-line';

export const AUDIT_EXPORT_FILE = 'daemon-audit.jsonl';

/** One line as the export writes it. */
export function auditJsonLine(line: AuditLine): string {
  return JSON.stringify(line);
}

export function auditJsonl(lines: readonly AuditLine[]): string {
  return lines.map((line) => `${auditJsonLine(line)}\n`).join('');
}

/** Hands the person the file through the browser's own download. */
export function downloadAuditJsonl(jsonl: string): void {
  const url = URL.createObjectURL(new Blob([jsonl], { type: 'application/x-ndjson' }));
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = AUDIT_EXPORT_FILE;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
}
