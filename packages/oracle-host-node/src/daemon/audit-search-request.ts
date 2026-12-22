/**
 * The search an audit query carries, read off the wire. The asker is a
 * page that turned the names it shows into the values the log holds; what
 * it sends is taken as data alone and bounded, since every value becomes
 * a parameter of one statement. A search with no text is no search.
 */

import type { AuditQuerySearch } from '../sync/sqlite-audit-log';

/** The longest text a search is made for. */
export const AUDIT_SEARCH_MAX_TEXT = 200;
/** The most values of one kind a search names. */
export const AUDIT_SEARCH_MAX_VALUES = 500;

function strings(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const kept = value
    .filter((each): each is string => typeof each === 'string' && each !== '')
    .slice(0, AUDIT_SEARCH_MAX_VALUES);
  return kept.length > 0 ? kept : undefined;
}

function outcomes(value: unknown): boolean[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const kept = [true, false].filter((allow) => value.includes(allow));
  return kept.length > 0 ? kept : undefined;
}

export function parseAuditSearch(value: unknown): AuditQuerySearch | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const sent: Record<string, unknown> = { ...value };
  const text = typeof sent.text === 'string' ? sent.text.trim().slice(0, AUDIT_SEARCH_MAX_TEXT) : '';
  if (text === '') return undefined;
  const actorUserIds = strings(sent.actorUserIds);
  const workspaceIds = strings(sent.workspaceIds);
  const capabilities = strings(sent.capabilities);
  const acts = strings(sent.acts);
  const reasons = strings(sent.reasons);
  const allows = outcomes(sent.allows);
  return {
    text,
    ...(actorUserIds ? { actorUserIds } : {}),
    ...(workspaceIds ? { workspaceIds } : {}),
    ...(capabilities ? { capabilities } : {}),
    ...(acts ? { acts } : {}),
    ...(reasons ? { reasons } : {}),
    ...(allows ? { allows } : {}),
  };
}
