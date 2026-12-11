/**
 * Coverage for the runner MCP tool (`runs_execute`) — target
 * resolution + tree-order planning (run-plan), the REAL suite loop
 * (daemon suite-runner over the real Node transport against a
 * loopback server), the pass/fail law (assertions outrank HTTP
 * status; bare >= 400 fails), bail semantics, script-capability
 * honesty, a held collection's rows (trust at arrival over the real
 * record), and the workflow-kind reshaping over an injected chain
 * runner (the execute-tools idiom). Handlers are called directly —
 * the tier gate has its own suite in `mcp-registry-policy.test.ts`.
 */

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import {
  keyBetween,
  mergedTailKey,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_FOLDER_CHILDREN_PATH,
  REQUEST_FOLDER_ITEMS_PATH,
} from '@openheaders/core/sync';
import { buildAddLiveWorkflowBatch } from '@openheaders/core/sync-builders/mutations/live-workflow-mutations';
import { buildCreateRequestFolderBatch } from '@openheaders/core/sync-builders/mutations/request-folder-mutations';
import { buildAddBatch as buildAddRequestBatch } from '@openheaders/core/sync-builders/mutations/request-mutations';
import { seedRequestCollection } from '@openheaders/core/sync-builders/projections/request-collection-projection';
import type { Folder, LiveWorkflow, Request } from '@openheaders/core/types';
import { logger as consoleLogger, generateUid, toFolderName } from '@openheaders/core/utils';
import { holdCollections, trustCollection } from '@openheaders/oracle/entity/arrival-trust-store';
import { recordRefreshError } from '@openheaders/oracle/live/live-cache-store';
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
import { runRequestSuite, type SuiteRunEvent } from '../../src/daemon/live/suite-runner';
import { setHostScriptCapabilities } from '../../src/daemon/script-capability';
import { type McpToolDefinition, McpToolInputError } from '../../src/mcp/registry';
import { applyMcpMutation, mintMcpContext } from '../../src/mcp/tools/common';
import type { McpWorkflowRunArgs, McpWorkflowRunOutcome } from '../../src/mcp/tools/execute-tools';
import { createReadToolDefinitions } from '../../src/mcp/tools/read-tools';
import { resolveSuitePlan } from '../../src/mcp/tools/run-plan';
import { createRunToolDefinitions } from '../../src/mcp/tools/run-tools';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createHostStorageFake } from './_host-storage-fake';
import { type AgentsToken, anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-mcp-run';
let CTX: AgentsToken;

// ── Loopback server: /ok 200, /boom 500 ─────────────────────────────

let server: Server;
let port = 0;
let hits: string[] = [];

beforeAll(async () => {
  server = createServer((req, res) => {
    hits.push(req.url ?? '');
    if (req.url === '/boom') {
      res.writeHead(500, { 'content-type': 'text/plain' });
      res.end('kaput');
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

// ── Harness — REAL suite runner, injected workflow runner ───────────

let workflowOutcome: McpWorkflowRunOutcome = { ok: true, skippedStepIds: [] };
/** What the injected workflow runner was asked, in order. */
const workflowAsks: McpWorkflowRunArgs[] = [];

const tools = new Map<string, McpToolDefinition>(
  [
    ...createReadToolDefinitions(),
    ...createWriteToolDefinitions(),
    ...createRunToolDefinitions({
      runSuite: runRequestSuite,
      runWorkflow: async (args) => {
        workflowAsks.push(args);
        return workflowOutcome;
      },
    }),
  ].map((t) => [t.name, t]),
);

function call(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const tool = tools.get(name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool.handler({ workspaceId: wsId, ...args }, CTX) as Promise<Record<string, unknown>>;
}

interface ReportShape {
  ok: boolean;
  target: { kind: string; uid: string; name: string };
  scripts?: { available: boolean; mode?: string };
  items: Array<{
    name: string;
    status: string;
    httpStatus?: number;
    httpVersion?: string;
    error?: string;
    assertions?: Array<{ name: string; passed: boolean }>;
  }>;
  totals: { items: number; passed: number; failed: number; skipped: number; errors?: number };
}

async function runTarget(args: Record<string, unknown>): Promise<ReportShape> {
  return (await call('runs_execute', args)) as unknown as ReportShape;
}

async function saveRequest(request: Record<string, unknown>): Promise<{ uid: string; path: string }> {
  const result = (await call('requests_save', { request })) as { request: { uid: string; path: string } };
  return result.request;
}

/** Seed a folder + a request inside it through the canonical write
 *  path — requests_save only creates at collection root. */
async function seedFolderWithRequest(name: string, requestName: string, url: string): Promise<Folder> {
  const [collection] = snapshotRequestCollectionPostStates(wsId);
  if (!collection) throw new Error('no request collection seeded yet');
  const folderUid = generateUid();
  const folder: Folder = {
    schemaVersion: 5,
    uid: folderUid,
    path: `${collection.collection.path}/${toFolderName(name, folderUid)}`,
    name,
  };
  await applyMcpMutation(
    buildCreateRequestFolderBatch(
      {
        folderUid,
        parent: { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: collection.collection.uid },
        name,
        pathSegment: toFolderName(name, folderUid),
        orderKey: keyBetween(
          mergedTailKey([
            collection.setOrderKeys[REQUEST_FOLDER_CHILDREN_PATH] ?? [],
            collection.setOrderKeys[REQUEST_FOLDER_ITEMS_PATH] ?? [],
          ]),
          null,
        ),
      },
      mintMcpContext(wsId, CTX),
    ),
    CTX,
  );
  const requestUid = generateUid();
  const request: Request = {
    schemaVersion: 5,
    uid: requestUid,
    path: `${folder.path}/${toFolderName(requestName, requestUid)}`,
    name: requestName,
    method: 'GET',
    url,
    headers: [],
    params: [],
    auth: { type: 'inherit' },
    body: { type: 'none' },
  };
  await applyMcpMutation(buildAddRequestBatch(request, mintMcpContext(wsId, CTX), null), CTX);
  return folder;
}

beforeEach(async () => {
  setHostLogger(consoleLogger);
  setHostStorage(createHostStorageFake());
  CTX = await anAgentOfTheOperator();
  __initSyncServiceForTests(wsId);
  __resetRateLimiterForTests();
  __configureRateLimiterForTests({ maxConcurrent: 8, maxPerMinute: 1_000 });
  workflowOutcome = { ok: true, skippedStepIds: [] };
  hits = [];
});

afterEach(() => {
  setHostScriptCapabilities(null);
  __resetRateLimiterForTests();
  disposeSyncService();
});

/** Fake Safe runtime: any script mentioning `oh.test` reports one
 *  assertion whose verdict is the absence of an EXPECT-FAIL marker. */
function installFakeScriptRuntime(): void {
  setHostScriptCapabilities({
    safe: {
      mode: 'safe',
      endSession: () => {},
      runScript: async ({ source }) => ({
        executionId: 'fake-run',
        succeeded: true,
        assertions: source.includes('oh.test')
          ? [{ name: 'body ok', passed: !source.includes('EXPECT-FAIL'), message: 'expected ok body' }]
          : [],
        consoleLog: [],
        durationMs: 1,
      }),
    },
  });
}

// ── Collection / folder suites ──────────────────────────────────────

describe('runs_execute collection', () => {
  it('runs the tree in sidebar order — the merged child sequence, a folder between two root requests', async () => {
    await saveRequest({ name: 'Root A', url: `http://127.0.0.1:${port}/ok?root-a` });
    await seedFolderWithRequest('Auth', 'Login', `http://127.0.0.1:${port}/ok?login`);
    await saveRequest({ name: 'Root B', url: `http://127.0.0.1:${port}/ok?root-b` });

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.ok).toBe(true);
    expect(report.items.map((item) => item.name)).toEqual(['Root A', 'Login', 'Root B']);
    expect(report.totals).toEqual({ items: 3, passed: 3, failed: 0, skipped: 0 });
    // The always-on negotiated-protocol report rides every item.
    expect(report.items.map((item) => item.httpVersion)).toEqual(['http/1.1', 'http/1.1', 'http/1.1']);
    expect(hits).toEqual(['/ok?root-a', '/ok?login', '/ok?root-b']);
    expect(report.target.kind).toBe('collection');
  });

  it('fails a no-assertion item on HTTP >= 400 and reports the status as the error', async () => {
    await saveRequest({ name: 'Health', url: `http://127.0.0.1:${port}/boom` });

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.ok).toBe(false);
    expect(report.items[0]).toMatchObject({
      status: 'failed',
      httpStatus: 500,
      error: 'HTTP 500 Internal Server Error',
    });
  });

  it('lets passing assertions outrank a failing status code', async () => {
    installFakeScriptRuntime();
    await saveRequest({
      name: 'Asserted boom',
      url: `http://127.0.0.1:${port}/boom`,
      postResponseScript: 'oh.test("body ok", () => true)',
    });

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.ok).toBe(true);
    expect(report.scripts).toEqual({ available: true, mode: 'safe' });
    expect(report.items[0].status).toBe('passed');
    expect(report.items[0].assertions).toEqual([{ name: 'body ok', passed: true, message: 'expected ok body' }]);
  });

  it('fails an item on a failed assertion with the assertion carried', async () => {
    installFakeScriptRuntime();
    await saveRequest({
      name: 'Bad shape',
      url: `http://127.0.0.1:${port}/ok`,
      postResponseScript: 'oh.test("body ok", () => false) // EXPECT-FAIL',
    });

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.ok).toBe(false);
    expect(report.items[0].status).toBe('failed');
    expect(report.items[0].error).toMatch(/Assertion failed: body ok/);
    expect(report.items[0].assertions?.[0].passed).toBe(false);
  });

  it('reports the scriptless posture honestly when the host has no runtime', async () => {
    await saveRequest({
      name: 'Scriptless',
      url: `http://127.0.0.1:${port}/ok`,
      postResponseScript: 'oh.test("never runs", () => false) // EXPECT-FAIL',
    });

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.scripts).toEqual({ available: false });
    expect(report.items[0].status).toBe('passed');
  });

  it('bail stops at the first failure and reports the rest skipped without sending them', async () => {
    // Children run in the merged sidebar order — creation order here:
    // a root request, the folder's failing request, a root request.
    await saveRequest({ name: 'Alpha', url: `http://127.0.0.1:${port}/ok?alpha` });
    await seedFolderWithRequest('First', 'Boom', `http://127.0.0.1:${port}/boom`);
    await saveRequest({ name: 'Bravo', url: `http://127.0.0.1:${port}/ok?bravo` });

    const report = await runTarget({ kind: 'collection', ref: 'My Requests', bail: true });

    expect(report.items.map((item) => item.status)).toEqual(['passed', 'failed', 'skipped']);
    expect(report.totals).toEqual({ items: 3, passed: 1, failed: 1, skipped: 1 });
    expect(hits).toEqual(['/ok?alpha', '/boom']);
  });

  it('runs a >5-item one-origin suite without riding the refresh rate limiter', async () => {
    // Default limiter budget (5 starts/min/origin). Suite sends bypass
    // the bucket — the limiter guards background OAuth refresh and
    // workflow steps, not a deliberate CI run — so seven same-origin
    // items complete immediately instead of stalling ~60s for starts
    // six and seven.
    __configureRateLimiterForTests({ maxConcurrent: 1, maxPerMinute: 5 });
    for (let i = 1; i <= 7; i += 1) {
      await saveRequest({ name: `Item ${i}`, url: `http://127.0.0.1:${port}/ok?item=${i}` });
    }

    const started = Date.now();
    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.totals).toEqual({ items: 7, passed: 7, failed: 0, skipped: 0 });
    expect(hits).toHaveLength(7);
    expect(Date.now() - started).toBeLessThan(5_000);
  }, 10_000);

  it('refuses an empty target instead of minting a vacuous green run', async () => {
    await saveRequest({ name: 'Seed', url: `http://127.0.0.1:${port}/ok` });
    await seedFolderWithRequest('Full', 'Inside', `http://127.0.0.1:${port}/ok`);
    const emptyUid = generateUid();
    await applyMcpMutation(
      {
        batch: seedRequestCollection(
          {
            schemaVersion: 5,
            uid: emptyUid,
            path: `requests/${toFolderName('Empty', emptyUid)}`,
            name: 'Empty',
            variables: [],
            pinnedEnvironmentIds: [],
            defaultEnvironmentId: null,
          },
          mintMcpContext(wsId, CTX),
        ),
      },
      CTX,
    );

    await expect(runTarget({ kind: 'collection', ref: 'Empty' })).rejects.toThrow(/contains no requests/);
  });

  it('rejects an ambiguous collection name naming the candidate uids', async () => {
    await saveRequest({ name: 'Seed', url: `http://127.0.0.1:${port}/ok` });
    const twinUid = generateUid();
    await applyMcpMutation(
      {
        batch: seedRequestCollection(
          {
            schemaVersion: 5,
            uid: twinUid,
            path: `requests/${toFolderName('My Requests', twinUid)}`,
            name: 'My Requests',
            variables: [],
            pinnedEnvironmentIds: [],
            defaultEnvironmentId: null,
          },
          mintMcpContext(wsId, CTX),
        ),
      },
      CTX,
    );

    await expect(runTarget({ kind: 'collection', ref: 'My Requests' })).rejects.toThrow(/ambiguous — use a uid/);
    await expect(runTarget({ kind: 'collection', ref: 'ghost' })).rejects.toThrow(McpToolInputError);
  });
});

describe('runs_execute folder', () => {
  it('targets a folder by bare name and by Collection/Folder path walk', async () => {
    await saveRequest({ name: 'Root', url: `http://127.0.0.1:${port}/ok?root` });
    await seedFolderWithRequest('Auth', 'Login', `http://127.0.0.1:${port}/ok?login`);

    const byName = await runTarget({ kind: 'folder', ref: 'Auth' });
    expect(byName.items.map((item) => item.name)).toEqual(['Login']);
    expect(byName.target.name).toBe('Auth');

    const byPath = await runTarget({ kind: 'folder', ref: 'My Requests/Auth' });
    expect(byPath.items.map((item) => item.name)).toEqual(['Login']);

    await expect(runTarget({ kind: 'folder', ref: 'My Requests/Nope' })).rejects.toThrow(/folder under 'My Requests'/);
  });
});

// ── A collection this device holds back (trust at arrival) ──────────

/** The line a held row carries for what its send went without. */
const heldLine = (went: string): string =>
  `This device has not trusted this request yet: ${went}. Trust it in the app, then run again.`;

/** Hold the collection the saves minted, as a door that made it would. */
async function holdTheCollection(): Promise<string> {
  const [seeded] = snapshotRequestCollectionPostStates(wsId);
  if (!seeded) throw new Error('no request collection seeded yet');
  await holdCollections(wsId, [seeded.collection.uid]);
  return seeded.collection.uid;
}

/** A loopback port nothing listens on. */
async function aClosedPort(): Promise<number> {
  const idle = createServer();
  await new Promise<void>((resolve) => idle.listen(0, '127.0.0.1', resolve));
  const closed = (idle.address() as AddressInfo).port;
  await new Promise<void>((resolve) => idle.close(() => resolve()));
  return closed;
}

describe('runs_execute on a collection this device holds back', () => {
  it('reports a request that ran none of its scripts as an error, never a pass: the send went, no assertion was made', async () => {
    installFakeScriptRuntime();
    await saveRequest({
      name: 'Asserted',
      url: `http://127.0.0.1:${port}/ok?asserted`,
      postResponseScript: 'oh.test("body ok", () => false) // EXPECT-FAIL',
    });
    await holdTheCollection();

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(hits).toEqual(['/ok?asserted']);
    expect(report.ok).toBe(false);
    expect(report.scripts).toEqual({ available: true, mode: 'safe' });
    expect(report.items[0]).toMatchObject({
      status: 'error',
      httpStatus: 200,
      error: heldLine('1 script not run'),
      assertions: [],
    });
    expect(report.totals).toEqual({ items: 1, passed: 0, failed: 0, skipped: 0, errors: 1 });
  });

  it('reports a request whose secret was not read as an error, on a host with no script runtime too', async () => {
    await call('variables_set', { name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' });
    await saveRequest({
      name: 'Keyed',
      url: `http://127.0.0.1:${port}/ok?keyed`,
      headers: [{ key: 'X-Token', value: '{{API_TOKEN}}' }],
    });
    await holdTheCollection();

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(hits).toEqual(['/ok?keyed']);
    expect(report.ok).toBe(false);
    expect(report.items[0]).toMatchObject({
      status: 'error',
      error: heldLine("1 of this device's secrets not read"),
    });
  });

  it('says both where a request went without both, each counted', async () => {
    installFakeScriptRuntime();
    await call('variables_set', { name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' });
    await saveRequest({
      name: 'Both',
      url: `http://127.0.0.1:${port}/ok?both`,
      headers: [{ key: 'X-Token', value: '{{API_TOKEN}}' }],
      preRequestScript: 'oh.request.headers.set("X-Seen", "1")',
      postResponseScript: 'oh.test("body ok", () => true)',
    });
    await holdTheCollection();

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.items[0].error).toBe(heldLine("2 scripts not run, 1 of this device's secrets not read"));
  });

  it('passes a held request that has no script and names no secret, as it always did', async () => {
    installFakeScriptRuntime();
    await saveRequest({ name: 'Plain', url: `http://127.0.0.1:${port}/ok?plain` });
    await holdTheCollection();

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.ok).toBe(true);
    expect(report.totals).toEqual({ items: 1, passed: 1, failed: 0, skipped: 0 });
  });

  it('bail stops at a held row as at a failure', async () => {
    installFakeScriptRuntime();
    await saveRequest({
      name: 'First',
      url: `http://127.0.0.1:${port}/ok?first`,
      postResponseScript: 'oh.test("body ok", () => true)',
    });
    await saveRequest({
      name: 'Second',
      url: `http://127.0.0.1:${port}/ok?second`,
      postResponseScript: 'oh.test("body ok", () => true)',
    });
    await holdTheCollection();

    const report = await runTarget({ kind: 'collection', ref: 'My Requests', bail: true });

    expect(report.items.map((item) => item.status)).toEqual(['error', 'skipped']);
    expect(report.totals).toEqual({ items: 2, passed: 0, failed: 0, skipped: 1, errors: 1 });
    expect(hits).toEqual(['/ok?first']);
  });

  it('says the hold over a send that failed too: a status no assertion judged, and a send that was refused', async () => {
    installFakeScriptRuntime();
    await saveRequest({
      name: 'Boom',
      url: `http://127.0.0.1:${port}/boom`,
      postResponseScript: 'oh.test("body ok", () => true)',
    });
    await saveRequest({
      name: 'Refused',
      url: `http://127.0.0.1:${await aClosedPort()}/refused`,
      postResponseScript: 'oh.test("body ok", () => true)',
    });
    await holdTheCollection();

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.items.map((item) => item.name)).toEqual(['Boom', 'Refused']);
    expect(report.items[0]).toMatchObject({ status: 'error', httpStatus: 500, error: heldLine('1 script not run') });
    expect(report.items[1]).toMatchObject({ status: 'error', error: heldLine('1 script not run') });
    expect(report.items[1].httpStatus).toBeUndefined();
    expect(report.totals).toEqual({ items: 2, passed: 0, failed: 0, skipped: 0, errors: 2 });
  });

  it('runs the same collection’s scripts once it is trusted, and passes', async () => {
    installFakeScriptRuntime();
    await saveRequest({
      name: 'Asserted',
      url: `http://127.0.0.1:${port}/ok?asserted`,
      postResponseScript: 'oh.test("body ok", () => true)',
    });
    const collectionUid = await holdTheCollection();
    await trustCollection(wsId, collectionUid);

    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });

    expect(report.ok).toBe(true);
    expect(report.items[0].status).toBe('passed');
    expect(report.items[0].assertions).toEqual([{ name: 'body ok', passed: true, message: 'expected ok body' }]);
    expect(report.totals).toEqual({ items: 1, passed: 1, failed: 0, skipped: 0 });
  });

  it('tells a held row on the progress seat and at the loop’s end as an error', async () => {
    installFakeScriptRuntime();
    await saveRequest({
      name: 'Asserted',
      url: `http://127.0.0.1:${port}/ok?asserted`,
      postResponseScript: 'oh.test("body ok", () => true)',
    });
    await holdTheCollection();
    const frames: Array<{ progress: number; total?: number; message?: string }> = [];
    const tool = tools.get('runs_execute');
    if (!tool) throw new Error('missing tool runs_execute');

    await tool.handler(
      { workspaceId: wsId, kind: 'collection', ref: 'My Requests' },
      { ...CTX, progress: (update) => frames.push(update) },
    );

    expect(frames[1].message).toMatch(
      /^\[1\/1\] ERR GET http:\/\/127\.0\.0\.1:\d+\/ok\?asserted \(\d+ms\) — This device has not trusted this request yet: 1 script not run\./,
    );

    const events: SuiteRunEvent[] = [];
    await runRequestSuite({
      workspaceId: wsId,
      environmentId: null,
      requests: resolveSuitePlan(wsId, 'collection', 'My Requests').requests,
      bail: false,
      onEvent: (event) => events.push(event),
    });
    expect(events[events.length - 1]).toEqual({ type: 'end', passed: 0, failed: 0, skipped: 0, errors: 1 });
  });
});

// ── H6: progress events ─────────────────────────────────────────────

describe('runs_execute progress (H6)', () => {
  it('narrates the real loop — begin, start/settle pairs, end — while the buffered report stays the contract', async () => {
    await saveRequest({ name: 'Alpha', url: `http://127.0.0.1:${port}/ok?alpha` });
    await saveRequest({ name: 'Bravo', url: `http://127.0.0.1:${port}/ok?bravo` });
    const plan = resolveSuitePlan(wsId, 'collection', 'My Requests');
    const events: SuiteRunEvent[] = [];

    const result = await runRequestSuite({
      workspaceId: wsId,
      environmentId: null,
      requests: plan.requests,
      bail: false,
      onEvent: (event) => events.push(event),
    });

    expect(events[0]).toEqual({ type: 'begin', total: 2 });
    expect(events[events.length - 1]).toEqual({ type: 'end', passed: 2, failed: 0, skipped: 0 });
    expect(events.slice(1, -1).map((event) => event.type)).toEqual([
      'item-start',
      'item-settle',
      'item-start',
      'item-settle',
    ]);
    const settles = events.filter((event): event is Extract<SuiteRunEvent, { type: 'item-settle' }> => {
      return event.type === 'item-settle';
    });
    expect(settles.map((event) => event.index)).toEqual([0, 1]);
    // The settled items ARE the report rows — streaming narrates the
    // same objects the buffered contract returns.
    expect(result.items).toEqual(settles.map((event) => event.item));
  });

  it('bail: skipped items settle without starting, and end still fires with the counts', async () => {
    await saveRequest({ name: 'Alpha', url: `http://127.0.0.1:${port}/ok?alpha` });
    await seedFolderWithRequest('First', 'Boom', `http://127.0.0.1:${port}/boom`);
    await saveRequest({ name: 'Bravo', url: `http://127.0.0.1:${port}/ok?bravo` });
    const plan = resolveSuitePlan(wsId, 'collection', 'My Requests');
    const events: SuiteRunEvent[] = [];

    await runRequestSuite({
      workspaceId: wsId,
      environmentId: null,
      requests: plan.requests,
      bail: true,
      onEvent: (event) => events.push(event),
    });

    expect(events.map((event) => event.type)).toEqual([
      'begin',
      'item-start',
      'item-settle',
      'item-start',
      'item-settle',
      'item-settle',
      'end',
    ]);
    expect(events[events.length - 1]).toEqual({ type: 'end', passed: 1, failed: 1, skipped: 1 });
  });

  it('bridges runner events onto the per-call progress seat as counters plus compact lines', async () => {
    await saveRequest({ name: 'Alpha', url: `http://127.0.0.1:${port}/ok?alpha` });
    await seedFolderWithRequest('First', 'Boom', `http://127.0.0.1:${port}/boom`);
    await saveRequest({ name: 'Bravo', url: `http://127.0.0.1:${port}/ok?bravo` });
    const frames: Array<{ progress: number; total?: number; message?: string }> = [];
    const tool = tools.get('runs_execute');
    if (!tool) throw new Error('missing tool runs_execute');

    const report = (await tool.handler(
      { workspaceId: wsId, kind: 'collection', ref: 'My Requests', bail: true },
      { ...CTX, progress: (update) => frames.push(update) },
    )) as unknown as ReportShape;

    expect(frames).toHaveLength(4);
    expect(frames[0]).toEqual({ progress: 0, total: 3, message: 'running My Requests: 3 items' });
    expect(frames[1].progress).toBe(1);
    expect(frames[1].message).toMatch(/^\[1\/3\] PASS GET http:\/\/127\.0\.0\.1:\d+\/ok\?alpha \(\d+ms\)/);
    expect(frames[2].progress).toBe(2);
    expect(frames[2].message).toMatch(/^\[2\/3\] FAIL GET http:\/\/127\.0\.0\.1:\d+\/boom \(\d+ms\) — HTTP 500/);
    expect(frames[3].progress).toBe(3);
    expect(frames[3].message).toMatch(/^\[3\/3\] SKIP GET http:\/\/127\.0\.0\.1:\d+\/ok\?bravo$/);
    // The buffered report is untouched by the streaming seat.
    expect(report.totals).toEqual({ items: 3, passed: 1, failed: 1, skipped: 1 });
  });

  it('passes no runner hook when the call carries no progress seat', async () => {
    await saveRequest({ name: 'Alpha', url: `http://127.0.0.1:${port}/ok?alpha` });
    const report = await runTarget({ kind: 'collection', ref: 'My Requests' });
    expect(report.totals).toEqual({ items: 1, passed: 1, failed: 0, skipped: 0 });
  });
});

// ── Workflow kind ───────────────────────────────────────────────────

async function saveWorkflow(): Promise<string> {
  const { uid: requestUid } = await saveRequest({ name: 'Source', url: `http://127.0.0.1:${port}/ok` });
  const result = (await call('workflows_save', {
    workflow: {
      name: 'Token chain',
      published: true,
      steps: [
        { id: 's1', requestUid, captures: [] },
        { id: 's2', requestUid, captures: [], dependsOn: ['s1'] },
      ],
    },
  })) as { workflow: { uid: string } };
  return result.workflow.uid;
}

describe('runs_execute workflow', () => {
  it('reshapes a successful run as per-step passed/skipped items', async () => {
    const uid = await saveWorkflow();
    workflowOutcome = { ok: true, skippedStepIds: ['s2'] };

    const report = await runTarget({ kind: 'workflow', ref: 'Token chain' });

    expect(report.ok).toBe(true);
    expect(report.target).toMatchObject({ kind: 'workflow', uid });
    expect(report.items.map((item) => [item.name, item.status])).toEqual([
      ['s1', 'passed'],
      ['s2', 'skipped'],
    ]);
  });

  it('marks the failing step failed and the rest skipped — the atomic discard made visible', async () => {
    await saveWorkflow();
    workflowOutcome = { ok: false, failedStepId: 's1', failedPhase: 'fetch', message: 'boom' };

    const report = await runTarget({ kind: 'workflow', ref: 'Token chain' });

    expect(report.ok).toBe(false);
    expect(report.items.map((item) => [item.name, item.status])).toEqual([
      ['s1', 'failed'],
      ['s2', 'skipped'],
    ]);
    expect(report.items[0].error).toBe('fetch: boom');
    expect(report.totals.failed).toBe(1);
  });

  it('tells a stopped run at the report’s head, its rows as after a failure', async () => {
    await saveWorkflow();
    workflowOutcome = { ok: false, stopped: true, stoppedStepId: null };

    const report = await runTarget({ kind: 'workflow', ref: 'Token chain' });

    expect(report).toMatchObject({
      ok: false,
      stopped: true,
      stoppedStepId: null,
      message: 'The run was stopped between two steps. Nothing was written.',
      totals: { items: 2, passed: 0, failed: 0, skipped: 2 },
    });
    expect(report.items.map((item) => [item.name, item.status])).toEqual([
      ['s1', 'skipped'],
      ['s2', 'skipped'],
    ]);
  });

  it('hands the runner the caller’s own signal, and none where the call carries none', async () => {
    await saveWorkflow();
    const tool = tools.get('runs_execute');
    if (!tool) throw new Error('missing runs_execute');
    const caller = new AbortController();
    const args = { workspaceId: wsId, kind: 'workflow', ref: 'Token chain' };

    await tool.handler(args, { ...CTX, signal: caller.signal });
    await tool.handler(args, CTX);

    expect(workflowAsks.at(-2)?.cancel).toBe(caller.signal);
    expect('cancel' in (workflowAsks.at(-1) ?? {})).toBe(false);
  });

  it('errors on an unknown workflow ref', async () => {
    await expect(runTarget({ kind: 'workflow', ref: 'ghost' })).rejects.toThrow(/see workflows_list/);
  });

  it('runs nothing while the workflow’s row holds a server’s wait still ahead: the time left, every step skipped', async () => {
    const uid = await saveWorkflow();
    await recordRefreshError(
      {
        workflowUid: uid,
        environmentId: null,
        message: 'The server asked to wait 12 min before another call.',
        failedStepId: 's1',
        extractorOk: true,
        serverWaitUntil: Date.now() + 720_000,
      },
      wsId,
    );
    workflowOutcome = { ok: true, skippedStepIds: [] };

    const report = await call('runs_execute', { kind: 'workflow', ref: 'Token chain' });

    expect(report).toMatchObject({
      ok: false,
      refused: true,
      message: 'The server asked this workflow to wait. 12 min left.',
      items: [
        { name: 's1', status: 'skipped' },
        { name: 's2', status: 'skipped' },
      ],
      totals: { items: 2, passed: 0, failed: 0, skipped: 2 },
    });
  });
});

// ── A workflow with session steps ───────────────────────────────────

/** A session-step workflow as a peer's arrives — the save tool does not author one yet. */
async function receiveSessionWorkflow(extraSteps: LiveWorkflow['steps'] = []): Promise<void> {
  const { uid: requestUid } = await saveRequest({ name: 'Reboot dev-1', url: `http://127.0.0.1:${port}/ok` });
  const workflow: LiveWorkflow = {
    schemaVersion: 5,
    uid: 'wfdevice',
    path: 'live-workflows/device-wfdevice',
    name: 'Device',
    steps: [
      { uid: 'stplistn', id: 'probe', action: 'listen', sessionRequestUid: 'mqttprob', timeoutMs: 5_000, captures: [] },
      { uid: 'stpreboo', id: 'reboot', requestUid, captures: [] },
      {
        uid: 'stpexpct',
        id: 'status',
        action: 'expect',
        on: 'probe',
        after: 'reboot',
        address: 'devices/dev-1/status',
        match: [],
        timeoutMs: 5_000,
        captures: [],
      },
      ...extraSteps,
    ],
    refresh: { kind: 'manual' },
    enabled: true,
    published: true,
  };
  await applyMcpMutation(buildAddLiveWorkflowBatch(workflow, mintMcpContext(wsId, CTX)), CTX);
}

describe('runs_execute workflow — session steps', () => {
  it('gives a listen, a send or an expect its action on its row, and a call none', async () => {
    await receiveSessionWorkflow();
    workflowOutcome = { ok: true, skippedStepIds: [] };

    const report = await call('runs_execute', { kind: 'workflow', ref: 'Device' });

    expect(report.items).toEqual([
      { kind: 'step', uid: 'stplistn', name: 'probe', action: 'listen', status: 'passed' },
      { kind: 'step', uid: 'stpreboo', name: 'reboot', status: 'passed' },
      { kind: 'step', uid: 'stpexpct', name: 'status', action: 'expect', status: 'passed' },
    ]);
  });

  it('fails the step that failed by its phase and sentence', async () => {
    await receiveSessionWorkflow();
    workflowOutcome = {
      ok: false,
      failedStepId: 'status',
      failedPhase: 'expect',
      message: 'No message on devices/dev-1/status matched within 5 s of "reboot" starting.',
    };

    const report = await call('runs_execute', { kind: 'workflow', ref: 'Device' });

    expect(report.items).toEqual([
      { kind: 'step', uid: 'stplistn', name: 'probe', action: 'listen', status: 'skipped' },
      { kind: 'step', uid: 'stpreboo', name: 'reboot', status: 'skipped' },
      {
        kind: 'step',
        uid: 'stpexpct',
        name: 'status',
        action: 'expect',
        status: 'failed',
        error: 'expect: No message on devices/dev-1/status matched within 5 s of "reboot" starting.',
      },
    ]);
    expect(report.totals).toEqual({ items: 3, passed: 0, failed: 1, skipped: 2 });
  });

  it('says who answered a passed call and listen where another host did, and nothing on a step it names none for', async () => {
    await receiveSessionWorkflow();
    const server = { kind: 'backend' as const, name: 'Acme' };
    workflowOutcome = { ok: true, skippedStepIds: [], stepExecutedOn: { probe: server, reboot: server } };

    const report = await call('runs_execute', { kind: 'workflow', ref: 'Device' });

    expect(report.items).toEqual([
      { kind: 'step', uid: 'stplistn', name: 'probe', action: 'listen', status: 'passed', executedOn: server },
      { kind: 'step', uid: 'stpreboo', name: 'reboot', status: 'passed', executedOn: server },
      { kind: 'step', uid: 'stpexpct', name: 'status', action: 'expect', status: 'passed' },
    ]);
  });

  it('says it on the step that failed alone — a skipped row says nothing of a host', async () => {
    await receiveSessionWorkflow();
    const server = { kind: 'backend' as const, name: 'Acme' };
    workflowOutcome = {
      ok: false,
      failedStepId: 'reboot',
      failedPhase: 'fetch',
      message: 'Connection refused by 127.0.0.1.',
      stepExecutedOn: { probe: server, reboot: server },
    };

    const report = await call('runs_execute', { kind: 'workflow', ref: 'Device' });

    expect(report.items).toEqual([
      { kind: 'step', uid: 'stplistn', name: 'probe', action: 'listen', status: 'skipped' },
      {
        kind: 'step',
        uid: 'stpreboo',
        name: 'reboot',
        status: 'failed',
        error: 'fetch: Connection refused by 127.0.0.1.',
        executedOn: server,
      },
      { kind: 'step', uid: 'stpexpct', name: 'status', action: 'expect', status: 'skipped' },
    ]);
  });

  it('reports the step this host’s check refused as an error with the check’s sentence, the rest skipped', async () => {
    await receiveSessionWorkflow();
    const sentence = 'Step "probe" names a session request that is not an MQTT request in this workspace.';
    workflowOutcome = { ok: false, failedStepId: 'probe', failedPhase: 'unsupported', message: sentence };

    const report = await call('runs_execute', { kind: 'workflow', ref: 'Device' });

    expect(report.items).toEqual([
      { kind: 'step', uid: 'stplistn', name: 'probe', action: 'listen', status: 'error', error: sentence },
      { kind: 'step', uid: 'stpreboo', name: 'reboot', status: 'skipped' },
      { kind: 'step', uid: 'stpexpct', name: 'status', action: 'expect', status: 'skipped' },
    ]);
    expect(report.totals).toEqual({ items: 3, passed: 0, failed: 0, skipped: 2, errors: 1 });
  });

  it('beside a step of an action no build knows, a session step is skipped — never said to need a newer version', async () => {
    await receiveSessionWorkflow([{ uid: 'stpwatch', id: 'guard', action: 'watch' }]);
    const sentence = 'Step "guard" needs a newer version of OpenHeaders (action "watch").';
    workflowOutcome = { ok: false, failedStepId: 'guard', failedPhase: 'unsupported', message: sentence };

    const report = await call('runs_execute', { kind: 'workflow', ref: 'Device' });

    expect(report.items).toEqual([
      { kind: 'step', uid: 'stplistn', name: 'probe', action: 'listen', status: 'skipped' },
      { kind: 'step', uid: 'stpreboo', name: 'reboot', status: 'skipped' },
      { kind: 'step', uid: 'stpexpct', name: 'status', action: 'expect', status: 'skipped' },
      { kind: 'step', uid: 'stpwatch', name: 'guard', status: 'error', error: sentence },
    ]);
  });
});
