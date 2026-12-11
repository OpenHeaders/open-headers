/**
 * A workflow's call on a request this device holds back (trust at
 * arrival), on a node host.
 *
 * The real chain runner over the real Node transport against a loopback
 * server, the real record of what is held, and the two tools an agent
 * runs a workflow by: where the held send went without a script or a
 * secret the step fails by what it went without, is sent once, and no
 * capture is written; once the request is trusted the same run passes.
 * A workflow of a held workspace whose own criterion names one of the
 * device's secrets fails the same way before its call is sent.
 */

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { buildAddLiveWorkflowBatch } from '@openheaders/core/sync-builders/mutations/live-workflow-mutations';
import type { CallWorkflowStep, LiveWorkflow } from '@openheaders/core/types';
import { logger as consoleLogger } from '@openheaders/core/utils';
import {
  holdCollections,
  holdWorkspace,
  trustCollection,
  trustWorkspace,
} from '@openheaders/oracle/entity/arrival-trust-store';
import { getWorkflowRunCache } from '@openheaders/oracle/live/live-cache-store';
import {
  __configureRateLimiterForTests,
  __resetRateLimiterForTests,
} from '@openheaders/oracle/live/request-exec/rate-limiter';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  snapshotRequestCollectionPostStates,
} from '@openheaders/oracle/sync/service';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runRegisteredWorkflowRefresh } from '../../src/daemon/live/chain-runner';
import { runRequestSuite } from '../../src/daemon/live/suite-runner';
import { setHostScriptCapabilities } from '../../src/daemon/script-capability';
import { createNodeRequestTransport } from '../../src/live/node-request-transport';
import type { McpToolDefinition } from '../../src/mcp/registry';
import { applyMcpMutation, mintMcpContext } from '../../src/mcp/tools/common';
import { createExecuteToolDefinitions } from '../../src/mcp/tools/execute-tools';
import { createRunToolDefinitions } from '../../src/mcp/tools/run-tools';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createHostStorageFake } from './_host-storage-fake';
import { type AgentsToken, anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-held-run';
const WORKFLOW_UID = 'wfsignin';
let CTX: AgentsToken;

let server: Server;
let port = 0;
let hits: string[] = [];

beforeAll(async () => {
  server = createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(req.url === '/login' ? '{"token":"tk-42"}' : '{"name":"John Doe"}');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

// The tools as the host installs them: the real suite loop and the real chain runner.
const tools = new Map<string, McpToolDefinition>(
  [
    ...createWriteToolDefinitions(),
    ...createExecuteToolDefinitions({
      transport: createNodeRequestTransport(),
      runWorkflow: runRegisteredWorkflowRefresh,
    }),
    ...createRunToolDefinitions({ runSuite: runRequestSuite, runWorkflow: runRegisteredWorkflowRefresh }),
  ].map((tool) => [tool.name, tool]),
);

function call(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const tool = tools.get(name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool.handler({ workspaceId: wsId, ...args }, CTX) as Promise<Record<string, unknown>>;
}

async function saveRequest(request: Record<string, unknown>): Promise<string> {
  const result = (await call('requests_save', { request })) as { request: { uid: string } };
  return result.request.uid;
}

/** A sign-in call that captures the token, then a profile call. `login` is the sign-in step's own part. */
async function seedWorkflow(
  loginRequest: Record<string, unknown>,
  login: Partial<CallWorkflowStep> = {},
): Promise<LiveWorkflow> {
  const steps: CallWorkflowStep[] = [
    {
      uid: 'stplogin',
      id: 'login',
      requestUid: await saveRequest({
        name: 'Sign in',
        method: 'POST',
        url: `http://127.0.0.1:${port}/login`,
        ...loginRequest,
      }),
      captures: [{ uid: 'captoken', name: 'token', extractor: { kind: 'json-path', path: '$.token' } }],
      ...login,
    },
    {
      uid: 'stpprofl',
      id: 'profile',
      requestUid: await saveRequest({ name: 'Profile', url: `http://127.0.0.1:${port}/profile` }),
      captures: [],
    },
  ];
  const workflow: LiveWorkflow = {
    schemaVersion: 5,
    uid: WORKFLOW_UID,
    path: `live-workflows/sign-in-${WORKFLOW_UID}`,
    name: 'Sign in',
    steps,
    refresh: { kind: 'manual' },
    enabled: true,
    published: true,
  };
  await applyMcpMutation(buildAddLiveWorkflowBatch(workflow, mintMcpContext(wsId, CTX)), CTX);
  return workflow;
}

/** Hold the collection the saves minted, as a door that made it would. */
async function holdTheCollection(): Promise<string> {
  const [seeded] = snapshotRequestCollectionPostStates(wsId);
  if (!seeded) throw new Error('no request collection seeded yet');
  await holdCollections(wsId, [seeded.collection.uid]);
  return seeded.collection.uid;
}

/** A Safe runtime that runs every script it is handed and reports one passing assertion. */
function installFakeScriptRuntime(): void {
  setHostScriptCapabilities({
    safe: {
      mode: 'safe',
      endSession: () => {},
      runScript: async () => ({
        executionId: 'fake-run',
        succeeded: true,
        assertions: [{ name: 'signed in', passed: true }],
        consoleLog: [],
        durationMs: 1,
      }),
    },
  });
}

const line = (went: string): string =>
  `This device has not trusted this request yet: ${went}. Trust it in the app, then run again.`;

const SCRIPTED = { postResponseScript: 'oh.test("signed in", () => true)' };

beforeEach(async () => {
  setHostLogger(consoleLogger);
  setHostStorage(createHostStorageFake());
  CTX = await anAgentOfTheOperator();
  __initSyncServiceForTests(wsId);
  __resetRateLimiterForTests();
  __configureRateLimiterForTests({ maxConcurrent: 8, maxPerMinute: 1_000 });
  hits = [];
});

afterEach(() => {
  setHostScriptCapabilities(null);
  __resetRateLimiterForTests();
  disposeSyncService();
});

describe('a workflow’s call on a request this device holds back', () => {
  it('reports the step as an error by what it went without, the rest skipped: sent once, nothing written', async () => {
    installFakeScriptRuntime();
    await seedWorkflow(SCRIPTED, { runScripts: true, retry: { maxAttempts: 3, delayMs: 0 } });
    await holdTheCollection();

    const report = await call('runs_execute', { kind: 'workflow', ref: WORKFLOW_UID });

    expect(report).toMatchObject({
      ok: false,
      items: [
        { kind: 'step', name: 'login', status: 'error', error: line('1 script not run') },
        { kind: 'step', name: 'profile', status: 'skipped' },
      ],
      totals: { items: 2, passed: 0, failed: 0, skipped: 1, errors: 1 },
    });
    expect(hits).toEqual(['POST /login']);
    const row = await getWorkflowRunCache(WORKFLOW_UID, null, wsId);
    expect(row?.stepCaptures ?? {}).toEqual({});
    expect(row?.lastErrorStepId).toBe('login');
    expect(row?.lastErrorMessage).toBe(line('1 script not run'));
    expect(row?.refreshHealth).toBeUndefined();
  });

  it('fails a run whose step read none of the device’s secrets by the held phase, on a host with no script runtime too', async () => {
    await call('variables_set', { name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' });
    await seedWorkflow({ headers: [{ key: 'X-Token', value: '{{API_TOKEN}}' }] });
    await holdTheCollection();

    const answer = await call('workflows_run', { uid: WORKFLOW_UID });

    expect(answer).toEqual({
      workspaceId: wsId,
      workflowUid: WORKFLOW_UID,
      environmentId: null,
      ok: false,
      failedStepId: 'login',
      failedPhase: 'held',
      message: line("1 of this device's secrets not read"),
    });
    expect(hits).toEqual(['POST /login']);
  });

  it('passes a held step that went without nothing: no secret named, and scripts its step does not run', async () => {
    installFakeScriptRuntime();
    await seedWorkflow(SCRIPTED);
    await holdTheCollection();

    const answer = await call('workflows_run', { uid: WORKFLOW_UID });

    expect(answer).toMatchObject({ ok: true, stepCaptures: { login: { token: 'tk-42' }, profile: {} } });
    expect(hits).toEqual(['POST /login', 'GET /profile']);
  });

  it('runs the same workflow whole once the request is trusted, and writes its captures', async () => {
    installFakeScriptRuntime();
    await seedWorkflow(SCRIPTED, { runScripts: true });
    const collectionUid = await holdTheCollection();
    expect(await call('workflows_run', { uid: WORKFLOW_UID })).toMatchObject({ ok: false, failedPhase: 'held' });

    await trustCollection(wsId, collectionUid);
    const report = await call('runs_execute', { kind: 'workflow', ref: WORKFLOW_UID });

    expect(report).toMatchObject({
      ok: true,
      items: [
        { name: 'login', status: 'passed' },
        { name: 'profile', status: 'passed' },
      ],
      totals: { items: 2, passed: 2, failed: 0, skipped: 0 },
    });
    const row = await getWorkflowRunCache(WORKFLOW_UID, null, wsId);
    expect(row?.stepCaptures).toEqual({ login: { token: 'tk-42' }, profile: {} });
  });
});

describe('a workflow of a workspace this device holds back, whose criterion names one of the device’s secrets', () => {
  const workspaceLine =
    "This device has not trusted this workspace yet: 1 of this device's secrets not read. Trust it in the app, then run again.";
  const TOKEN_IS_THE_SECRET: Partial<CallWorkflowStep> = {
    successCriteria: [
      { kind: 'equals', uid: 'crttoken', extractor: { kind: 'json-path', path: '$.token' }, value: '{{API_TOKEN}}' },
    ],
  };

  it('fails the step by the hold’s line before it is sent, the secret in no report and no row', async () => {
    await call('variables_set', { name: 'API_TOKEN', value: 'tk-42', type: 'secret' });
    await seedWorkflow({}, TOKEN_IS_THE_SECRET);
    await holdWorkspace(wsId);

    const answer = await call('workflows_run', { uid: WORKFLOW_UID });

    expect(answer).toEqual({
      workspaceId: wsId,
      workflowUid: WORKFLOW_UID,
      environmentId: null,
      ok: false,
      failedStepId: 'login',
      failedPhase: 'held',
      message: workspaceLine,
    });
    expect(hits).toEqual([]);
    const row = await getWorkflowRunCache(WORKFLOW_UID, null, wsId);
    expect(row?.lastErrorMessage).toBe(workspaceLine);
    expect(row?.refreshHealth).toBeUndefined();
    expect(JSON.stringify([answer, row])).not.toContain('tk-42');
  });

  it('reports the step as an error to the run tool, the rest skipped', async () => {
    await call('variables_set', { name: 'API_TOKEN', value: 'tk-42', type: 'secret' });
    await seedWorkflow({}, TOKEN_IS_THE_SECRET);
    await holdWorkspace(wsId);

    expect(await call('runs_execute', { kind: 'workflow', ref: WORKFLOW_UID })).toMatchObject({
      ok: false,
      items: [
        { kind: 'step', name: 'login', status: 'error', error: workspaceLine },
        { kind: 'step', name: 'profile', status: 'skipped' },
      ],
    });
    expect(hits).toEqual([]);
  });

  it('judges the same criterion by the secret once the workspace is trusted', async () => {
    await call('variables_set', { name: 'API_TOKEN', value: 'tk-42', type: 'secret' });
    await seedWorkflow({}, TOKEN_IS_THE_SECRET);
    await holdWorkspace(wsId);
    expect(await call('workflows_run', { uid: WORKFLOW_UID })).toMatchObject({ ok: false, failedPhase: 'held' });

    await trustWorkspace(wsId);

    expect(await call('workflows_run', { uid: WORKFLOW_UID })).toMatchObject({
      ok: true,
      stepCaptures: { login: { token: 'tk-42' }, profile: {} },
    });
    expect(hits).toEqual(['POST /login', 'GET /profile']);
  });
});
