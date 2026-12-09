/**
 * The node host's live-workflow doors (the workflow runs plan, Decisions
 * log, S5) — a person's press through the manual-refresh rule over the
 * real chain runner and the real Node transport against a loopback
 * server: the answer, the run's facts on the host's sink, each step's
 * product asked for by run and step, the cache read, and the circuit.
 */

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { LiveWorkflowRunEventWire } from '@openheaders/core/bridge';
import { setHostLogger } from '@openheaders/core/logger';
import { LiveWorkflowSchema } from '@openheaders/core/schemas';
import { setHostStorage } from '@openheaders/core/storage';
import { buildAddLiveWorkflowBatch } from '@openheaders/core/sync-builders/mutations/live-workflow-mutations';
import type { LiveWorkflow, WorkflowRunCache } from '@openheaders/core/types';
import { logger as consoleLogger } from '@openheaders/core/utils';
import { onLiveCacheStoreChange } from '@openheaders/oracle/live/live-cache-store';
import {
  __configureRateLimiterForTests,
  __resetRateLimiterForTests,
} from '@openheaders/oracle/live/request-exec/rate-limiter';
import { __resetWorkflowRunFeedForTests, setWorkflowRunEventSink } from '@openheaders/oracle/live/workflow-run-feed';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import * as v from 'valibot';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runRegisteredWorkflowRefresh, runWorkflowRefresh } from '../../src/daemon/live/chain-runner';
import { handleLiveWorkflowRpc, isLiveWorkflowRpc } from '../../src/daemon/live-workflow-rpc';
import type { McpToolDefinition } from '../../src/mcp/registry';
import { applyMcpMutation, mintMcpContext } from '../../src/mcp/tools/common';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createHostStorageFake } from './_host-storage-fake';
import { type AgentsToken, anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-press';
const WORKFLOW_UID = 'wfpress1';
let CTX: AgentsToken;

// ── Loopback server ─────────────────────────────────────────────────

let server: Server;
let port = 0;
let refusedPort = 0;
/** What `/hang` saw: an exchange that arrived and is never answered, and one cut before any answer. */
let hang = { arrived: 0, cut: 0 };

beforeAll(async () => {
  server = createServer((req, res) => {
    if (req.url === '/hang') {
      hang.arrived += 1;
      res.on('close', () => {
        hang.cut += 1;
      });
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(req.url === '/token' ? '{"access_token":"tok-abc","expires_in":3600}' : '{"name":"John Doe"}');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;

  const closed = createServer();
  await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve));
  refusedPort = (closed.address() as AddressInfo).port;
  await new Promise<void>((resolve) => closed.close(() => resolve()));
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

// ── Harness ─────────────────────────────────────────────────────────

const tools = new Map<string, McpToolDefinition>(createWriteToolDefinitions().map((t) => [t.name, t]));

async function saveRequest(request: Record<string, unknown>): Promise<string> {
  const tool = tools.get('requests_save');
  if (!tool) throw new Error('missing tool requests_save');
  const result = (await tool.handler({ workspaceId: wsId, request }, CTX)) as { request: { uid: string } };
  return result.request.uid;
}

/** The token chain: a login whose token the profile call carries. A later step arrives as a peer's does. */
async function seedWorkflow(
  profilePort: number,
  laterSteps: unknown[] = [],
  profilePath = '/profile',
): Promise<LiveWorkflow> {
  const login = await saveRequest({ name: 'Token', method: 'POST', url: `http://127.0.0.1:${port}/token` });
  const profile = await saveRequest({
    name: 'Profile',
    url: `http://127.0.0.1:${profilePort}${profilePath}`,
    headers: [{ key: 'Authorization', value: 'Bearer {{step.login.token}}' }],
  });
  const workflow: LiveWorkflow = v.parse(LiveWorkflowSchema, {
    schemaVersion: 5,
    uid: WORKFLOW_UID,
    path: `live-workflows/token-chain-${WORKFLOW_UID}`,
    name: 'Token chain',
    steps: [
      {
        uid: 'stplogin',
        id: 'login',
        requestUid: login,
        captures: [{ uid: 'captoken', name: 'token', extractor: { kind: 'json-path', path: '$.access_token' } }],
      },
      {
        uid: 'stpprofl',
        id: 'profile',
        requestUid: profile,
        captures: [{ uid: 'capname0', name: 'name', extractor: { kind: 'json-path', path: '$.name' } }],
      },
      ...laterSteps,
    ],
    refresh: { kind: 'manual' },
    enabled: true,
    published: true,
  });
  await applyMcpMutation(buildAddLiveWorkflowBatch(workflow, mintMcpContext(wsId, CTX)), CTX);
  return workflow;
}

let frames: LiveWorkflowRunEventWire[] = [];

function press(runId?: string): Promise<unknown> {
  return handleLiveWorkflowRpc('refreshLiveWorkflowNow', {
    workflowUid: WORKFLOW_UID,
    environmentId: null,
    workspaceId: wsId,
    ...(runId !== undefined ? { runId } : {}),
  });
}

async function readRow(): Promise<WorkflowRunCache | undefined> {
  const answer = (await handleLiveWorkflowRpc('getLiveCacheForWorkflow', {
    workflowUid: WORKFLOW_UID,
    workspaceId: wsId,
  })) as { runs: WorkflowRunCache[] };
  return answer.runs.find((run) => run.environmentId === null);
}

function productOf(runId: string, stepId: string): Promise<unknown> {
  return handleLiveWorkflowRpc('getLiveWorkflowRunProduct', { runId, stepId });
}

function stopRun(runId: string): Promise<unknown> {
  return handleLiveWorkflowRpc('stopLiveWorkflowRun', { runId });
}

/** Wait for what another party does — the loopback server, a run in flight. */
async function until(reached: () => boolean): Promise<void> {
  const deadline = Date.now() + 5_000;
  while (!reached()) {
    if (Date.now() > deadline) throw new Error('not reached within 5 s');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

/** Each frame as its type and, for a settle, the step and how it ended. */
function outline(): string[] {
  return frames.map(({ fact }) =>
    fact.type === 'step-settle'
      ? `settle ${fact.stepId} ${fact.settlement.state}${fact.hasProduct ? ' +product' : ''}`
      : fact.type === 'step-start'
        ? `start ${fact.stepId}`
        : fact.type,
  );
}

beforeEach(async () => {
  setHostLogger(consoleLogger);
  setHostStorage(createHostStorageFake());
  CTX = await anAgentOfTheOperator();
  __initSyncServiceForTests(wsId);
  __resetRateLimiterForTests();
  __configureRateLimiterForTests({ maxConcurrent: 8, maxPerMinute: 1_000 });
  frames = [];
  hang = { arrived: 0, cut: 0 };
  setWorkflowRunEventSink((frame) => frames.push(frame));
});

afterEach(() => {
  __resetWorkflowRunFeedForTests();
  __resetRateLimiterForTests();
  disposeSyncService();
});

// ── The doors ───────────────────────────────────────────────────────

describe('the node host’s live-workflow doors', () => {
  it('owns the five calls and no other', () => {
    expect(isLiveWorkflowRpc('refreshLiveWorkflowNow')).toBe(true);
    expect(isLiveWorkflowRpc('stopLiveWorkflowRun')).toBe(true);
    expect(isLiveWorkflowRpc('getLiveCacheForWorkflow')).toBe(true);
    expect(isLiveWorkflowRpc('resetLiveWorkflowCircuit')).toBe(true);
    expect(isLiveWorkflowRpc('getLiveWorkflowRunProduct')).toBe(true);
    expect(isLiveWorkflowRpc('listLiveWorkflows')).toBe(false);
  });

  it('a passing press answers the row it wrote and feeds the run under the caller’s id', async () => {
    await seedWorkflow(port);
    const changed: Array<string | null> = [];
    const stop = onLiveCacheStoreChange((_workspaceId, workflowUid) => changed.push(workflowUid));

    const answer = await press('run-pass');
    stop();

    expect(answer).toMatchObject({
      success: true,
      run: { workflowUid: WORKFLOW_UID, stepCaptures: { login: { token: 'tok-abc' }, profile: { name: 'John Doe' } } },
    });
    expect(outline()).toEqual([
      'begin',
      'start login',
      'settle login passed +product',
      'start profile',
      'settle profile passed +product',
      'end',
    ]);
    expect(frames[0].fact).toMatchObject({ type: 'begin', trigger: 'manual' });
    expect(frames.map((frame) => frame.seq)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(new Set(frames.map((frame) => `${frame.workspaceId} ${frame.workflowUid} ${frame.runId}`))).toEqual(
      new Set([`${wsId} ${WORKFLOW_UID} run-pass`]),
    );
    expect(changed).toContain(WORKFLOW_UID);
  });

  it('a press failing at a fetch answers the step’s sentence, and each step’s exchange is there to ask for', async () => {
    await seedWorkflow(refusedPort);

    const answer = await press('run-fail');

    expect(answer).toEqual({ success: false, error: 'Connection refused by 127.0.0.1.' });
    expect(outline()).toEqual([
      'begin',
      'start login',
      'settle login passed +product',
      'start profile',
      'settle profile failed +product',
      'end',
    ]);
    const failed = frames.find((frame) => frame.fact.type === 'step-settle' && frame.fact.stepId === 'profile');
    expect(failed?.fact).toMatchObject({
      settlement: { state: 'failed', phase: 'fetch', reason: 'Connection refused by 127.0.0.1.' },
    });
    const passed = frames.find((frame) => frame.fact.type === 'step-settle' && frame.fact.stepId === 'login');
    expect(passed?.fact).toMatchObject({
      settlement: { state: 'passed', status: 200, durationMs: expect.any(Number), captureNames: ['token'] },
    });

    expect(await productOf('run-fail', 'login')).toMatchObject({
      product: { kind: 'response', snapshot: { status: 200, error: null } },
    });
    expect(await productOf('run-fail', 'profile')).toMatchObject({
      product: { kind: 'response', snapshot: { error: 'Connection refused by 127.0.0.1.' } },
    });
    expect(await productOf('run-other', 'profile')).toEqual({ product: null });

    expect(await readRow()).toMatchObject({
      lastErrorMessage: 'Connection refused by 127.0.0.1.',
      lastErrorStepId: 'profile',
      consecutiveFailures: 1,
    });
  });

  it('a press on an open circuit runs anyway and leaves the circuit where it was; a reset closes it', async () => {
    const workflow = await seedWorkflow(refusedPort);
    for (let i = 0; i < 3; i++) await runWorkflowRefresh({ workspaceId: wsId, workflow, environmentId: null });
    const before = await readRow();
    expect(before?.circuit).toMatchObject({ state: 'open', consecutiveOpenings: 1 });
    frames = [];

    const answer = await press();

    expect(answer).toEqual({ success: false, error: 'Connection refused by 127.0.0.1.' });
    expect(outline()).toContain('settle profile failed +product');
    const after = await readRow();
    expect(after?.circuit).toEqual(before?.circuit);
    expect(after?.consecutiveFailures).toBe(before?.consecutiveFailures);

    expect(
      await handleLiveWorkflowRpc('resetLiveWorkflowCircuit', {
        workflowUid: WORKFLOW_UID,
        environmentId: null,
        workspaceId: wsId,
      }),
    ).toEqual({ success: true });
    const reset = await readRow();
    expect(reset?.circuit).toMatchObject({ state: 'closed', consecutiveFailures: 0, consecutiveOpenings: 0 });
    expect(reset?.lastErrorMessage).toBeUndefined();
  });

  it('a stop cuts the call on the wire: the press answers stopped, nothing is written, and the door knows the run only while it goes', async () => {
    await seedWorkflow(port, [], '/hang');

    const pressed = press('run-stop');
    await until(() => hang.arrived === 1);

    expect(await stopRun('run-other')).toEqual({ success: false });
    expect(await stopRun('run-stop')).toEqual({ success: true });
    expect(await pressed).toEqual({ success: false, stopped: true });

    expect(outline()).toEqual([
      'begin',
      'start login',
      'settle login passed +product',
      'start profile',
      'settle profile stopped',
      'end',
    ]);
    expect(frames.at(-1)?.fact).toMatchObject({ type: 'end', ok: false, stopped: true });
    // No capture of the step that passed, no error of the one that was cut.
    expect(await readRow()).toBeUndefined();
    await until(() => hang.cut === 1);
    expect(await stopRun('run-stop')).toEqual({ success: false });
  });

  it('a press that names no run is stopped by the id its facts carry', async () => {
    await seedWorkflow(port, [], '/hang');

    const pressed = press();
    await until(() => hang.arrived === 1);

    expect(await stopRun(frames[0].runId)).toEqual({ success: true });
    expect(await pressed).toEqual({ success: false, stopped: true });
  });

  it('a run nobody pressed for is stopped by the id its facts carry: it answers the step, and nothing is written', async () => {
    const workflow = await seedWorkflow(port, [], '/hang');

    const fired = runRegisteredWorkflowRefresh({
      workspaceId: wsId,
      workflow,
      environmentId: null,
      trigger: 'schedule',
    });
    await until(() => hang.arrived === 1);

    expect(frames[0].fact).toMatchObject({ type: 'begin', trigger: 'schedule' });
    expect(await stopRun(frames[0].runId)).toEqual({ success: true });
    expect(await fired).toEqual({ ok: false, stopped: true, stoppedStepId: 'profile' });

    expect(frames.at(-1)?.fact).toMatchObject({ type: 'end', ok: false, stopped: true });
    // No capture, no error, no failure counted: the schedule finds the row as it was.
    expect(await readRow()).toBeUndefined();
    await until(() => hang.cut === 1);
    expect(await stopRun(frames[0].runId)).toEqual({ success: false });
  });

  it('an agent’s run whose caller goes away is stopped as a person stops one: the call on the wire is cut, nothing is written', async () => {
    const workflow = await seedWorkflow(port, [], '/hang');
    const caller = new AbortController();

    const called = runRegisteredWorkflowRefresh({
      workspaceId: wsId,
      workflow,
      environmentId: null,
      trigger: 'agent',
      cancel: caller.signal,
    });
    await until(() => hang.arrived === 1);
    caller.abort();

    expect(await called).toEqual({ ok: false, stopped: true, stoppedStepId: 'profile' });
    expect(frames[0].fact).toMatchObject({ type: 'begin', trigger: 'agent' });
    expect(frames.at(-1)?.fact).toMatchObject({ type: 'end', ok: false, stopped: true });
    expect(await readRow()).toBeUndefined();
    await until(() => hang.cut === 1);
    expect(await stopRun(frames[0].runId)).toEqual({ success: false });
  });

  it('a caller gone before the run’s first step starts none', async () => {
    const workflow = await seedWorkflow(port, [], '/hang');
    const caller = new AbortController();
    caller.abort();

    const called = await runRegisteredWorkflowRefresh({
      workspaceId: wsId,
      workflow,
      environmentId: null,
      trigger: 'agent',
      cancel: caller.signal,
    });

    expect(called).toEqual({ ok: false, stopped: true, stoppedStepId: null });
    expect(outline()).not.toContain('start login');
    expect(hang.arrived).toBe(0);
    expect(await readRow()).toBeUndefined();
  });

  it('a workflow with a step this build does not know is refused: no step starts, its rows say which cannot run', async () => {
    const listen = { uid: 'stplistn', id: 'listen', action: 'watch', session: 'reqmqtt01', captures: [] };
    await seedWorkflow(port, [listen]);

    const answer = (await press('run-refused')) as { success: boolean; error: string };

    expect(answer.success).toBe(false);
    expect(answer.error).toContain('listen');
    expect(outline()).toEqual([
      'begin',
      'settle login not-run',
      'settle profile not-run',
      'settle listen cannot-run',
      'end',
    ]);
  });

  it('a press on a workflow the workspace does not hold answers which and where', async () => {
    expect(await press()).toEqual({
      success: false,
      error: `Workflow ${WORKFLOW_UID} not found in workspace ${wsId}`,
    });
    expect(frames).toEqual([]);
  });
});
