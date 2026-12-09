/**
 * The request to read in place of one whose content nothing kept: the
 * latest one made after it whose content is not lost too. A page that
 * repeats a request — on a reload, or on its own — lists it again; the
 * copy made while something was keeping content is the one that can be
 * shown.
 *
 * One with the same method and address is the same request made again.
 * Where there is none, one to the same path is offered as such: its query
 * differs, which the notice says, since a query can be the whole identity
 * of what was asked.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { InspectorRowWithFires } from './inspector-row-projection';
import { classifyBodyState, isUnkeptBody } from './response-body-state';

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

export function newerRequestWithContent(
  rows: readonly InspectorRowWithFires[],
  lifecycle: RequestLifecycle,
  bodyOnDemand: boolean,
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
    const state = classifyBodyState(other, bodyOnDemand);
    if (state.kind === 'no-response' || (state.kind === 'unavailable' && isUnkeptBody(state.reason))) continue;
    if (exact) sameAddress = row;
    else samePath = row;
  }
  if (sameAddress !== null) return { row: sameAddress, sameAddress: true };
  return samePath !== null ? { row: samePath, sameAddress: false } : null;
}
