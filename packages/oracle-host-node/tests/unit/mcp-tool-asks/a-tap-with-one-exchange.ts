/**
 * Test fixture — the traffic's tap with one armed source that holds one
 * exchange, for the one tool that writes from what was observed.
 */

import type { TrafficRecordProjection } from '@openheaders/core/traffic';
import type { TrafficSourceStatus, TrafficTap } from '../../../src/traffic';

export const SOURCE_UID = 'src-openheaders-io';
export const EXCHANGE_ID = 'req-1';

const EXCHANGE: TrafficRecordProjection = {
  tabId: 7,
  requestId: EXCHANGE_ID,
  url: 'https://api.openheaders.io/users',
  method: 'GET',
  resourceType: 'fetch',
  phase: 'completed',
  statusCode: 200,
  startedAtMs: 1_000,
  completedAtMs: 1_050,
  redirectHopCount: 0,
  provenance: 'cdp',
};

const SOURCE: TrafficSourceStatus = {
  uid: SOURCE_UID,
  kind: 'browser-tab',
  label: 'a tab on api.openheaders.io',
  nodeId: 'ext-node-1',
  tabId: 7,
  state: 'streaming',
  armedAtMs: 500,
  expiresAtMs: 999_999,
  pendingWaits: 0,
  stats: {
    recordCount: 1,
    byteSize: 4_096,
    maxRecords: 2_000,
    maxBytes: 8_388_608,
    evictedCount: 0,
    droppedPreArm: 0,
    droppedEvictedReplay: 0,
    readyEpochs: 1,
  },
};

const held = (uid: string, requestId: string): boolean => uid === SOURCE_UID && requestId === EXCHANGE_ID;

export function aTapWithOneExchange(): TrafficTap {
  return {
    armBrowserTab: () => SOURCE_UID,
    armProxy: () => SOURCE_UID,
    disarm: () => true,
    captureStart: () => ({ ok: false, reason: 'capture-unavailable' }),
    captureStop: () => null,
    captureSessions: () => [],
    onStatusChanged: () => () => undefined,
    status: () => [SOURCE],
    records: (uid) => (uid === SOURCE_UID ? [EXCHANGE] : null),
    getRecord: (uid, requestId) => (held(uid, requestId) ? EXCHANGE : null),
    pullBody: async (uid, requestId) =>
      held(uid, requestId) ? { ok: true, body: { content: '{"users":[]}', encoding: 'text', truncated: false } } : null,
    waitForRecord: async () => null,
    escalate: () => false,
    dispose: () => {},
  };
}
