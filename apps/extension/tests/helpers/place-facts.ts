/**
 * The device's place facts of a surface no mock starts from — for a
 * suite that stands in for the place hook and mounts an editor that asks
 * where mocks run: it asks no place, and its request lands on no mock.
 */

import type { ExecutionPlaceFacts } from '@openheaders/core/execution-place';

export const NO_MOCK_PLACE_FACTS: ExecutionPlaceFacts = {
  markers: {
    requestRuntime: 'browser',
    remoteRequestDispatch: null,
    wsPageSession: true,
    mqttPageSession: true,
    delegatedRequestDispatch: true,
    delegatedSessionDispatch: true,
    delegatedGrpcDispatch: true,
  },
  desktopApp: 'not-installed',
  desktopAppLaunchable: false,
  desktopAppBackendId: null,
  server: null,
  serverAllowed: true,
  serverSendOffered: true,
};
