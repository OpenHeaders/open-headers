/**
 * The request to read in place of one whose content nothing kept: the
 * latest one made after it, with its method and address, whose content is
 * not lost too. A page that repeats a request — on a reload, or on its own
 * — lists it again; the copy made while something was keeping content is
 * the one that can be shown.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { InspectorRowWithFires } from './inspector-row-projection';
import { classifyBodyState, isUnkeptBody } from './response-body-state';

export function newerRequestWithContent(
  rows: readonly InspectorRowWithFires[],
  lifecycle: RequestLifecycle,
  bodyOnDemand: boolean,
): InspectorRowWithFires | null {
  let found: InspectorRowWithFires | null = null;
  for (const row of rows) {
    const other = row.lifecycle;
    if (other.requestId === lifecycle.requestId || other.startedAtMs <= lifecycle.startedAtMs) continue;
    if (other.method !== lifecycle.method || other.url !== lifecycle.url) continue;
    if (found !== null && other.startedAtMs <= found.lifecycle.startedAtMs) continue;
    const state = classifyBodyState(other, bodyOnDemand);
    if (state.kind === 'no-response' || (state.kind === 'unavailable' && isUnkeptBody(state.reason))) continue;
    found = row;
  }
  return found;
}
