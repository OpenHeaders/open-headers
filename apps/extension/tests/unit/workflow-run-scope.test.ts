/**
 * The page's scopes for a workflow run that lives in the page (the
 * workflow runs plan, Laws — "The run lives with its session"): a run
 * resolves under ITS environment, not the page's active one, and reads
 * its captures by reference. On a workspace the device holds back (trust
 * at arrival) its templates read nothing the device keeps secret.
 */

import type { ExecutionPlaceFacts } from '@openheaders/core/execution-place';
import type { Environment, LiveWorkflow, MqttRequest, WorkflowStep } from '@openheaders/core/types';
import type { ResolutionError } from '@openheaders/core/variables';
import type { RendererResolverInputs } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import {
  getWorkflowRunScope,
  makeWorkflowRunScope,
  publishWorkflowRunScope,
  type WorkflowRunScopeInputs,
} from '@openheaders/ui/workbench/components/live/workflow-run-scope';
import { describe, expect, it } from 'vitest';

function environment(uid: string, device: string): Environment {
  return {
    schemaVersion: 5,
    uid,
    name: uid,
    variables: [{ uid: `var${uid}`, name: 'DEVICE', value: device, type: 'default' }],
  };
}

const resolver: RendererResolverInputs = {
  vault: { schemaVersion: 5, secrets: [] },
  environments: [environment('envprod1', 'dev-9'), environment('envstage', 'dev-1')],
  activeEnvironmentId: 'envprod1',
  defaultEnvironmentId: null,
  workspaceVariables: { schemaVersion: 5, variables: [] },
  collections: { ruleCollections: [], requestCollections: [], templateCollections: [] },
  files: [],
  liveRegistry: new Map(),
  liveNamesWithoutValue: new Set(),
};

const probe: MqttRequest = {
  schemaVersion: 5,
  uid: 'mqttprob',
  path: 'requests/devices-coldevc1/probe-mqtt-mqttprob',
  name: 'Probe MQTT',
  url: 'ws://127.0.0.1:3000/net/mqtt',
  topic: '',
  payload: '',
  topics: [],
  savedMessages: [],
  userProperties: [],
};

/** A workbench page of the extension with nothing beside it: no desktop app, no server. */
const alone: ExecutionPlaceFacts = {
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

const withServer: ExecutionPlaceFacts = {
  ...alone,
  server: { backendId: 'backend-team', name: 'Team server', connected: true },
};

const tcp: MqttRequest = { ...probe, uid: 'mqtttcp1', url: 'mqtt://broker.openheaders.io:1883' };

function makeScope(places: Partial<WorkflowRunScopeInputs['places']> = {}, over: Partial<RendererResolverInputs> = {}) {
  return makeWorkflowRunScope({
    workspaceId: 'ws-devices',
    resolver: { ...resolver, ...over },
    ancestry: { collectionTrees: [], collections: [], folders: [] },
    workflows: [],
    mqttRequests: [probe, tcp],
    packages: [],
    places: { facts: alone, placeOf: () => undefined, global: 'auto', ...places },
  });
}

const rebootStep: WorkflowStep = { uid: 'stpreboo', id: 'reboot', requestUid: 'reqreboo', captures: [] };

/** A call and a listen on `request`: a workflow that opens an HTTP send and one MQTT session. */
function workflowOn(request: MqttRequest, uid = 'wfdevice'): Pick<LiveWorkflow, 'uid' | 'steps'> {
  return {
    uid,
    steps: [
      rebootStep,
      {
        uid: 'stplistn',
        id: 'probe',
        action: 'listen',
        sessionRequestUid: request.uid,
        timeoutMs: 10_000,
        captures: [],
      },
    ],
  };
}

describe('a run’s scopes in the page', () => {
  it('resolves a template outside a request under the run’s environment, with a capture made later', () => {
    const stepCaptures = new Map<string, Map<string, string>>();
    const resolve = makeScope().templates({ environmentId: 'envstage', stepCaptures }, false);
    stepCaptures.set('reboot', new Map([['commandId', 'cmd-7']]));

    expect(resolve('devices/{{env.DEVICE}}/status/{{step.reboot.commandId}}')).toEqual({
      result: 'devices/dev-1/status/cmd-7',
      errors: [],
      heldBack: 0,
      sensitive: true,
    });
  });

  it('says whether a value the scopes mark sensitive went into the result', () => {
    const stepCaptures = new Map([['reboot', new Map([['commandId', 'cmd-7']])]]);
    const resolve = makeScope(
      {},
      {
        vault: {
          schemaVersion: 5,
          secrets: [{ uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' }],
        },
        workspaceVariables: {
          schemaVersion: 5,
          variables: [{ uid: 'var00009', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' }],
        },
        liveRegistry: new Map([
          ['session', { value: 'live-john-doe', workflowUid: 'wfdevice' }],
          ['region', { value: 'eu-west', workflowUid: 'wfdevice', isSensitive: false }],
        ]),
      },
    ).templates({ environmentId: 'envstage', stepCaptures }, false);

    expect(resolve('{{vault.api_key}}').sensitive).toBe(true);
    expect(resolve('{{API_TOKEN}}').sensitive).toBe(true);
    expect(resolve('{{live.session}}').sensitive).toBe(true);
    expect(resolve('{{step.reboot.commandId}}').sensitive).toBe(true);
    expect(resolve('{{env.DEVICE}}:{{vault.api_key}}').sensitive).toBe(true);
    expect(resolve('devices/{{env.DEVICE}}/status in {{live.region}}')).toEqual({
      result: 'devices/dev-1/status in eu-west',
      errors: [],
      heldBack: 0,
      sensitive: false,
    });
  });

  it('says so for a variable of the run’s environment marked secret', () => {
    const staged: Environment = {
      ...environment('envstage', 'dev-1'),
      variables: [{ uid: 'var00010', name: 'DEVICE_KEY', value: 'env-john-doe', type: 'secret' }],
    };
    const resolve = makeScope({}, { environments: [staged] }).templates(
      { environmentId: 'envstage', stepCaptures: new Map() },
      false,
    );

    expect(resolve('{{env.DEVICE_KEY}}')).toEqual({
      result: 'env-john-doe',
      errors: [],
      heldBack: 0,
      sensitive: true,
    });
  });

  it('names a reference nothing answers', () => {
    const resolve = makeScope().templates({ environmentId: null, stepCaptures: new Map() }, false);

    const resolved = resolve('{{env.DEVICE}}');

    expect(resolved.errors.map((error) => error.reference)).toEqual(['env.DEVICE']);
    expect(resolved.heldBack).toBe(0);
  });

  describe('on a workspace this device holds back', () => {
    const secrets: Partial<RendererResolverInputs> = {
      vault: { schemaVersion: 5, secrets: [{ uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' }] },
      workspaceVariables: {
        schemaVersion: 5,
        variables: [{ uid: 'var00009', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' }],
      },
    };
    const run = { environmentId: 'envstage', stepCaptures: new Map([['reboot', new Map([['commandId', 'cmd-7']])]]) };

    it('reads nothing the device keeps secret, and counts each reference it held back', () => {
      const resolve = makeScope({}, secrets).templates(run, true);

      expect(resolve('{{vault.api_key}} {{API_TOKEN}}')).toMatchObject({
        result: '{{vault.api_key}} {{API_TOKEN}}',
        heldBack: 2,
      });
      expect(resolve('{{step.reboot.commandId}}').heldBack).toBe(1);
    });

    it('still resolves what is not secret, and a reference nothing answers is a plain miss', () => {
      const resolve = makeScope({}, secrets).templates(run, true);

      expect(resolve('devices/{{env.DEVICE}}/status')).toEqual({
        result: 'devices/dev-1/status',
        errors: [],
        heldBack: 0,
        sensitive: false,
      });
      const missed = resolve('{{env.MISSING}}');
      expect(missed.errors.map((error) => error.reference)).toEqual(['env.MISSING']);
      expect(missed.heldBack).toBe(0);
    });

    it('reads the same secrets where the workspace is trusted', () => {
      const resolve = makeScope({}, secrets).templates(run, false);

      expect(resolve('{{vault.api_key}} {{API_TOKEN}} {{step.reboot.commandId}}')).toEqual({
        result: 'k-john-doe ws-john-doe cmd-7',
        errors: [],
        heldBack: 0,
        sensitive: true,
      });
    });
  });

  it('gives a session the run opens the same environment and captures', async () => {
    const stepCaptures = new Map<string, Map<string, string>>();
    const session = await makeScope().mqttSession(probe, async () => false, {
      environmentId: 'envstage',
      stepCaptures,
    });
    stepCaptures.set('reboot', new Map([['commandId', 'cmd-7']]));
    const unresolved = new Map<string, ResolutionError>();

    expect(session.resolve('devices/{{env.DEVICE}}/name/{{step.reboot.commandId}}', unresolved)).toBe(
      'devices/dev-1/name/cmd-7',
    );
    expect(unresolved.size).toBe(0);
  });

  it('is read from the one slot the shell publishes to, and gone with it', () => {
    const scope = makeScope();
    publishWorkflowRunScope(scope);
    expect(getWorkflowRunScope()).toBe(scope);
    publishWorkflowRunScope(null);
    expect(getWorkflowRunScope()).toBeNull();
  });
});

describe('where a run opens its connections', () => {
  it('is here for a workflow on a WebSocket broker, and nowhere for one on a raw TCP broker with no place connected', () => {
    const scope = makeScope();

    expect(scope.workflowPlace(workflowOn(probe))).toMatchObject({ place: 'here', state: 'ready', target: null });
    expect(scope.workflowPlace(workflowOn(tcp))).toMatchObject({
      place: 'desktop-app',
      state: 'needs-companion',
      reason: { kind: 'tcp-scheme' },
      target: null,
    });
  });

  it('is the workspace’s connected server for a workflow on a raw TCP broker — one place, named by its backend', () => {
    expect(makeScope({ facts: withServer }).workflowPlace(workflowOn(tcp))).toMatchObject({
      place: 'workspace-server',
      state: 'ready',
      reason: { kind: 'delegated', role: 'workspace-server' },
      target: { backendId: 'backend-team' },
    });
  });

  it('stays here with a server connected while every step can run here', () => {
    expect(makeScope({ facts: withServer }).workflowPlace(workflowOn(probe))).toMatchObject({
      place: 'here',
      state: 'ready',
      target: null,
    });
  });

  it('follows the workflow’s own saved place over the global row', () => {
    const scope = makeScope({
      facts: withServer,
      placeOf: (uid) => (uid === 'wfdevice' ? 'workspace-server' : undefined),
      global: 'desktop-app',
    });

    expect(scope.workflowPlace(workflowOn(probe))).toMatchObject({
      place: 'workspace-server',
      target: { backendId: 'backend-team' },
    });
    // No saved place of its own: the global row asks for a desktop app that is not there.
    expect(scope.workflowPlace(workflowOn(probe, 'wfelse01'))).toMatchObject({
      state: 'unsupported',
      reason: { kind: 'preference-unavailable', preferred: 'desktop-app' },
      target: null,
    });
  });

  it('never reads the place saved for a step’s request', () => {
    const scope = makeScope({
      facts: withServer,
      placeOf: (uid) => (uid === 'mqttprob' ? 'workspace-server' : undefined),
    });

    expect(scope.workflowPlace(workflowOn(probe))).toMatchObject({ place: 'here', state: 'ready', target: null });
  });
});
