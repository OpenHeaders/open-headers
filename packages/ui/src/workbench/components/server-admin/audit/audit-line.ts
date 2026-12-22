/**
 * A line of the server's audit log as its query answers it: who asked,
 * what — a capability and, on a decision made by act, the act — where,
 * when, and whether it was allowed. The shapes are the wire's own.
 */

import type { BridgeRpcRequest, BridgeRpcResponse } from '@openheaders/core/bridge';

export type AuditRequest = BridgeRpcRequest<'oh.daemon.audit.query'>;
export type AuditPage = BridgeRpcResponse<'oh.daemon.audit.query'>;
/** What a read is searched for: the text, and the values the page's names for things resolved to. */
export type AuditSearch = NonNullable<AuditRequest['search']>;
export type AuditLine = AuditPage['entries'][number];
/** Where a part of the log ended: the next part is read after it. */
export type AuditCursor = NonNullable<AuditPage['nextCursor']>;

export type AuditOutcome = 'allow' | 'deny';

export function outcomeOf(line: AuditLine): AuditOutcome {
  return line.decision.allow ? 'allow' : 'deny';
}

/** The most exact name the server has for what was asked: the act where one was judged, else the capability. */
export function askedCode(line: AuditLine): string {
  return line.act ?? line.capability;
}
