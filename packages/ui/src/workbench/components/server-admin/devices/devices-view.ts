/**
 * Which of the ledger's lines a Paired devices page lists, and in what
 * order: the devices and the sign-ins that may still connect newest
 * first, the ended lines the last to end first; narrowed by the search
 * box and to what is connected now. The counts are of a whole list,
 * never of what a search left.
 */

import type { PairedDevicesSection } from '../../../types';
import { type DeviceEntry, isEnded } from './device-entry';

/** The one list a line stands in: a line that ended leaves the one it was in. */
export function listOf(entry: DeviceEntry): PairedDevicesSection {
  if (isEnded(entry)) return 'ended';
  return entry.group === 'session' ? 'sessions' : 'devices';
}

function matches(entry: DeviceEntry, query: string): boolean {
  const sought = query.trim().toLocaleLowerCase();
  if (sought === '') return true;
  const said = `${entry.label ?? ''} ${entry.userName ?? ''} ${entry.client?.deviceName ?? ''}`;
  return said.toLocaleLowerCase().includes(sought);
}

export function listEntries(
  entries: readonly DeviceEntry[],
  list: PairedDevicesSection,
  { query, connectedOnly }: { query: string; connectedOnly: boolean },
): DeviceEntry[] {
  return entries
    .filter((entry) => listOf(entry) === list)
    .filter((entry) => (!connectedOnly || entry.state === 'connected') && matches(entry, query))
    .sort(list === 'ended' ? compareEnded : (a, b) => b.createdAt - a.createdAt);
}

export function countEntries(entries: readonly DeviceEntry[]): Record<PairedDevicesSection, number> {
  const counts: Record<PairedDevicesSection, number> = { devices: 0, sessions: 0, ended: 0 };
  for (const entry of entries) counts[listOf(entry)] += 1;
  return counts;
}

/** How many lines of a list have their peer connected now. */
export function countConnected(entries: readonly DeviceEntry[], list: PairedDevicesSection): number {
  return entries.filter((entry) => entry.state === 'connected' && listOf(entry) === list).length;
}

/** When a line ended: the moment it was revoked, else the one it expired. */
function endedAt(entry: DeviceEntry): number {
  return entry.revokedAt ?? entry.expiresAt ?? 0;
}

/** The ended lines, the last to end first: what was just revoked heads its list. */
function compareEnded(a: DeviceEntry, b: DeviceEntry): number {
  return endedAt(b) - endedAt(a);
}

/** Never used first, then the stalest: a review of what to revoke is a glance. */
export function compareLastUsed(a: DeviceEntry, b: DeviceEntry): number {
  const usedA = a.lastUsedAt ?? Number.NEGATIVE_INFINITY;
  const usedB = b.lastUsedAt ?? Number.NEGATIVE_INFINITY;
  if (usedA === usedB) return 0;
  return usedA < usedB ? -1 : 1;
}
