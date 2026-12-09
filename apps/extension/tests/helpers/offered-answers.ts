/**
 * Test fixture — an offers table read as the list of answers that are
 * yes, each named by its place in the table (`rules.folder.rename`), so a
 * suite can say which controls a person has and which one act takes away.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { aPersonWhoHolds } from './held-acts';

/** The places of every `true` in a table of answers, sorted. */
export function offered(table: object, prefix = ''): string[] {
  const places: string[] = [];
  for (const [name, answer] of Object.entries(table)) {
    const place = prefix === '' ? name : `${prefix}.${name}`;
    if (answer === true) places.push(place);
    else if (typeof answer === 'object' && answer !== null) places.push(...offered(answer, place));
  }
  return places.sort();
}

/** Every place of a table, whatever its answer, sorted. */
export function everyPlace(table: object, prefix = ''): string[] {
  const places: string[] = [];
  for (const [name, answer] of Object.entries(table)) {
    const place = prefix === '' ? name : `${prefix}.${name}`;
    if (typeof answer === 'boolean') places.push(place);
    else if (typeof answer === 'object' && answer !== null) places.push(...everyPlace(answer, place));
  }
  return places.sort();
}

/** What a person who holds every act but `act` is not offered, of a table built by `tableOf`. */
export function lostWithout(act: WorkspaceAct, tableOf: (held: HeldActs) => object): string[] {
  const kept = new Set(offered(tableOf(aPersonWhoHolds(WORKSPACE_ACTS.filter((held) => held !== act)))));
  return offered(tableOf(aPersonWhoHolds(WORKSPACE_ACTS))).filter((place) => !kept.has(place));
}
