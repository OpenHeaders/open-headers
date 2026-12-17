/**
 * Which of the ledger's lines a Paired devices page lists, and in what
 * order: the devices and the sign-ins that may still connect newest
 * first, the ended lines the last to end first; narrowed by the search
 * box, and by the columns' filters after it (`device-filters`). The
 * counts are of a whole list, never of what a search left. Each column
 * orders the lines its own way too.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { PairedDevicesSection } from '../../../types';
import { compareNames } from '../compare-names';
import { type DeviceEntry, type DeviceState, isEnded } from './device-entry';
import { deviceLine } from './device-line';

/** The one list a line stands in: a line that ended leaves the one it was in. */
export function listOf(entry: DeviceEntry): PairedDevicesSection {
  if (isEnded(entry)) return 'ended';
  return entry.group === 'session' ? 'sessions' : 'devices';
}

export function listEntries(entries: readonly DeviceEntry[], list: PairedDevicesSection): DeviceEntry[] {
  return entries
    .filter((entry) => listOf(entry) === list)
    .sort(list === 'ended' ? compareEnded : (a, b) => b.createdAt - a.createdAt);
}

/** The lines a search finds, by label, user or machine name, whatever the case and the spaces around. */
export function searchEntries(entries: readonly DeviceEntry[], query: string): readonly DeviceEntry[] {
  const sought = query.trim().toLocaleLowerCase();
  if (sought === '') return entries;
  return entries.filter((entry) =>
    `${entry.label ?? ''} ${entry.userName ?? ''} ${entry.client?.deviceName ?? ''}`
      .toLocaleLowerCase()
      .includes(sought),
  );
}

export function countEntries(entries: readonly DeviceEntry[]): Record<PairedDevicesSection, number> {
  const counts: Record<PairedDevicesSection, number> = { devices: 0, sessions: 0, ended: 0 };
  for (const entry of entries) counts[listOf(entry)] += 1;
  return counts;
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

/** By the name each line is drawn with; one with none stands last. */
export function compareDevice(a: DeviceEntry, b: DeviceEntry, t: Translate, locale: string): number {
  return compareNames(deviceLine(a, t).name, deviceLine(b, t).name, locale);
}

const STATE_ORDER: Record<DeviceState, number> = { connected: 0, idle: 1, expired: 2, revoked: 3 };

/** Connected first; among the ended, what ran out before what was revoked. */
export function compareState(a: DeviceEntry, b: DeviceEntry): number {
  return STATE_ORDER[a.state] - STATE_ORDER[b.state];
}
