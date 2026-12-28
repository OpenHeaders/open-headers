/**
 * What this app's sends honour of an execution place — declared once, by
 * the process that honours it. The main process runs every request kind
 * over Node, and through its backend client plane
 * (`install-backend-client.ts`) it opens a send's, a session's or an
 * invoke's connection on a named server while the executor stays here.
 *
 * A run this process starts reads these as they stand
 * (`install-rpc-host.ts`); the renderer registers the same facts from the
 * startup data, so a page and a run read one place by one rule.
 */

import type { ExecutionPlaceMarkers } from '@openheaders/core/execution-place';

export const DESKTOP_PLACE_MARKERS: ExecutionPlaceMarkers = {
  requestRuntime: 'node',
  remoteRequestDispatch: null,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
  delegatedGrpcDispatch: true,
  // A mock runs behind this process's own door, and a Start that names
  // the workspace's server hands it there over the same plane.
  mockRunner: true,
  delegatedMockDispatch: true,
};
