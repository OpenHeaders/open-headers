/**
 * A workflow run that lives in the workbench page (the workflow runs
 * plan, Laws — "The run lives with its session"), against a worker and a
 * session that answer as the real ones do: which press runs here, what
 * crosses to the worker and in what order, what the page's own Run view
 * is fed, and what is refused before the run.
 */

import type {
  BridgeRpcRequest,
  BridgeRpcResponse,
  ExecutionPlaceTarget,
  HostBridge,
  LiveWorkflowRunEventWire,
  LiveWorkflowStepSignalWire,
} from '@openheaders/core/bridge';
import {
  type ExecutionPlaceFacts,
  type ExecutionPlacePreference,
  resolveWorkflowRunPlaceFromFacts,
  workflowStepNeeds,
} from '@openheaders/core/execution-place';
import {
  initialCircuitSnapshot,
  type RunSession,
  type SessionHost,
  type SessionMessage,
  type SessionOpening,
  type StepResponse,
} from '@openheaders/core/live';
import type {
  ExecutedRequestSnapshot,
  LiveWorkflow,
  MqttRequest,
  WorkflowRunCache,
  WorkflowStep,
} from '@openheaders/core/types';
import type { WorkflowRunScope } from '@openheaders/ui/workbench/components/live/workflow-run-scope';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWorkflowRunBridge, type WorkflowPageRunHost } from '@/host/workflow-page-run';

const WS = 'ws-devices';
const REFUSED = 'Connection refused by 127.0.0.1.';
const STATUS_BODY = '{"state":"rebooting","commandId":"cmd-7"}';

const probe: MqttRequest = {
  schemaVersion: 5,
  uid: 'mqttprob',
  path: 'requests/devices-coldevc1/probe-mqtt-mqttprob',
  name: 'Probe MQTT',
  url: 'ws://127.0.0.1:3000/net/mqtt',
  protocolVersion: '3.1.1',
  topic: '',
  payload: '',
  topics: [{ uid: 'rowdevc1', topicFilter: 'devices/dev-1/#' }],
  savedMessages: [],
  userProperties: [],
};

const listenStep: WorkflowStep = {
  uid: 'stplistn',
  id: 'probe',
  action: 'listen',
  sessionRequestUid: 'mqttprob',
  timeoutMs: 10_000,
  captures: [],
};

const rebootStep: WorkflowStep = {
  uid: 'stpreboo',
  id: 'reboot',
  requestUid: 'reqreboo',
  captures: [{ uid: 'capcmdid', name: 'commandId', extractor: { kind: 'json-path', path: '$.commandId' } }],
};

const expectStep: WorkflowStep = {
  uid: 'stpstats',
  id: 'status',
  action: 'expect',
  on: 'probe',
  after: 'reboot',
  address: 'devices/dev-1/status',
  match: [
    {
      kind: 'equals',
      uid: 'critcmd0',
      extractor: { kind: 'json-path', path: '$.commandId' },
      value: '{{step.reboot.commandId}}',
    },
  ],
  timeoutMs: 5_000,
  captures: [{ uid: 'capstate', name: 'state', extractor: { kind: 'json-path', path: '$.state' } }],
};

function makeWorkflow(steps: WorkflowStep[], uid = 'wfdevice'): LiveWorkflow {
  return {
    schemaVersion: 5,
    uid,
    path: `live-workflows/reboot-and-watch-${uid}`,
    name: 'Reboot and watch',
    steps,
    refresh: { kind: 'manual' },
    enabled: true,
    published: true,
  };
}

const scenario = makeWorkflow([listenStep, rebootStep, expectStep]);
const httpOnly = makeWorkflow([rebootStep], 'wfhttp01');

function snapshotOf(body: string, error: string | null = null): ExecutedRequestSnapshot {
  return {
    status: error === null ? 200 : 0,
    statusText: error === null ? 'OK' : '',
    url: 'https://api.openheaders.io/devices/dev-1/reboot',
    headers: [{ key: 'content-type', value: 'application/json' }],
    body,
    bodyTruncated: false,
    bodyBytes: new TextEncoder().encode(body).byteLength,
    durationMs: 12,
    error,
    scripts: null,
  };
}

function responseOf(body: string): StepResponse {
  const snapshot = snapshotOf(body);
  return {
    status: snapshot.status,
    statusText: snapshot.statusText,
    url: snapshot.url,
    headers: snapshot.headers,
    body,
    bodyBytes: snapshot.bodyBytes,
    snapshot,
  };
}

const row: WorkflowRunCache = {
  workflowUid: 'wfdevice',
  environmentId: null,
  stepCaptures: {},
  stepResponseBytes: {},
  extractedAt: 0,
  expiresAt: null,
  consecutiveFailures: 0,
  lastExtractorOk: true,
  circuit: initialCircuitSnapshot(),
};

/** What happened, in order, across the page, the worker and the session. */
let log: string[];

/** A session that answers as the port asks: positions rise, a message lands through the sink handed over at open. */
function fakeSessions() {
  let next = 0;
  let sink: SessionOpening | null = null;
  const session: RunSession = {
    position() {
      log.push('position');
      return next;
    },
    matchesAddress: (address, message) => message.address === address,
    send: async () => ({ ok: false, reason: 'not sent in this suite' }),
    endInput: async () => {},
    end: async () => {
      log.push('session ended');
      return {};
    },
  };
  const host: SessionHost = {
    async open(step, opening) {
      log.push(`open ${step.id}`);
      sink = opening;
      return { ok: true, session };
    },
  };
  const deliver = (address: string, body: string): void => {
    const message: SessionMessage = { position: next, at: Date.now(), address, body, fields: [], stored: false };
    next += 1;
    sink?.onMessage(message);
  };
  return { host, deliver };
}

interface WorkerScript {
  begin?: BridgeRpcResponse<'beginLiveWorkflowRun'>;
  /** The rate limit holds the call before it leaves. */
  held?: boolean;
  /** Runs once the page noted the leave, as the wire would. */
  onSent?: () => void;
  answer?: BridgeRpcResponse<'callLiveWorkflowStep'>;
  /** The call waits here, in flight, until released. */
  holdInFlight?: Promise<void>;
}

/** The worker's bridge as the page sees it: the doors answer as `live-page-run.ts` and the adapter do. */
function fakeWorker(script: WorkerScript = {}) {
  const signalHandlers = new Set<(frame: LiveWorkflowStepSignalWire) => void>();
  const acks = new Map<string, () => void>();
  const calls: BridgeRpcRequest<'callLiveWorkflowStep'>[] = [];
  const commits: BridgeRpcRequest<'commitLiveWorkflowRun'>[] = [];
  const endedCalls: string[] = [];
  const signal = (frame: LiveWorkflowStepSignalWire): void => {
    log.push(`signal ${frame.signal}`);
    for (const handler of signalHandlers) handler(frame);
  };

  const answers = {
    refreshLiveWorkflowNow: async (): Promise<BridgeRpcResponse<'refreshLiveWorkflowNow'>> => {
      log.push('worker ran it');
      return { success: true, run: row };
    },
    beginLiveWorkflowRun: async (): Promise<BridgeRpcResponse<'beginLiveWorkflowRun'>> => {
      log.push('begin');
      return script.begin ?? { success: true, workflow: scenario, bypass: false };
    },
    callLiveWorkflowStep: async (
      payload: BridgeRpcRequest<'callLiveWorkflowStep'>,
    ): Promise<BridgeRpcResponse<'callLiveWorkflowStep'>> => {
      log.push(`call ${payload.step.id}`);
      calls.push(payload);
      if (script.held === true) signal({ callId: payload.callId, signal: 'held' });
      const noted = new Promise<void>((resolve) => acks.set(payload.callId, resolve));
      signal({ callId: payload.callId, signal: 'leaving' });
      await noted;
      script.onSent?.();
      await script.holdInFlight;
      return script.answer ?? { success: true, response: responseOf('{"commandId":"cmd-7"}') };
    },
    ackLiveWorkflowStepLeave: async (
      payload: BridgeRpcRequest<'ackLiveWorkflowStepLeave'>,
    ): Promise<BridgeRpcResponse<'ackLiveWorkflowStepLeave'>> => {
      log.push('ack');
      const noted = acks.get(payload.callId);
      noted?.();
      return { success: noted !== undefined };
    },
    commitLiveWorkflowRun: async (
      payload: BridgeRpcRequest<'commitLiveWorkflowRun'>,
    ): Promise<BridgeRpcResponse<'commitLiveWorkflowRun'>> => {
      log.push(`commit ${payload.outcome.kind}`);
      commits.push(payload);
      if (payload.outcome.kind === 'passed') return { success: true, run: row };
      return {
        success: false,
        error: payload.outcome.kind === 'failed' ? payload.outcome.failedReason : payload.outcome.reason,
      };
    },
    getLiveWorkflowRunProduct: async (): Promise<BridgeRpcResponse<'getLiveWorkflowRunProduct'>> => ({
      product: null,
    }),
    // The worker holds no run of the page's: its own door answers that it stopped nothing.
    stopLiveWorkflowRun: async (): Promise<BridgeRpcResponse<'stopLiveWorkflowRun'>> => {
      log.push('worker asked to stop');
      return { success: false };
    },
    stopLiveWorkflowStep: async (
      payload: BridgeRpcRequest<'stopLiveWorkflowStep'>,
    ): Promise<BridgeRpcResponse<'stopLiveWorkflowStep'>> => {
      log.push('end call');
      endedCalls.push(payload.callId);
      return { success: true };
    },
  };

  const bridge: HostBridge = {
    call: ((type: string, payload: never) => {
      const answer = Object.entries(answers).find(([name]) => name === type)?.[1];
      if (answer === undefined) return Promise.reject(new Error(`no answer scripted for ${type}`));
      return answer(payload);
    }) as HostBridge['call'],
    broadcast: () => {},
    subscribe: ((type: string, handler: (frame: LiveWorkflowStepSignalWire) => void) => {
      if (type !== 'liveWorkflowStepSignal') return () => {};
      signalHandlers.add(handler);
      return () => signalHandlers.delete(handler);
    }) as HostBridge['subscribe'],
    presence: (() => () => {}) as HostBridge['presence'],
  };
  return { bridge, calls, commits, endedCalls };
}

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

/** What a case sets of the device: its facts, and the place the workflow follows there (its pick, or the global row). */
interface DevicePlace {
  facts?: ExecutionPlaceFacts;
  pick?: ExecutionPlacePreference;
}

/** The scope's workflow place by the run reader the real scope uses, over the scope's own MQTT requests. */
function makeScope(over: Partial<WorkflowRunScope> = {}, device: DevicePlace = {}): WorkflowRunScope {
  const mqttRequests = over.mqttRequests ?? [probe];
  return {
    workspaceId: WS,
    workflows: [scenario, httpOnly],
    mqttRequests,
    mqttSession: async () => {
      throw new Error('no session scope is asked of this suite');
    },
    workflowPlace: (workflow) =>
      resolveWorkflowRunPlaceFromFacts(device.facts ?? alone, {
        needs: workflowStepNeeds(workflow, (uid) => mqttRequests.find((request) => request.uid === uid)?.url),
        preference: device.pick ?? 'auto',
      }),
    // Held, the scope reads no capture of the run, as it reads no secret of the device.
    templates: (run, held) => (template) => ({
      result: held
        ? template
        : template.replace('{{step.reboot.commandId}}', run.stepCaptures.get('reboot')?.get('commandId') ?? ''),
      errors: [],
      heldBack: held && template.includes('{{step.reboot.commandId}}') ? 1 : 0,
      sensitive: false,
    }),
    ...over,
  };
}

function pageOver(
  worker: ReturnType<typeof fakeWorker>,
  sessions: SessionHost,
  scope: WorkflowRunScope | null,
  leafHeld: WorkflowPageRunHost['leafHeld'] = async () => false,
) {
  /** The target each run's sessions were asked for, in order. */
  const sessionTargets: Array<ExecutionPlaceTarget | null> = [];
  const { bridge, endOpenSessions } = createWorkflowRunBridge({
    base: worker.bridge,
    getScope: () => scope,
    sessionsFor: (_scope, _environmentId, target) => {
      sessionTargets.push(target);
      return sessions;
    },
    runsScripts: false,
    leafHeld,
  });
  const frames: LiveWorkflowRunEventWire[] = [];
  bridge.subscribe('liveWorkflowRunEvent', (frame) => frames.push(frame));
  const press = (workflowUid: string, workspaceId: string = WS) =>
    bridge.call('refreshLiveWorkflowNow', { workflowUid, environmentId: null, workspaceId, runId: 'run-1' });
  return { bridge, endOpenSessions, frames, press, sessionTargets };
}

beforeEach(() => {
  log = [];
});

describe('which press runs in the page', () => {
  it('leaves a workflow with no session step to the worker, untouched', async () => {
    const page = pageOver(fakeWorker(), fakeSessions().host, makeScope());

    expect(await page.press('wfhttp01')).toEqual({ success: true, run: row });
    expect(log).toEqual(['worker ran it']);
    expect(page.frames).toEqual([]);
  });

  it('leaves a press for another workspace, and a press with no scope published, to the worker', async () => {
    const other = pageOver(fakeWorker(), fakeSessions().host, makeScope());
    await other.press('wfdevice', 'ws-other');
    const unpublished = pageOver(fakeWorker(), fakeSessions().host, null);
    await unpublished.press('wfdevice');

    expect(log).toEqual(['worker ran it', 'worker ran it']);
  });
});

describe('a run that holds a session, in the page', () => {
  it('opens the session here, sends the call through the worker once its leave is noted, and commits once', async () => {
    const sessions = fakeSessions();
    const worker = fakeWorker({ onSent: () => sessions.deliver('devices/dev-1/status', STATUS_BODY) });
    const page = pageOver(worker, sessions.host, makeScope());

    expect(await page.press('wfdevice')).toEqual({ success: true, run: row });

    // The window's position is read between the worker's "leaving" and the page's answer to it.
    const leaving = log.indexOf('signal leaving');
    expect(log.slice(leaving, leaving + 3)).toEqual(['signal leaving', 'position', 'ack']);
    expect(log.filter((entry) => entry !== 'position')).toEqual([
      'begin',
      'open probe',
      'call reboot',
      'signal leaving',
      'ack',
      'session ended',
      'commit passed',
    ]);
    expect(worker.calls[0]).toMatchObject({
      workspaceId: WS,
      workflowUid: 'wfdevice',
      environmentId: null,
      step: rebootStep,
      stepCaptures: { probe: {} },
    });
    expect(worker.commits).toEqual([
      {
        workflowUid: 'wfdevice',
        environmentId: null,
        workspaceId: WS,
        bypass: false,
        outcome: {
          kind: 'passed',
          stepCaptures: { probe: {}, reboot: { commandId: 'cmd-7' }, status: { state: 'rebooting' } },
          stepResponseBytes: { reboot: 21 },
          stepAttempts: { probe: 1, reboot: 1, status: 1 },
          skippedStepIds: [],
          completedAt: expect.any(Number),
        },
      },
    ]);
  });

  it('feeds its own Run view directly, under the caller’s run id, and holds each step’s product', async () => {
    const sessions = fakeSessions();
    const worker = fakeWorker({ onSent: () => sessions.deliver('devices/dev-1/status', STATUS_BODY) });
    const page = pageOver(worker, sessions.host, makeScope());

    await page.press('wfdevice');

    expect(new Set(page.frames.map((frame) => frame.runId))).toEqual(new Set(['run-1']));
    expect(page.frames.map((frame) => frame.fact.type)).toEqual([
      'begin',
      'step-start',
      'step-settle',
      'step-start',
      'step-settle',
      'step-start',
      'step-settle',
      'end',
    ]);
    expect(page.frames.at(-1)).toMatchObject({ workspaceId: WS, workflowUid: 'wfdevice', fact: { ok: true } });
    expect(await page.bridge.call('getLiveWorkflowRunProduct', { runId: 'run-1', stepId: 'reboot' })).toMatchObject({
      product: { kind: 'response', snapshot: { status: 200, durationMs: 12 } },
    });
    expect(await page.bridge.call('getLiveWorkflowRunProduct', { runId: 'run-1', stepId: 'status' })).toMatchObject({
      product: { kind: 'message', message: { address: 'devices/dev-1/status', body: STATUS_BODY } },
    });
    expect(await page.bridge.call('getLiveWorkflowRunProduct', { runId: 'run-else', stepId: 'reboot' })).toEqual({
      product: null,
    });
  });

  it('says a call is held on the rate limit, and that it left', async () => {
    const sessions = fakeSessions();
    const worker = fakeWorker({
      held: true,
      onSent: () => sessions.deliver('devices/dev-1/status', STATUS_BODY),
    });
    const page = pageOver(worker, sessions.host, makeScope());

    await page.press('wfdevice');

    const holds = page.frames.map((frame) => frame.fact).filter((fact) => fact.type === 'step-hold');
    expect(holds).toMatchObject([
      { stepId: 'reboot', held: true },
      { stepId: 'reboot', held: false },
    ]);
  });

  it('fails at a call the worker could not send, keeps the executor’s record, and commits the failure', async () => {
    const worker = fakeWorker({ answer: { success: false, error: REFUSED, snapshot: snapshotOf('', REFUSED) } });
    const page = pageOver(worker, fakeSessions().host, makeScope());

    expect(await page.press('wfdevice')).toEqual({ success: false, error: REFUSED });

    expect(worker.commits[0].outcome).toEqual({
      kind: 'failed',
      failedStepId: 'reboot',
      failedPhase: 'fetch',
      failedReason: REFUSED,
    });
    expect(log.at(-2)).toBe('session ended');
    expect(await page.bridge.call('getLiveWorkflowRunProduct', { runId: 'run-1', stepId: 'reboot' })).toMatchObject({
      product: { kind: 'response', snapshot: { status: 0, error: REFUSED } },
    });
  });

  it('fails a step whose template names what this device holds back by the hold’s line, asked of the workspace once', async () => {
    const sessions = fakeSessions();
    const worker = fakeWorker({ onSent: () => sessions.deliver('devices/dev-1/status', STATUS_BODY) });
    const asked: Array<[string | null, string | undefined]> = [];
    const page = pageOver(worker, sessions.host, makeScope(), async (workspaceId, collectionUid) => {
      asked.push([workspaceId, collectionUid]);
      return true;
    });

    await page.press('wfdevice');

    expect(worker.commits[0].outcome).toEqual({
      kind: 'failed',
      failedStepId: 'status',
      failedPhase: 'held',
      failedReason:
        "This device has not trusted this workspace yet: 1 of this device's secrets not read. Trust it in the app, then run again.",
    });
    // A workflow lives in no collection: the word is its workspace's.
    expect(asked).toEqual([[WS, undefined]]);
    expect(log.at(-2)).toBe('session ended');
  });

  it('says how many references the scope held back in the template', async () => {
    const sessions = fakeSessions();
    const worker = fakeWorker({ onSent: () => sessions.deliver('devices/dev-1/status', STATUS_BODY) });
    const scope = makeScope({
      templates: () => (template) => ({ result: template, errors: [], heldBack: 2, sensitive: false }),
    });
    const page = pageOver(worker, sessions.host, scope, async () => true);

    await page.press('wfdevice');

    expect(worker.commits[0].outcome).toMatchObject({
      kind: 'failed',
      failedPhase: 'held',
      failedReason:
        "This device has not trusted this workspace yet: 2 of this device's secrets not read. Trust it in the app, then run again.",
    });
  });

  it('asks the device’s word once for a run that reads two templates', async () => {
    const twice = makeWorkflow([
      listenStep,
      rebootStep,
      { ...expectStep, match: [...expectStep.match, { ...expectStep.match[0], uid: 'critcmd1' }] },
    ]);
    const sessions = fakeSessions();
    const worker = fakeWorker({
      begin: { success: true, workflow: twice, bypass: false },
      onSent: () => sessions.deliver('devices/dev-1/status', STATUS_BODY),
    });
    const read: string[] = [];
    const scope = makeScope({
      workflows: [twice],
      templates: (run) => (template) => {
        read.push(template);
        return {
          result: template.replace('{{step.reboot.commandId}}', run.stepCaptures.get('reboot')?.get('commandId') ?? ''),
          errors: [],
          heldBack: 0,
          sensitive: false,
        };
      },
    });
    const leafHeld = vi.fn(async () => false);
    const page = pageOver(worker, sessions.host, scope, leafHeld);

    await page.press('wfdevice');

    expect(page.frames.at(-1)).toMatchObject({ fact: { ok: true } });
    expect(read).toEqual(['{{step.reboot.commandId}}', '{{step.reboot.commandId}}']);
    expect(leafHeld).toHaveBeenCalledTimes(1);
  });

  it('fails a criterion on a value the scope marks sensitive by its template as written', async () => {
    const keyed = makeWorkflow([
      listenStep,
      {
        ...rebootStep,
        successCriteria: [
          {
            kind: 'equals',
            uid: 'critkey0',
            extractor: { kind: 'json-path', path: '$.commandId' },
            value: '{{vault.api_key}}',
          },
        ],
      },
    ]);
    const worker = fakeWorker({ begin: { success: true, workflow: keyed, bypass: false } });
    const scope = makeScope({
      workflows: [keyed],
      templates: () => () => ({ result: 'k-john-doe', errors: [], heldBack: 0, sensitive: true }),
    });
    const page = pageOver(worker, fakeSessions().host, scope, async () => false);

    await page.press('wfdevice');

    expect(worker.commits[0].outcome).toEqual({
      kind: 'failed',
      failedStepId: 'reboot',
      failedPhase: 'criteria',
      failedReason: 'Expected $.commandId to equal "{{vault.api_key}}"; got another value.',
    });
  });

  it('says both values where the scope marks nothing in a criterion’s template', async () => {
    const plain = makeWorkflow([
      listenStep,
      {
        ...rebootStep,
        successCriteria: [
          {
            kind: 'equals',
            uid: 'critenv0',
            extractor: { kind: 'json-path', path: '$.commandId' },
            value: '{{env.COMMAND}}',
          },
        ],
      },
    ]);
    const worker = fakeWorker({ begin: { success: true, workflow: plain, bypass: false } });
    const scope = makeScope({
      workflows: [plain],
      templates: () => () => ({ result: 'cmd-1', errors: [], heldBack: 0, sensitive: false }),
    });
    const page = pageOver(worker, fakeSessions().host, scope, async () => false);

    await page.press('wfdevice');

    expect(worker.commits[0].outcome).toEqual({
      kind: 'failed',
      failedStepId: 'reboot',
      failedPhase: 'criteria',
      failedReason: 'Expected $.commandId to equal "cmd-1"; got "cmd-7".',
    });
  });

  it('ends the session it holds open when the page goes', async () => {
    let release: () => void = () => {};
    const worker = fakeWorker({ holdInFlight: new Promise<void>((resolve) => (release = resolve)) });
    const page = pageOver(worker, fakeSessions().host, makeScope());
    const pressing = page.press('wfdevice');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(log).not.toContain('session ended');

    page.endOpenSessions();

    expect(log).toContain('session ended');
    release();
    await pressing;
  });
});

describe('a run the person stops, in the page', () => {
  it('ends the call in flight in the worker by its id, ends the session, answers stopped and commits nothing', async () => {
    let release: () => void = () => {};
    const worker = fakeWorker({ holdInFlight: new Promise<void>((resolve) => (release = resolve)) });
    const page = pageOver(worker, fakeSessions().host, makeScope());
    const pressing = page.press('wfdevice');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(await page.bridge.call('stopLiveWorkflowRun', { runId: 'run-1' })).toEqual({ success: true });

    expect(await pressing).toEqual({ success: false, stopped: true });
    expect(worker.endedCalls).toEqual([worker.calls[0].callId]);
    expect(worker.commits).toEqual([]);
    expect(log).toContain('session ended');
    expect(log).not.toContain('worker asked to stop');
    const facts = page.frames.map((frame) => frame.fact);
    expect(facts.find((fact) => fact.type === 'step-settle' && fact.stepId === 'reboot')).toMatchObject({
      settlement: { state: 'stopped' },
    });
    expect(facts.find((fact) => fact.type === 'step-settle' && fact.stepId === 'status')).toMatchObject({
      settlement: { state: 'not-run' },
    });
    expect(facts.at(-1)).toMatchObject({ type: 'end', ok: false, stopped: true });

    // The run ended: its id stops nothing here any more, so the worker is asked.
    expect(await page.bridge.call('stopLiveWorkflowRun', { runId: 'run-1' })).toEqual({ success: false });
    expect(log.at(-1)).toBe('worker asked to stop');
    release();
  });

  it('leaves the stop of a run it does not hold to the worker', async () => {
    const page = pageOver(fakeWorker(), fakeSessions().host, makeScope());

    expect(await page.bridge.call('stopLiveWorkflowRun', { runId: 'run-of-the-worker' })).toEqual({ success: false });
    expect(log).toEqual(['worker asked to stop']);
  });

  it('a press that names no run is stopped by the id its first fact carries', async () => {
    let release: () => void = () => {};
    const worker = fakeWorker({ holdInFlight: new Promise<void>((resolve) => (release = resolve)) });
    const page = pageOver(worker, fakeSessions().host, makeScope());
    const pressing = page.bridge.call('refreshLiveWorkflowNow', {
      workflowUid: 'wfdevice',
      environmentId: null,
      workspaceId: WS,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(await page.bridge.call('stopLiveWorkflowRun', { runId: page.frames[0].runId })).toEqual({ success: true });

    expect(await pressing).toEqual({ success: false, stopped: true });
    release();
  });
});

describe('what the page refuses before a run', () => {
  it('runs none of it when the press rule refuses the press', async () => {
    const worker = fakeWorker({ begin: { success: false, error: "You're offline." } });
    const page = pageOver(worker, fakeSessions().host, makeScope());

    expect(await page.press('wfdevice')).toEqual({ success: false, error: "You're offline." });
    expect(log).toEqual(['begin']);
    expect(page.frames).toEqual([]);
  });

  it('refuses a listen on a request the workspace does not hold, by the check’s sentence, and commits the refusal', async () => {
    const worker = fakeWorker();
    const page = pageOver(worker, fakeSessions().host, makeScope({ mqttRequests: [] }));
    const reason = 'Step "probe" names a session request that is not an MQTT request in this workspace.';

    expect(await page.press('wfdevice')).toEqual({ success: false, error: reason });

    expect(log).toEqual(['begin', 'commit refused']);
    expect(worker.commits[0].outcome).toEqual({ kind: 'refused', stepId: 'probe', reason });
    expect(page.frames.map((frame) => frame.fact)).toMatchObject([
      { type: 'begin', trigger: 'manual' },
      { type: 'step-settle', stepId: 'probe', settlement: { state: 'cannot-run', reason } },
      { type: 'step-settle', stepId: 'reboot', settlement: { state: 'not-run' } },
      { type: 'step-settle', stepId: 'status', settlement: { state: 'not-run' } },
      { type: 'end', ok: false },
    ]);
  });

  it('refuses a listen on a raw TCP broker, naming where it runs', async () => {
    const worker = fakeWorker();
    const tcp: MqttRequest = { ...probe, url: 'mqtt://broker.openheaders.io:1883' };
    const page = pageOver(worker, fakeSessions().host, makeScope({ mqttRequests: [tcp] }));

    await page.press('wfdevice');

    expect(worker.commits[0].outcome).toEqual({
      kind: 'refused',
      stepId: 'probe',
      reason:
        'Step "probe" cannot run here: "Probe MQTT" opens a raw TCP socket (mqtt:// or mqtts://), which a browser page cannot; the desktop app can run it.',
    });
    expect(log).toEqual(['begin', 'commit refused']);
  });

  it('refuses a listen that runs its request’s scripts, until the page has a runtime for them', async () => {
    const scripted = makeWorkflow([{ ...listenStep, runScripts: true }, rebootStep, expectStep]);
    const worker = fakeWorker({ begin: { success: true, workflow: scripted, bypass: false } });
    const page = pageOver(worker, fakeSessions().host, makeScope({ workflows: [scripted] }));

    await page.press('wfdevice');

    expect(worker.commits[0].outcome).toEqual({
      kind: 'refused',
      stepId: 'probe',
      reason: 'Step "probe" cannot run here: this host runs no script on a run\'s session.',
    });
  });
});

describe('a run and its one place', () => {
  const tcp: MqttRequest = { ...probe, url: 'mqtt://broker.openheaders.io:1883' };
  const withServer: ExecutionPlaceFacts = {
    ...alone,
    server: { backendId: 'backend-team', name: 'Team server', connected: true },
  };
  /** The desktop app connected on this device beside the workspace's server. */
  const withBoth: ExecutionPlaceFacts = { ...withServer, desktopApp: 'connected', desktopAppBackendId: 'backend-app' };
  const AT_APP: ExecutionPlaceTarget = { backendId: 'backend-app' };
  const AT_SERVER: ExecutionPlaceTarget = { backendId: 'backend-team' };

  /** A press run to its end: the device answers the reboot on its status topic. */
  async function runOver(scope: WorkflowRunScope) {
    const sessions = fakeSessions();
    const worker = fakeWorker({ onSent: () => sessions.deliver('devices/dev-1/status', STATUS_BODY) });
    const page = pageOver(worker, sessions.host, scope);
    const answer = await page.press('wfdevice');
    return { worker, page, answer };
  }

  it('with nothing picked opens the session on this page and names no place on a call, whatever is connected', async () => {
    const { worker, page, answer } = await runOver(makeScope({}, { facts: withBoth }));

    expect(answer).toEqual({ success: true, run: row });
    expect(page.sessionTargets).toEqual([null]);
    expect(worker.calls).toHaveLength(1);
    expect(worker.calls[0]).not.toHaveProperty('executionPlace');
  });

  it('opens the session and sends every call at the server picked for the workflow', async () => {
    const { worker, page, answer } = await runOver(makeScope({}, { facts: withBoth, pick: 'workspace-server' }));

    expect(answer).toEqual({ success: true, run: row });
    expect(page.sessionTargets).toEqual([AT_SERVER]);
    expect(worker.calls.map((call) => call.executionPlace)).toEqual([AT_SERVER]);
    expect(log.at(-1)).toBe('commit passed');
  });

  it('opens the session and sends every call at the desktop app picked for the workflow', async () => {
    const { worker, page } = await runOver(makeScope({}, { facts: withBoth, pick: 'desktop-app' }));

    expect(page.sessionTargets).toEqual([AT_APP]);
    expect(worker.calls.map((call) => call.executionPlace)).toEqual([AT_APP]);
  });

  it('stays here when here is picked, with every place connected', async () => {
    const { worker, page } = await runOver(makeScope({}, { facts: withBoth, pick: 'here' }));

    expect(page.sessionTargets).toEqual([null]);
    expect(worker.calls[0]).not.toHaveProperty('executionPlace');
  });

  it('runs a listen on a raw TCP broker once a connected place can dial it', async () => {
    const sessions = fakeSessions();
    const worker = fakeWorker({ onSent: () => sessions.deliver('devices/dev-1/status', STATUS_BODY) });
    const page = pageOver(worker, sessions.host, makeScope({ mqttRequests: [tcp] }, { facts: withServer }));

    expect(await page.press('wfdevice')).toEqual({ success: true, run: row });
    expect(log).toContain('open probe');
    expect(log.at(-1)).toBe('commit passed');
  });

  it('takes the whole run of a listen on a raw TCP broker to the first connected place, its calls with it', async () => {
    const both = await runOver(makeScope({ mqttRequests: [tcp] }, { facts: withBoth }));
    const serverAlone = await runOver(makeScope({ mqttRequests: [tcp] }, { facts: withServer }));

    expect(both.page.sessionTargets).toEqual([AT_APP]);
    expect(both.worker.calls.map((call) => call.executionPlace)).toEqual([AT_APP]);
    expect(serverAlone.page.sessionTargets).toEqual([AT_SERVER]);
    expect(serverAlone.worker.calls.map((call) => call.executionPlace)).toEqual([AT_SERVER]);
  });

  it('asks its place once, after the check, and keeps it to its end', async () => {
    const scope = makeScope({}, { facts: withBoth, pick: 'workspace-server' });
    const workflowPlace = vi.fn(scope.workflowPlace);

    await runOver({ ...scope, workflowPlace });
    const unchecked = fakeWorker();
    await pageOver(unchecked, fakeSessions().host, { ...scope, mqttRequests: [], workflowPlace }).press('wfdevice');

    expect(workflowPlace).toHaveBeenCalledExactlyOnceWith(scenario);
    expect(unchecked.commits[0].outcome).toMatchObject({ kind: 'refused', stepId: 'probe' });
  });

  it('refuses a workflow set to a place that is not connected before its first step, and opens nothing from here', async () => {
    const worker = fakeWorker();
    const page = pageOver(worker, fakeSessions().host, makeScope({}, { pick: 'desktop-app' }));
    const reason = 'This workflow is set to run on the desktop app, and it is not connected.';

    expect(await page.press('wfdevice')).toEqual({ success: false, error: reason });

    expect(worker.commits[0].outcome).toEqual({ kind: 'refused', stepId: 'probe', reason });
    expect(log).toEqual(['begin', 'commit refused']);
    expect(page.sessionTargets).toEqual([]);
    expect(worker.calls).toEqual([]);
    expect(page.frames.map((frame) => frame.fact)).toMatchObject([
      { type: 'begin', trigger: 'manual' },
      { type: 'step-settle', stepId: 'probe', settlement: { state: 'cannot-run', reason } },
      { type: 'step-settle', stepId: 'reboot', settlement: { state: 'not-run' } },
      { type: 'step-settle', stepId: 'status', settlement: { state: 'not-run' } },
      { type: 'end', ok: false },
    ]);
  });

  it('refuses a workflow set to the workspace’s server, by the server or by this device’s own switch', async () => {
    const noServer = fakeWorker();
    await pageOver(noServer, fakeSessions().host, makeScope({}, { pick: 'workspace-server' })).press('wfdevice');
    const switchedOff = fakeWorker();
    await pageOver(
      switchedOff,
      fakeSessions().host,
      makeScope({}, { facts: { ...withServer, serverAllowed: false }, pick: 'workspace-server' }),
    ).press('wfdevice');

    expect(noServer.commits[0].outcome).toMatchObject({
      stepId: 'probe',
      reason: "This workflow is set to run on the workspace's server, and none is connected.",
    });
    expect(switchedOff.commits[0].outcome).toMatchObject({
      stepId: 'probe',
      reason: "This workflow is set to run on the workspace's server, which this device's settings keep requests off.",
    });
  });

  it('refuses a workflow on a raw TCP broker set to run here by the socket a page cannot open', async () => {
    const worker = fakeWorker();
    const page = pageOver(
      worker,
      fakeSessions().host,
      makeScope({ mqttRequests: [tcp] }, { facts: withServer, pick: 'here' }),
    );

    await page.press('wfdevice');

    expect(worker.commits[0].outcome).toMatchObject({
      reason:
        'Step "probe" cannot run here: "Probe MQTT" opens a raw TCP socket (mqtt:// or mqtts://), which a browser page cannot; the desktop app can run it.',
    });
  });
});
