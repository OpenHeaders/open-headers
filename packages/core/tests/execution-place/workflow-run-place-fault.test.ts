/**
 * What a run is told when its workflow's place is not ready: one
 * sentence that names the place asked for, and nothing where the place
 * is ready.
 */

import { describe, expect, it } from 'vitest';
import {
  type ExecutionPlaceMarkers,
  type ExecutionPlacePreference,
  type RunPlaceFacts,
  resolveWorkflowRunPlaceFromFacts,
  type WorkflowStepNeed,
  workflowRunPlaceFault,
} from '../../src/execution-place';

const DESKTOP: ExecutionPlaceMarkers = {
  requestRuntime: 'node',
  remoteRequestDispatch: null,
  wsPageSession: false,
  mqttPageSession: false,
  delegatedRequestDispatch: true,
  delegatedSessionDispatch: true,
  delegatedGrpcDispatch: true,
};
/** The extension's worker: it sends HTTP alone, and its send honours a place. */
const WORKER: ExecutionPlaceMarkers = {
  ...DESKTOP,
  requestRuntime: 'browser',
  delegatedSessionDispatch: false,
  delegatedGrpcDispatch: false,
};

const CALLS: readonly WorkflowStepNeed[] = [{ kind: 'http' }, { kind: 'http' }];
const SERVER = { backendId: 'backend-server', name: 'Acme', connected: true };

function device(overrides: Partial<RunPlaceFacts> = {}): RunPlaceFacts {
  return {
    markers: DESKTOP,
    desktopApp: 'unknown',
    desktopAppBackendId: null,
    server: SERVER,
    serverAllowed: true,
    serverSendOffered: true,
    ...overrides,
  };
}

function fault(
  facts: RunPlaceFacts,
  preference: ExecutionPlacePreference,
  needs: readonly WorkflowStepNeed[] = CALLS,
): string | null {
  return workflowRunPlaceFault(resolveWorkflowRunPlaceFromFacts(facts, { needs, preference }));
}

describe('a place that is ready', () => {
  it('has no fault here', () => {
    expect(fault(device(), 'auto')).toBeNull();
    expect(fault(device(), 'here')).toBeNull();
  });

  it("has no fault on the workspace's server while its wire is up", () => {
    expect(fault(device(), 'workspace-server')).toBeNull();
  });
});

describe('a place that is not ready', () => {
  it("names the workspace's server when its wire is down", () => {
    expect(fault(device({ server: { ...SERVER, connected: false } }), 'workspace-server')).toBe(
      "This workflow is set to run on the workspace's server, and none is connected.",
    );
  });

  it('says the same where the workspace has no server', () => {
    expect(fault(device({ server: null }), 'workspace-server')).toBe(
      "This workflow is set to run on the workspace's server, and none is connected.",
    );
  });

  it("names this device's switch where it keeps requests off a server", () => {
    expect(fault(device({ serverAllowed: false }), 'workspace-server')).toBe(
      "This workflow is set to run on the workspace's server, which this device's settings keep requests off.",
    );
  });

  it('names the desktop app when it is not connected', () => {
    expect(fault(device({ markers: WORKER, desktopApp: 'not-connected' }), 'desktop-app')).toBe(
      'This workflow is set to run on the desktop app, and it is not connected.',
    );
  });

  it('says no place runs a step that nothing connected to this device opens', () => {
    const listen: readonly WorkflowStepNeed[] = [{ kind: 'http' }, { kind: 'mqtt', mqttTransport: 'tcp' }];

    expect(fault(device({ markers: WORKER, server: null }), 'auto', listen)).toBe(
      'This workflow holds a step that no place connected to this device can run.',
    );
  });
});
