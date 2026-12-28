/**
 * What a place tells the peers that hand it mocks (the mocks plan — who
 * is told), as a host that hands one hears it: two frames down the wire
 * to the place — what runs there changed, carrying nothing, and a mock
 * took calls, by its latest number. A host claims both off its wire and
 * passes them to its surfaces on the names they already listen to for
 * an engine that runs mocks itself, so a surface reads the list or the
 * calls again from the place it started the mock on.
 */

import type { MockCallsChangedWire } from '@openheaders/core/bridge';
import {
  DELEGATED_MOCK_CALLS_CHANGED_FRAME,
  DELEGATED_MOCKS_CHANGED_FRAME,
  parseDelegatedMockCallsChanged,
} from '@openheaders/core/protocol';

/** Where a host passes the place's two frames on. */
export interface MockPlaceFrameSink {
  /** What runs at the place changed. */
  changed(): void;
  /** A mock took calls. */
  calls(tick: MockCallsChangedWire): void;
}

/**
 * Claim one inbound frame when it is one of the place's two. A
 * malformed calls frame is claimed and dropped; every other frame is
 * left for whoever else listens.
 */
export function claimMockPlaceFrame(frame: unknown, sink: MockPlaceFrameSink): boolean {
  if (!frame || typeof frame !== 'object') return false;
  const { type, payload } = frame as { type?: unknown; payload?: unknown };
  if (type === DELEGATED_MOCKS_CHANGED_FRAME) {
    sink.changed();
    return true;
  }
  if (type !== DELEGATED_MOCK_CALLS_CHANGED_FRAME) return false;
  const tick = parseDelegatedMockCallsChanged(payload);
  if (tick !== null) sink.calls(tick);
  return true;
}
