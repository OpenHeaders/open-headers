/**
 * What this worker's sends honour of an execution place — declared once,
 * by the runtime that honours it. The worker sends an HTTP or a
 * GraphQL-query request by the browser's fetch, and its executor hands
 * the round-trip to a named backend while the request resolves here. It
 * opens no session and no gRPC call: those are a page's.
 *
 * A run this worker starts reads these as they stand; a page registers
 * the same fact from here, so a page and a run read one place by one rule.
 */

import type { ExecutionPlaceMarkers } from '@openheaders/core/execution-place';

export const WORKER_PLACE_MARKERS: ExecutionPlaceMarkers = {
  requestRuntime: 'browser',
  remoteRequestDispatch: null,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: false,
  delegatedGrpcDispatch: false,
};
