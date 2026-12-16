/**
 * Which of the ledger's lines the page lists, and in what order: newest
 * first, narrowed by the search box and by the count the reader pressed;
 * the ended lines, which list apart, the last to end first.
 * The counts are of the whole ledger, never of what a search left.
 */

import { type DeviceEntry, isEnded } from './device-entry';

/** What a pressed count narrows the lists to. */
export type DevicesCount = 'connected' | 'devices' | 'sessions' | 'ended';

export type DevicesShown = 'everything' | DevicesCount;

export const DEVICES_COUNTS: readonly DevicesCount[] = ['connected', 'devices', 'sessions', 'ended'];

function isCounted(entry: DeviceEntry, count: DevicesCount): boolean {
  if (count === 'connected') return entry.state === 'connected';
  if (count === 'ended') return isEnded(entry);
  return entry.group === (count === 'devices' ? 'device' : 'session') && !isEnded(entry);
}

function matches(entry: DeviceEntry, query: string): boolean {
  const sought = query.trim().toLocaleLowerCase();
  if (sought === '') return true;
  const said = `${entry.label ?? ''} ${entry.userName ?? ''} ${entry.client?.deviceName ?? ''}`;
  return said.toLocaleLowerCase().includes(sought);
}

export function listEntries(entries: readonly DeviceEntry[], query: string, shown: DevicesShown): DeviceEntry[] {
  return entries
    .filter((entry) => (shown === 'everything' || isCounted(entry, shown)) && matches(entry, query))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function countEntries(entries: readonly DeviceEntry[]): Record<DevicesCount, number> {
  const counts: Record<DevicesCount, number> = { connected: 0, devices: 0, sessions: 0, ended: 0 };
  for (const entry of entries) {
    for (const count of DEVICES_COUNTS) {
      if (isCounted(entry, count)) counts[count] += 1;
    }
  }
  return counts;
}

/** When a line ended: the moment it was revoked, else the one it expired. */
function endedAt(entry: DeviceEntry): number {
  return entry.revokedAt ?? entry.expiresAt ?? 0;
}

/** The ended lines, the last to end first: what was just revoked heads its list. */
export function compareEnded(a: DeviceEntry, b: DeviceEntry): number {
  return endedAt(b) - endedAt(a);
}

/** Never used first, then the stalest: a review of what to revoke is a glance. */
export function compareLastUsed(a: DeviceEntry, b: DeviceEntry): number {
  const usedA = a.lastUsedAt ?? Number.NEGATIVE_INFINITY;
  const usedB = b.lastUsedAt ?? Number.NEGATIVE_INFINITY;
  if (usedA === usedB) return 0;
  return usedA < usedB ? -1 : 1;
}
