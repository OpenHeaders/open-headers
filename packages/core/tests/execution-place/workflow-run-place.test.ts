/**
 * A workflow's place as a run reads it: the page's own answer cut to
 * where, ready or not, why and the target — and never moved by the
 * ladder's facts (whether the desktop app is installed, or could be
 * opened), which only a page asks.
 */

import { describe, expect, it } from 'vitest';
import {
  type DesktopCompanionState,
  type ExecutionPlaceMarkers,
  type ExecutionPlacePreference,
  type RunPlaceFacts,
  resolveWorkflowPlaceFromFacts,
  resolveWorkflowRunPlaceFromFacts,
  type WorkflowStepNeed,
} from '../../src/execution-place';

const EXTENSION: ExecutionPlaceMarkers = {
  requestRuntime: 'browser',
  remoteRequestDispatch: null,
  delegatedGrpcDispatch: true,
  wsPageSession: true,
  mqttPageSession: true,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
};
const DESKTOP: ExecutionPlaceMarkers = {
  ...EXTENSION,
  requestRuntime: 'node',
  wsPageSession: false,
  mqttPageSession: false,
};

const APPS: readonly DesktopCompanionState[] = [
  'connected',
  'connecting',
  'not-connected',
  'off',
  'installed-not-connected',
  'not-installed',
  'unknown',
];
/** The states a registry with no desktop app record can read as — told apart by the probe alone. */
const NO_RECORD: readonly DesktopCompanionState[] = ['installed-not-connected', 'not-installed', 'unknown'];
const SERVERS = [null, { backendId: 'backend-server', name: 'Acme', connected: true }] as const;
const PICKS: readonly ExecutionPlacePreference[] = ['auto', 'here', 'desktop-app', 'workspace-server'];
const WORKFLOWS: readonly (readonly WorkflowStepNeed[])[] = [
  [{ kind: 'http' }],
  [{ kind: 'http' }, { kind: 'mqtt', mqttTransport: 'tcp' }],
  [{ kind: 'mqtt', mqttTransport: 'websocket' }],
];

function facts(
  markers: ExecutionPlaceMarkers,
  desktopApp: DesktopCompanionState,
  server: RunPlaceFacts['server'],
  serverSendOffered = true,
): RunPlaceFacts {
  return {
    markers,
    desktopApp,
    desktopAppBackendId: NO_RECORD.includes(desktopApp) ? null : 'backend-app',
    server,
    serverAllowed: true,
    serverSendOffered,
  };
}

function everyDevice(
  visit: (device: RunPlaceFacts, needs: readonly WorkflowStepNeed[], pick: ExecutionPlacePreference) => void,
) {
  for (const markers of [EXTENSION, DESKTOP]) {
    for (const desktopApp of APPS) {
      for (const server of SERVERS) {
        for (const offered of [true, false]) {
          for (const needs of WORKFLOWS) {
            for (const pick of PICKS) visit(facts(markers, desktopApp, server, offered), needs, pick);
          }
        }
      }
    }
  }
}

describe("a run's place", () => {
  it("is the page's answer cut to where, ready or not, why and the target — whether the app could be opened or not", () => {
    everyDevice((device, needs, preference) => {
      const run = resolveWorkflowRunPlaceFromFacts(device, { needs, preference });
      for (const desktopAppLaunchable of [true, false]) {
        const page = resolveWorkflowPlaceFromFacts({ ...device, desktopAppLaunchable }, { needs, preference });
        expect(run).toEqual({
          place: page.place,
          placeName: page.placeName,
          state: page.state,
          reason: page.reason,
          target: page.target,
        });
      }
    });
  });

  it('does not move with what only the presence probe tells apart', () => {
    everyDevice((device, needs, preference) => {
      if (device.desktopAppBackendId !== null) return;
      const [first, ...others] = NO_RECORD.map((desktopApp) =>
        resolveWorkflowRunPlaceFromFacts({ ...device, desktopApp }, { needs, preference }),
      );
      for (const other of others) expect(other).toEqual(first);
    });
  });

  it('carries no rung and no row', () => {
    const run = resolveWorkflowRunPlaceFromFacts(facts(EXTENSION, 'not-connected', null), {
      needs: [{ kind: 'http' }],
      preference: 'desktop-app',
    });

    expect(run).toEqual({
      place: 'desktop-app',
      placeName: null,
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'desktop-app' },
      target: null,
    });
  });
});
