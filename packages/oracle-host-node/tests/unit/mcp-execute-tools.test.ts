/**
 * Coverage for the execute-tier MCP tools + the workflows_history read
 * companion. `requests_send` runs against a REAL loopback HTTP server
 * through the real Node transport — full scope-chain resolution
 * (workspace + environment variables), body handling, and the explicit
 * truncation contract. `workflows_run` uses an injected runner that
 * mimics the desktop chain runner's contract (atomic cache commit +
 * publish-on-run before returning). Handlers are called directly — the
 * tier gate has its own suite in `mcp-registry-policy.test.ts`.
 */

import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { buildGraphqlAddBatch } from '@openheaders/core/sync-builders/mutations/graphql-request-mutations';
import type { GraphqlRequest, OAuth2Auth } from '@openheaders/core/types';
import { logger as consoleLogger, toFolderName } from '@openheaders/core/utils';
import { getTokenBundle, putTokenBundle } from '@openheaders/oracle/entity/oauth-token-store';
import { putWorkflowRunCache, recordRefreshError } from '@openheaders/oracle/live/live-cache-store';
import { publishLiveVariablesProducedByRun } from '@openheaders/oracle/live/live-variable-store';
import { __resetDeviceFlowsForTests } from '@openheaders/oracle/live/request-exec/oauth-device';
import {
  __configureRateLimiterForTests,
  __resetRateLimiterForTests,
} from '@openheaders/oracle/live/request-exec/rate-limiter';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNodeRequestTransport } from '../../src/live/node-request-transport';
import { type McpToolDefinition, McpToolInputError } from '../../src/mcp/registry';
import { applyMcpMutation, mintMcpContext } from '../../src/mcp/tools/common';
import {
  createExecuteToolDefinitions,
  type McpWorkflowRunArgs,
  type McpWorkflowRunOutcome,
} from '../../src/mcp/tools/execute-tools';
import { createReadToolDefinitions } from '../../src/mcp/tools/read-tools';
import { createWriteToolDefinitions, placeRequest, resolveRequestParentPath } from '../../src/mcp/tools/write-tools';
import { createHostStorageFake } from './_host-storage-fake';
import { type AgentsToken, anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-mcp-execute';
let CTX: AgentsToken;

// ── Loopback echo server ─────────────────────────────────────────────

interface CapturedRequest {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

let server: Server;
let port = 0;
let captured: CapturedRequest | null = null;
/** Device-grant polls the token route has seen; the second one grants. */
let devicePolls = 0;
/** The `Retry-After` `/busy` turns a call away with; `null` answers it. */
let busyAsk: string | null = null;
let busyCalls = 0;

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      captured = { method: req.method ?? '', url: req.url ?? '', headers: req.headers, body };
      if (req.url === '/big') {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end('a'.repeat(150_000));
        return;
      }
      if (req.url === '/busy') {
        busyCalls += 1;
        if (busyAsk !== null) {
          res.writeHead(429, { 'content-type': 'application/json', 'retry-after': busyAsk });
          res.end(JSON.stringify({ ok: false }));
          return;
        }
      }
      if (req.url === '/device') {
        devicePolls = 0;
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            device_code: 'dc-mcp',
            user_code: 'OHDC-MCP1',
            verification_uri: 'https://auth.openheaders.io/activate',
            expires_in: 600,
            interval: 1,
          }),
        );
        return;
      }
      if (req.url === '/token') {
        const form = new URLSearchParams(body);
        if (form.get('grant_type') === 'urn:ietf:params:oauth:grant-type:device_code') {
          devicePolls += 1;
          if (form.get('device_code') !== 'dc-mcp' || devicePolls < 2) {
            res.writeHead(400, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ error: 'authorization_pending' }));
            return;
          }
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ access_token: 'at-fresh', token_type: 'Bearer', expires_in: 3600 }));
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

// ── Harness ──────────────────────────────────────────────────────────

/** Chain-runner-contract fake: commit captures atomically + publish
 *  exposed live vars BEFORE returning, exactly like the desktop runner. */
const RUN_CAPTURES = { s1: { token: 'tok-123' } };

async function runWorkflowFake(args: McpWorkflowRunArgs): Promise<McpWorkflowRunOutcome> {
  await putWorkflowRunCache(
    {
      workflowUid: args.workflow.uid,
      environmentId: args.environmentId,
      stepCaptures: RUN_CAPTURES,
      stepResponseBytes: { s1: 42 },
      extractedAt: 1_111,
      expiresAt: null,
    },
    args.workspaceId,
  );
  await publishLiveVariablesProducedByRun(args.workspaceId, args.workflow.uid, RUN_CAPTURES);
  return { ok: true, skippedStepIds: [] };
}

const tools = new Map<string, McpToolDefinition>(
  [
    ...createReadToolDefinitions(),
    ...createWriteToolDefinitions(),
    ...createExecuteToolDefinitions({ transport: createNodeRequestTransport(), runWorkflow: runWorkflowFake }),
  ].map((t) => [t.name, t]),
);

// No oracle host hooks in the unit harness — every call passes the
// workspace explicitly.
function call(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const tool = tools.get(name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool.handler({ workspaceId: wsId, ...args }, CTX) as Promise<Record<string, unknown>>;
}

async function saveRequest(request: Record<string, unknown>): Promise<string> {
  const result = (await call('requests_save', { request })) as { request: { uid: string } };
  return result.request.uid;
}

beforeEach(async () => {
  setHostLogger(consoleLogger);
  setHostStorage(createHostStorageFake());
  CTX = await anAgentOfTheOperator();
  __initSyncServiceForTests(wsId);
  __resetRateLimiterForTests();
  __configureRateLimiterForTests({ maxConcurrent: 8, maxPerMinute: 1_000 });
  captured = null;
  busyAsk = null;
  busyCalls = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
  __resetRateLimiterForTests();
  __resetDeviceFlowsForTests();
  disposeSyncService();
});

// ── requests_send ────────────────────────────────────────────────────

describe('requests_send', () => {
  it('resolves workspace variables and sends over the real transport', async () => {
    await call('variables_set', { name: 'region', value: 'eu-west' });
    const uid = await saveRequest({
      name: 'Echo',
      method: 'POST',
      url: `http://127.0.0.1:${port}/echo`,
      headers: [{ key: 'X-Region', value: '{{region}}', enabled: true }],
      body: { type: 'json', content: '{"region":"{{region}}"}' },
    });

    const result = await call('requests_send', { uid });

    expect(result.sent).toBe(true);
    const response = result.response as { status: number; body: string; bodyTruncated: boolean; httpVersion?: string };
    expect(response.status).toBe(200);
    expect(JSON.parse(response.body)).toEqual({ ok: true });
    expect(response.bodyTruncated).toBe(false);
    // The always-on negotiated-protocol report rides the tool payload.
    expect(response.httpVersion).toBe('http/1.1');
    expect(captured?.method).toBe('POST');
    expect(captured?.headers['x-region']).toBe('eu-west');
    expect(captured?.headers['content-type']).toBe('application/json');
    expect(captured?.body).toBe('{"region":"eu-west"}');
  });

  it('resolves through an explicit environment ahead of the workspace scope', async () => {
    await call('variables_set', { name: 'region', value: 'eu-west' });
    const created = (await call('environments_create', {
      name: 'Staging',
      variables: [{ name: 'region', value: 'us-east' }],
    })) as { environment: { uid: string } };
    const uid = await saveRequest({
      name: 'Echo',
      url: `http://127.0.0.1:${port}/echo`,
      headers: [{ key: 'X-Region', value: '{{region}}', enabled: true }],
    });

    const result = await call('requests_send', { uid, environmentId: created.environment.uid });

    expect(result.environmentId).toBe(created.environment.uid);
    expect(captured?.headers['x-region']).toBe('us-east');
  });

  it('rejects an unknown environmentId with an agent-readable error', async () => {
    const uid = await saveRequest({ name: 'Echo', url: `http://127.0.0.1:${port}/echo` });
    await expect(call('requests_send', { uid, environmentId: 'ghost' })).rejects.toThrow(/environments_list/);
  });

  it('sends a request with a plain miss as written and names the reference on the result', async () => {
    const uid = await saveRequest({
      name: 'Echo',
      url: `http://127.0.0.1:${port}/echo`,
      headers: [{ key: 'X-Region', value: '{{missing}}', enabled: true }],
    });

    const result = await call('requests_send', { uid });

    expect(result.sent).toBe(true);
    expect(captured?.headers['x-region']).toBe('{{missing}}');
    expect(result.sentAsWritten).toEqual([
      {
        reference: 'missing',
        hint: 'Not found in vault, environment, collection, or workspace. Define it in one of those scopes.',
      },
    ]);
  });

  it('truncates oversized bodies explicitly, never silently', async () => {
    const uid = await saveRequest({ name: 'Big', url: `http://127.0.0.1:${port}/big` });

    const result = await call('requests_send', { uid });

    const response = result.response as { body: string; bodyTruncated: boolean; bodyBytes: number };
    expect(response.body).toHaveLength(100_000);
    expect(response.bodyTruncated).toBe(true);
    expect(response.bodyBytes).toBe(150_000);
  });

  it('refreshes an expired OAuth bundle through the host transport before the send', async () => {
    const oauthConfig: OAuth2Auth = {
      type: 'oauth2',
      credentialRef: 'cred-mcp',
      flow: 'authorization-code-pkce',
      tokenEndpoint: `http://127.0.0.1:${port}/token`,
      clientId: 'client-mcp',
      scopes: [],
    };
    await putTokenBundle(
      'cred-mcp',
      {
        accessToken: 'at-stale',
        refreshToken: 'rt-1',
        tokenType: 'Bearer',
        expiresAt: Date.now() - 1000,
        issuedAt: Date.now() - 3_600_000,
        scope: '',
      },
      'person',
      oauthConfig,
      wsId,
    );
    const uid = await saveRequest({
      name: 'Authed echo',
      url: `http://127.0.0.1:${port}/echo`,
      auth: oauthConfig,
    });

    const result = await call('requests_send', { uid });

    expect(result.sent).toBe(true);
    // The refresh POST rode the same transport first; the send carried
    // the fresh token, and the refreshed bundle persisted to the store.
    expect(captured?.url).toBe('/echo');
    expect(captured?.headers.authorization).toBe('Bearer at-fresh');
    expect((await getTokenBundle('cred-mcp', wsId))?.accessToken).toBe('at-fresh');
  });

  it('surfaces a network failure as an error result, not an exception', async () => {
    // Port 1 on loopback is never listening — a classified connect error.
    const uid = await saveRequest({ name: 'Down', url: 'http://127.0.0.1:1/echo' });

    const result = await call('requests_send', { uid });

    expect(result.sent).toBe(false);
    expect(typeof result.error).toBe('string');
  });

  it('errors on an unknown request uid', async () => {
    await expect(call('requests_send', { uid: 'missing' })).rejects.toThrow(/see requests_list/);
  });

  // The headless leg for the GraphQL kind: `oh request send` resolves
  // its target through `requests_list` and runs `requests_send` — one
  // compile into the HTTP send, the operation pick applied, no new
  // tool shape.
  it('runs a GraphQL request through the compile: one POST of the envelope, listed with its kind', async () => {
    const parentPath = await resolveRequestParentPath(wsId, undefined, CTX, false);
    const uid = 'gqlmcp01';
    const graphql: GraphqlRequest = {
      schemaVersion: 5,
      uid,
      path: `${parentPath}/${toFolderName('Viewer', uid)}`,
      name: 'Viewer',
      url: `http://127.0.0.1:${port}/graphql`,
      query: 'query A { a } query B { echo(text: "b") }',
      variables: '{"first": 1}',
      operationName: 'B',
      headers: [{ uid: 'hdrgql01', key: 'X-Kind', value: 'graphql' }],
      auth: { type: 'none' },
    };
    await applyMcpMutation(
      buildGraphqlAddBatch(graphql, mintMcpContext(wsId, CTX), placeRequest(wsId, graphql.path)),
      CTX,
    );

    const listed = (await call('requests_list', {})) as { requests: Array<Record<string, unknown>> };
    expect(listed.requests.find((r) => r.uid === uid)).toMatchObject({
      kind: 'graphql',
      method: 'POST',
      name: 'Viewer',
    });

    const result = await call('requests_send', { uid });
    expect(result.sent).toBe(true);
    expect((result.response as { status: number }).status).toBe(200);
    expect(captured?.method).toBe('POST');
    expect(captured?.url).toBe('/graphql');
    expect(captured?.headers['content-type']).toBe('application/json');
    expect(captured?.headers['x-kind']).toBe('graphql');
    expect(JSON.parse(captured?.body ?? '')).toEqual({
      query: 'query A { a } query B { echo(text: "b") }',
      variables: { first: 1 },
      operationName: 'B',
    });
  });
});

describe('requests_send, and the wait a server asks for', () => {
  const HOUR_MS = 3_600_000;

  it('goes out however many were sent in the minute', async () => {
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 1 });
    const uid = await saveRequest({ name: 'Orders', url: `http://127.0.0.1:${port}/busy` });

    await call('requests_send', { uid });
    const second = await call('requests_send', { uid });

    expect(second.sent).toBe(true);
    expect(busyCalls).toBe(2);
  });

  it('names the wait a 429 asks for, and refuses the same send before the wire until that time', async () => {
    const uid = await saveRequest({ name: 'Orders', url: `http://127.0.0.1:${port}/busy` });
    busyAsk = '20';

    const turnedAway = await call('requests_send', { uid });

    expect(turnedAway.sent).toBe(true);
    expect((turnedAway.response as { status: number }).status).toBe(429);
    expect(turnedAway.serverWait).toBe('The server asked to wait 20 s before another call.');
    const until = turnedAway.serverWaitUntil as number;
    expect(until).toBeGreaterThan(Date.now());

    busyAsk = null;
    const refused = await call('requests_send', { uid });

    expect(refused).toMatchObject({
      sent: false,
      refused: true,
      error: 'The server asked this request to wait. 20 s left.',
      serverWaitUntil: until,
    });
    expect(busyCalls).toBe(1);

    // After the time it goes; an answer that asks for nothing clears the wait.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(until);
    const sent = await call('requests_send', { uid });
    clock.mockRestore();

    expect(sent.sent).toBe(true);
    expect((sent.response as { status: number }).status).toBe(200);
    expect(sent.serverWait).toBeUndefined();
    expect(busyCalls).toBe(2);
    expect((await call('requests_send', { uid })).sent).toBe(true);
  });

  it('holds only that request under that environment', async () => {
    const created = (await call('environments_create', { name: 'Staging', variables: [] })) as {
      environment: { uid: string };
    };
    const uid = await saveRequest({ name: 'Orders', url: `http://127.0.0.1:${port}/busy` });
    const other = await saveRequest({ name: 'Customers', url: `http://127.0.0.1:${port}/busy` });
    busyAsk = '20';
    await call('requests_send', { uid });

    expect((await call('requests_send', { uid, environmentId: created.environment.uid })).sent).toBe(true);
    expect((await call('requests_send', { uid: other })).sent).toBe(true);
    expect(busyCalls).toBe(3);
  });

  it('keeps a wait for an hour at most, whatever the server asks', async () => {
    const uid = await saveRequest({ name: 'Orders', url: `http://127.0.0.1:${port}/busy` });
    busyAsk = '86400';

    const turnedAway = await call('requests_send', { uid });

    expect(turnedAway.serverWait).toBe('The server asked to wait 24 h before another call.');
    const until = turnedAway.serverWaitUntil as number;
    expect(until).toBeLessThanOrEqual(Date.now() + HOUR_MS);
    expect(await call('requests_send', { uid })).toMatchObject({ sent: false, refused: true, serverWaitUntil: until });
  });

  it('keeps no wait for a 429 whose ask is in no form HTTP writes', async () => {
    const uid = await saveRequest({ name: 'Orders', url: `http://127.0.0.1:${port}/busy` });
    busyAsk = 'soon';

    const first = await call('requests_send', { uid });

    expect((first.response as { status: number }).status).toBe(429);
    expect(first.serverWaitUntil).toBeUndefined();
    expect((await call('requests_send', { uid })).sent).toBe(true);
    expect(busyCalls).toBe(2);
  });
});

// ── requests_authorize / requests_authorize_status ───────────────────

describe('requests_authorize', () => {
  const baseOAuth = (overrides: Partial<OAuth2Auth>): OAuth2Auth => ({
    type: 'oauth2',
    credentialRef: 'cred-authorize',
    flow: 'client-credentials',
    tokenEndpoint: `http://127.0.0.1:${port}/token`,
    clientId: 'client-mcp',
    clientSecret: 'secret-mcp',
    scopes: ['read'],
    ...overrides,
  });

  it('exchanges a client-credentials grant now and answers the token facts, never the token', async () => {
    const uid = await saveRequest({ name: 'Svc', url: `http://127.0.0.1:${port}/echo`, auth: baseOAuth({}) });

    const result = await call('requests_authorize', { uid });

    expect(result).toMatchObject({
      outcome: 'granted',
      flow: 'client-credentials',
      credentialRef: 'cred-authorize',
      request: { uid, name: 'Svc' },
      token: { tokenType: 'Bearer', scope: '', hasRefreshToken: false },
    });
    expect(JSON.stringify(result)).not.toContain('at-fresh');
    expect(captured?.url).toBe('/token');
    expect((await getTokenBundle('cred-authorize', wsId))?.accessToken).toBe('at-fresh');
  });

  it('starts the device grant, answers pending with the approval facts, and status follows the poll to granted', async () => {
    const uid = await saveRequest({
      name: 'Device',
      url: `http://127.0.0.1:${port}/echo`,
      auth: baseOAuth({ flow: 'device-code', deviceAuthorizationEndpoint: `http://127.0.0.1:${port}/device` }),
    });

    const started = await call('requests_authorize', { uid });
    expect(started).toMatchObject({
      outcome: 'pending',
      flow: 'device-code',
      state: {
        state: 'pending',
        approval: {
          userCode: 'OHDC-MCP1',
          verificationUri: 'https://auth.openheaders.io/activate',
          intervalSeconds: 1,
        },
      },
    });
    expect(JSON.stringify(started)).not.toContain('dc-mcp');

    const pending = await call('requests_authorize_status', { uid });
    expect(pending).toMatchObject({ credentialRef: 'cred-authorize', state: { state: 'pending' }, token: null });

    // The host polls once a second; the second poll grants.
    await new Promise<void>((resolve, reject) => {
      const deadline = Date.now() + 5000;
      const check = async () => {
        const status = (await call('requests_authorize_status', { uid })) as { state: { state: string } };
        if (status.state.state === 'granted') return resolve();
        if (Date.now() > deadline) return reject(new Error(`still ${status.state.state}`));
        setTimeout(() => void check(), 100);
      };
      void check();
    });
    const granted = await call('requests_authorize_status', { uid });
    expect(granted).toMatchObject({
      state: { state: 'granted' },
      token: { tokenType: 'Bearer', hasRefreshToken: false },
    });
    expect((await getTokenBundle('cred-authorize', wsId))?.accessToken).toBe('at-fresh');
  });

  it('refuses the authorization code grant with the fix, and a step failure in-band', async () => {
    const code = await saveRequest({
      name: 'Code',
      url: `http://127.0.0.1:${port}/echo`,
      auth: baseOAuth({ flow: 'authorization-code-pkce', authorizationEndpoint: 'https://auth.openheaders.io/auth' }),
    });
    expect(await call('requests_authorize', { uid: code })).toMatchObject({
      outcome: 'refused',
      error: expect.stringContaining('needs a browser'),
    });

    const broken = await saveRequest({
      name: 'Broken',
      url: `http://127.0.0.1:${port}/echo`,
      auth: baseOAuth({ flow: 'device-code' }),
    });
    expect(await call('requests_authorize', { uid: broken })).toMatchObject({
      outcome: 'refused',
      error: expect.stringContaining('precondition'),
    });
  });

  it('refuses a request whose effective auth is not oauth2', async () => {
    const uid = await saveRequest({
      name: 'Basic',
      url: `http://127.0.0.1:${port}/echo`,
      auth: { type: 'basic', username: 'john.doe', password: 'p' },
    });
    await expect(call('requests_authorize', { uid })).rejects.toThrow(/uses basic auth/);
    await expect(call('requests_authorize_status', { uid })).rejects.toThrow(McpToolInputError);
  });

  it('status without a started flow answers a null state and the stored token facts', async () => {
    const config = baseOAuth({});
    await putTokenBundle(
      'cred-authorize',
      { accessToken: 'at-1', refreshToken: 'rt-1', tokenType: 'Bearer', expiresAt: 10, issuedAt: 1, scope: 'read' },
      'person',
      config,
      wsId,
    );
    const uid = await saveRequest({ name: 'Svc', url: `http://127.0.0.1:${port}/echo`, auth: config });
    expect(await call('requests_authorize_status', { uid })).toMatchObject({
      state: null,
      token: { tokenType: 'Bearer', expiresAt: 10, issuedAt: 1, scope: 'read', hasRefreshToken: true },
    });
  });
});

// ── workflows_run ────────────────────────────────────────────────────

async function saveWorkflow(): Promise<{ workflowUid: string }> {
  const requestUid = await saveRequest({ name: 'Token source', url: `http://127.0.0.1:${port}/echo` });
  const result = (await call('workflows_save', {
    workflow: {
      name: 'Token chain',
      published: true,
      steps: [
        {
          id: 's1',
          requestUid,
          captures: [{ name: 'token', extractor: { kind: 'json-path', path: '$.ok' } }],
        },
      ],
    },
    exposes: [{ name: 'apiToken', stepId: 's1', captureName: 'token' }],
  })) as { workflow: { uid: string } };
  return { workflowUid: result.workflow.uid };
}

describe('workflows_run', () => {
  it('runs the workflow and reports captures + published live variables', async () => {
    const { workflowUid } = await saveWorkflow();

    const result = await call('workflows_run', { uid: workflowUid });

    expect(result.ok).toBe(true);
    expect(result.stepCaptures).toEqual(RUN_CAPTURES);
    expect(result.extractedAt).toBe(1_111);
    expect(result.liveVariables).toEqual([
      { name: 'apiToken', reference: '{{live.apiToken}}', published: true, value: 'tok-123' },
    ]);
  });

  it('passes a run failure through as a value', async () => {
    const { workflowUid } = await saveWorkflow();
    const failing = createExecuteToolDefinitions({
      transport: createNodeRequestTransport(),
      runWorkflow: async () => ({ ok: false, failedStepId: 's1', failedPhase: 'fetch', message: 'boom' }),
    }).find((t) => t.name === 'workflows_run');
    if (!failing) throw new Error('missing workflows_run');

    const result = (await failing.handler({ workspaceId: wsId, uid: workflowUid }, CTX)) as Record<string, unknown>;

    expect(result.ok).toBe(false);
    expect(result.failedStepId).toBe('s1');
    expect(result.failedPhase).toBe('fetch');
    expect(result.message).toBe('boom');
  });

  it('answers a stopped run at its head: stopped, the step, a sentence true whoever stopped it — no failure', async () => {
    const { workflowUid } = await saveWorkflow();
    const stopped = createExecuteToolDefinitions({
      transport: createNodeRequestTransport(),
      runWorkflow: async () => ({ ok: false, stopped: true, stoppedStepId: 's1' }),
    }).find((t) => t.name === 'workflows_run');
    if (!stopped) throw new Error('missing workflows_run');

    expect(await stopped.handler({ workspaceId: wsId, uid: workflowUid }, CTX)).toEqual({
      workspaceId: wsId,
      workflowUid,
      environmentId: null,
      ok: false,
      stopped: true,
      stoppedStepId: 's1',
      message: 'The run was stopped at step s1. Nothing was written.',
    });
  });

  it('hands the runner the caller’s own signal, and none where the call carries none', async () => {
    const { workflowUid } = await saveWorkflow();
    const asked: McpWorkflowRunArgs[] = [];
    const run = createExecuteToolDefinitions({
      transport: createNodeRequestTransport(),
      runWorkflow: async (args) => {
        asked.push(args);
        return { ok: false, stopped: true, stoppedStepId: 's1' };
      },
    }).find((t) => t.name === 'workflows_run');
    if (!run) throw new Error('missing workflows_run');
    const caller = new AbortController();

    await run.handler({ workspaceId: wsId, uid: workflowUid }, { ...CTX, signal: caller.signal });
    await run.handler({ workspaceId: wsId, uid: workflowUid }, CTX);

    expect(asked[0].cancel).toBe(caller.signal);
    expect('cancel' in asked[1]).toBe(false);
  });

  it('errors on an unknown workflow uid', async () => {
    await expect(call('workflows_run', { uid: 'missing' })).rejects.toThrow(/see workflows_list/);
  });

  it('names the wait a failed run’s server asked for, and is not run again until that time', async () => {
    const { workflowUid } = await saveWorkflow();
    const ASKED = 'The server asked to wait 15 min before another call.';
    // The runner's contract: a failure is committed to the cache row, the server's time with it.
    const runner = vi.fn(async (args: McpWorkflowRunArgs): Promise<McpWorkflowRunOutcome> => {
      await recordRefreshError(
        {
          workflowUid: args.workflow.uid,
          environmentId: args.environmentId,
          message: ASKED,
          failedStepId: 's1',
          extractorOk: true,
          serverWaitUntil: Date.now() + 900_000,
        },
        args.workspaceId,
      );
      return { ok: false, failedStepId: 's1', failedPhase: 'fetch', message: ASKED };
    });
    const run = createExecuteToolDefinitions({ transport: createNodeRequestTransport(), runWorkflow: runner }).find(
      (t) => t.name === 'workflows_run',
    );
    if (!run) throw new Error('missing workflows_run');
    const runOnce = (): Promise<Record<string, unknown>> =>
      run.handler({ workspaceId: wsId, uid: workflowUid }, CTX) as Promise<Record<string, unknown>>;

    const failed = await runOnce();

    expect(failed).toMatchObject({ ok: false, failedStepId: 's1', message: ASKED });
    const until = failed.serverWaitUntil as number;
    expect(until).toBeGreaterThan(Date.now());

    const refused = await runOnce();

    expect(refused).toMatchObject({
      ok: false,
      refused: true,
      message: 'The server asked this workflow to wait. 15 min left.',
      serverWaitUntil: until,
    });
    expect(refused.failedStepId).toBeUndefined();
    expect(runner).toHaveBeenCalledTimes(1);

    const clock = vi.spyOn(Date, 'now').mockReturnValue(until);
    await runOnce();
    clock.mockRestore();

    expect(runner).toHaveBeenCalledTimes(2);
  });
});

// ── workflows_save (write tier, exercised alongside run) ────────────

describe('workflows_save', () => {
  it('mints workflow + step + capture uids and creates draft live variables', async () => {
    const requestUid = await saveRequest({ name: 'Src', url: `http://127.0.0.1:${port}/echo` });
    const result = (await call('workflows_save', {
      workflow: {
        name: 'Chain',
        steps: [{ id: 's1', requestUid, captures: [{ name: 'token', extractor: { kind: 'whole-body' } }] }],
      },
      exposes: [{ name: 'chainToken', stepId: 's1', captureName: 'token' }],
    })) as Record<string, unknown>;

    const workflow = result.workflow as { uid: string; published: boolean; stepCount: number };
    expect(workflow.uid).toBeTruthy();
    expect(workflow.published).toBe(false);
    expect(workflow.stepCount).toBe(1);
    expect(result.liveVariables).toEqual([{ name: 'chainToken', reference: '{{live.chainToken}}' }]);

    const list = (await call('workflows_list', {})) as { workflows: Array<Record<string, unknown>> };
    expect(list.workflows).toHaveLength(1);
    expect(list.workflows[0].liveVariables).toEqual(['chainToken']);
  });

  it('mints the uid of a success criterion, and refuses a poll with nothing to wait for', async () => {
    const requestUid = await saveRequest({ name: 'Device', url: `http://127.0.0.1:${port}/echo` });
    const step = { id: 'device', requestUid, captures: [], poll: { maxAttempts: 10, delayMs: 200 } };
    const held = {
      ...step,
      successCriteria: [{ kind: 'equals', extractor: { kind: 'json-path', path: '$.name' }, value: 'n-1' }],
    };

    const saved = (await call('workflows_save', { workflow: { name: 'Device name', steps: [held] } })) as {
      workflow: { uid: string };
    };
    expect(saved.workflow.uid).toBeTruthy();
    await expect(call('workflows_save', { workflow: { name: 'Bare poll', steps: [step] } })).rejects.toThrow(
      'invalid workflow: Step "device" polls with no success criteria to wait for.',
    );
  });

  it('rejects a workflow referencing a missing request', async () => {
    await expect(
      call('workflows_save', {
        workflow: { name: 'Broken', steps: [{ id: 's1', requestUid: 'ghost123', captures: [] }] },
      }),
    ).rejects.toThrow(McpToolInputError);
  });

  it('rejects an expose that references an undeclared capture', async () => {
    const requestUid = await saveRequest({ name: 'Src', url: `http://127.0.0.1:${port}/echo` });
    await expect(
      call('workflows_save', {
        workflow: { name: 'Chain', steps: [{ id: 's1', requestUid, captures: [] }] },
        exposes: [{ name: 'x', stepId: 's1', captureName: 'nope' }],
      }),
    ).rejects.toThrow(/unknown capture/);
  });

  it('rejects a live variable name that is already taken', async () => {
    await saveWorkflow();
    const requestUid = await saveRequest({ name: 'Src2', url: `http://127.0.0.1:${port}/echo` });
    await expect(
      call('workflows_save', {
        workflow: {
          name: 'Chain 2',
          steps: [{ id: 's1', requestUid, captures: [{ name: 'token', extractor: { kind: 'whole-body' } }] }],
        },
        exposes: [{ name: 'apiToken', stepId: 's1', captureName: 'token' }],
      }),
    ).rejects.toThrow(/already taken/);
  });

  it('patches scalar fields by uid and keeps a published workflow published', async () => {
    const { workflowUid } = await saveWorkflow();

    const result = (await call('workflows_save', {
      uid: workflowUid,
      workflow: { name: 'Renamed chain', refresh: { kind: 'interval', seconds: 60 } },
    })) as { workflow: Record<string, unknown> };

    expect(result.workflow.uid).toBe(workflowUid);
    expect(result.workflow.name).toBe('Renamed chain');
    expect(result.workflow.published).toBe(true);
    expect(result.workflow.refresh).toEqual({ kind: 'interval', seconds: 60 });

    const list = (await call('workflows_list', {})) as { workflows: Array<Record<string, unknown>> };
    expect(list.workflows[0].name).toBe('Renamed chain');
  });

  it('takes a wait between calls on a create and on a patch, lists it, and refuses one past a minute', async () => {
    const requestUid = await saveRequest({ name: 'Src', url: `http://127.0.0.1:${port}/echo` });
    const created = (await call('workflows_save', {
      workflow: { name: 'Paced', waitBetweenCallsMs: 2_000, steps: [{ id: 's1', requestUid, captures: [] }] },
    })) as { workflow: Record<string, unknown> };
    expect(created.workflow.waitBetweenCallsMs).toBe(2_000);

    const patched = (await call('workflows_save', {
      uid: created.workflow.uid,
      workflow: { waitBetweenCallsMs: 500 },
    })) as { workflow: Record<string, unknown> };
    expect(patched.workflow.waitBetweenCallsMs).toBe(500);

    const list = (await call('workflows_list', {})) as { workflows: Array<Record<string, unknown>> };
    expect(list.workflows[0].waitBetweenCallsMs).toBe(500);

    await expect(
      call('workflows_save', { uid: created.workflow.uid, workflow: { waitBetweenCallsMs: 60_001 } }),
    ).rejects.toThrow(McpToolInputError);
  });

  it('applies a step patch that keeps bound captures intact', async () => {
    const { workflowUid } = await saveWorkflow();
    const otherRequestUid = await saveRequest({ name: 'Other source', url: `http://127.0.0.1:${port}/echo` });

    const result = (await call('workflows_save', {
      uid: workflowUid,
      workflow: {
        steps: [
          {
            id: 's1',
            requestUid: otherRequestUid,
            captures: [{ name: 'token', extractor: { kind: 'whole-body' } }],
          },
        ],
      },
    })) as { workflow: Record<string, unknown> };

    expect(result.workflow.stepCount).toBe(1);
  });

  it('rejects a patch that would orphan a bound live variable', async () => {
    const { workflowUid } = await saveWorkflow();
    const requestUid = await saveRequest({ name: 'Src3', url: `http://127.0.0.1:${port}/echo` });

    await expect(
      call('workflows_save', {
        uid: workflowUid,
        workflow: { steps: [{ id: 's1', requestUid, captures: [] }] },
      }),
    ).rejects.toThrow(/\{\{live\.apiToken\}\}.*Open Headers/);
  });

  it('mints new draft live variables from exposes on update', async () => {
    const { workflowUid } = await saveWorkflow();

    const result = (await call('workflows_save', {
      uid: workflowUid,
      workflow: {},
      exposes: [{ name: 'apiTokenCopy', stepId: 's1', captureName: 'token' }],
    })) as Record<string, unknown>;

    expect(result.liveVariables).toEqual([{ name: 'apiTokenCopy', reference: '{{live.apiTokenCopy}}' }]);
    const list = (await call('workflows_list', {})) as { workflows: Array<Record<string, unknown>> };
    expect(list.workflows[0].liveVariables).toEqual(expect.arrayContaining(['apiToken', 'apiTokenCopy']));
  });

  it('errors on an unknown workflow uid', async () => {
    await expect(call('workflows_save', { uid: 'ghost', workflow: { name: 'X' } })).rejects.toThrow(
      /see workflows_list/,
    );
  });
});

// ── workflows_history ────────────────────────────────────────────────

describe('workflows_history', () => {
  it('reports capture names and failure context, never captured values', async () => {
    const { workflowUid } = await saveWorkflow();
    await call('workflows_run', { uid: workflowUid });
    await recordRefreshError(
      {
        workflowUid,
        environmentId: 'env-x',
        message: 'upstream 503',
        failedStepId: 's1',
        extractorOk: true,
      },
      wsId,
    );

    const result = (await call('workflows_history', { uid: workflowUid })) as {
      runs: Array<Record<string, unknown>>;
    };

    expect(result.runs).toHaveLength(2);
    const success = result.runs.find((run) => run.environmentId === null);
    expect(success?.captureNames).toEqual({ s1: ['token'] });
    expect(success?.extractedAt).toBe(1_111);
    expect(JSON.stringify(result.runs)).not.toContain('tok-123');

    const failure = result.runs.find((run) => run.environmentId === 'env-x');
    expect(failure?.lastErrorMessage).toBe('upstream 503');
    expect(failure?.lastErrorStepId).toBe('s1');
    expect(failure?.consecutiveFailures).toBe(1);
  });

  it('returns every workflow when no uid is given', async () => {
    const { workflowUid } = await saveWorkflow();
    await call('workflows_run', { uid: workflowUid });
    const result = (await call('workflows_history', {})) as { runs: unknown[] };
    expect(result.runs).toHaveLength(1);
  });
});
