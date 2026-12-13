/**
 * What this browser has already said of the "Not accepted" records: one
 * mark a refusal of an item. An item refused again carries a later time,
 * so that refusal is said too. Every page of the browser reads the same
 * marks, so a refusal one page said is not said by the next.
 */

import { type NotAcceptedEntry, notAcceptedEntryKey } from '@openheaders/core/sync';

const TOLD_STORAGE_KEY = 'oh.notAcceptedTold';
const TOLD_CAP = 500;

export function notAcceptedToldMark(workspaceId: string, entry: NotAcceptedEntry): string {
  return `${workspaceId}|${notAcceptedEntryKey(entry)}|${entry.refusedAt}`;
}

export function readNotAcceptedTold(): ReadonlySet<string> {
  try {
    const raw = window.localStorage.getItem(TOLD_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((mark): mark is string => typeof mark === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markNotAcceptedTold(marks: readonly string[]): void {
  try {
    const merged = new Set(readNotAcceptedTold());
    for (const mark of marks) merged.add(mark);
    window.localStorage.setItem(TOLD_STORAGE_KEY, JSON.stringify(Array.from(merged).slice(-TOLD_CAP)));
  } catch {
    // Storage unavailable — the refusal is simply said again next session.
  }
}
