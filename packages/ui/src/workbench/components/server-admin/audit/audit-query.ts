/**
 * What the Audit page asks of the server's audit log. The log is the
 * server's to narrow: a read names one user, one kind, one outcome, one
 * workspace and how far back, and answers a part of the log with where
 * the next part starts — never a total, and no search over its text. The
 * page reads newest first, a hundred lines a part; an export reads the
 * whole narrowed log oldest first, as the command line's export does.
 */

import { hostBridge } from '@openheaders/core/bridge';
import type { AuditCursor, AuditLine, AuditOutcome, AuditPage, AuditRequest } from './audit-line';

/** What the log is narrowed by; a part left out narrows nothing. */
export interface AuditFilters {
  readonly userId?: string;
  readonly capability?: string;
  readonly outcome?: AuditOutcome;
  readonly workspaceId?: string;
  /** How far back from now the log is read, in milliseconds; left out, as far back as the server keeps. */
  readonly sinceMs?: number;
}

export const NO_AUDIT_FILTERS: AuditFilters = {};

/** The lines of one part of the log, as the page reads it. */
export const AUDIT_PART_LINES = 100;
/** An export reads the largest part the server answers. */
const EXPORT_PART_LINES = 500;

export function isNarrowed(filters: AuditFilters): boolean {
  return Object.values(filters).some((value) => value !== undefined);
}

export function auditRequest(
  filters: AuditFilters,
  order: 'asc' | 'desc',
  limit: number,
  now: number,
  after?: AuditCursor,
): AuditRequest {
  return {
    order,
    limit,
    ...(filters.userId === undefined ? {} : { actorUserId: filters.userId }),
    ...(filters.capability === undefined ? {} : { capability: filters.capability }),
    ...(filters.outcome === undefined ? {} : { allow: filters.outcome === 'allow' }),
    ...(filters.workspaceId === undefined ? {} : { workspaceId: filters.workspaceId }),
    ...(filters.sinceMs === undefined ? {} : { sinceIso: new Date(now - filters.sinceMs).toISOString() }),
    ...(after === undefined ? {} : { after }),
  };
}

/** One part of the narrowed log, newest first: its first, or the one after `after`. */
export function readAuditPart(filters: AuditFilters, after?: AuditCursor): Promise<AuditPage> {
  return hostBridge.call('oh.daemon.audit.query', auditRequest(filters, 'desc', AUDIT_PART_LINES, Date.now(), after));
}

/** The whole narrowed log, oldest first, read a part after a part from one moment's "how far back". */
export async function readAuditForExport(filters: AuditFilters): Promise<AuditLine[]> {
  const now = Date.now();
  const lines: AuditLine[] = [];
  let after: AuditCursor | undefined;
  for (;;) {
    const part = await hostBridge.call(
      'oh.daemon.audit.query',
      auditRequest(filters, 'asc', EXPORT_PART_LINES, now, after),
    );
    lines.push(...part.entries);
    if (part.nextCursor === null) return lines;
    after = part.nextCursor;
  }
}
