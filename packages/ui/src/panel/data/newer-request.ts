/**
 * A later request to read in place of the one shown: the latest one made
 * after it to the same address that has what this one lacks.
 *
 *   - Content: a request whose content nothing kept is read in a later
 *     copy made while something was keeping content. A page that repeats a
 *     request — on a reload, or on its own — lists it again.
 *   - A rule's effect: a request a response rule would meet next time is
 *     read in the later copy the rule did fire on.
 *   - A sent body: a request whose body nothing kept is read in a later
 *     copy to the same address whose body is shown.
 *
 * One with the same method and address is the same request made again.
 * Where there is none, one to the same path is offered as such: its query
 * differs, which the notice says, since a query can be the whole identity
 * of what was asked.
 */

import { type RequestLifecycle, sentBodyStanding } from '@openheaders/core/request-lifecycle';
import { currentHarEntry, type InspectorRowWithFires } from './inspector-row-projection';
import { classifyBodyState, isUnkeptBody } from './response-body-state';
import { readSentBodyWay } from './sent-body';
import type { TabDebugStanding } from './tab-debug-standing';

export interface NewerRequest {
  row: InspectorRowWithFires;
  /** Its address is the request's own; `false` where only the path is, and the query differs. */
  sameAddress: boolean;
}

/** An address without its query and fragment; the address itself where it does not parse. */
function pathOf(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.origin + parsed.pathname;
  } catch {
    return url;
  }
}

function latestNewer(
  rows: readonly InspectorRowWithFires[],
  lifecycle: RequestLifecycle,
  admits: (row: InspectorRowWithFires) => boolean,
): NewerRequest | null {
  const path = pathOf(lifecycle.url);
  let sameAddress: InspectorRowWithFires | null = null;
  let samePath: InspectorRowWithFires | null = null;
  for (const row of rows) {
    const other = row.lifecycle;
    if (other.requestId === lifecycle.requestId || other.startedAtMs <= lifecycle.startedAtMs) continue;
    if (other.method !== lifecycle.method) continue;
    const exact = other.url === lifecycle.url;
    if (!exact && pathOf(other.url) !== path) continue;
    const best = exact ? sameAddress : samePath;
    if (best !== null && other.startedAtMs <= best.lifecycle.startedAtMs) continue;
    if (!admits(row)) continue;
    if (exact) sameAddress = row;
    else samePath = row;
  }
  if (sameAddress !== null) return { row: sameAddress, sameAddress: true };
  return samePath !== null ? { row: samePath, sameAddress: false } : null;
}

export function newerRequestWithContent(
  rows: readonly InspectorRowWithFires[],
  lifecycle: RequestLifecycle,
  bodyOnDemand: boolean,
): NewerRequest | null {
  return latestNewer(rows, lifecycle, (row) => {
    const state = classifyBodyState(row.lifecycle, bodyOnDemand);
    return !(state.kind === 'no-response' || (state.kind === 'unavailable' && isUnkeptBody(state.reason)));
  });
}

/**
 * The later copy whose sent body is shown: its record holds it, or the
 * debugger on the tab now does. Only one to the same address: with another
 * query it is another request's body.
 */
export function newerRequestWithSentBody(
  rows: readonly InspectorRowWithFires[],
  lifecycle: RequestLifecycle,
  standing: TabDebugStanding,
): NewerRequest | null {
  const newer = latestNewer(rows, lifecycle, (row) => {
    const entry = currentHarEntry(row.lifecycle);
    return sentBodyStanding(entry) === 'recorded' || readSentBodyWay(row.lifecycle, entry, standing) === 'ask';
  });
  return newer?.sameAddress ? newer : null;
}

export function newerRequestFiredBy(
  rows: readonly InspectorRowWithFires[],
  lifecycle: RequestLifecycle,
  ruleUid: string,
): NewerRequest | null {
  return latestNewer(rows, lifecycle, (row) => row.fires.some((fire) => fire.ruleUid === ruleUid));
}
