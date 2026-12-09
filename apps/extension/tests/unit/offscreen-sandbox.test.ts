/**
 * What a request's script reads and does on this host, in the room it
 * runs in — the engine's room (`@openheaders/script-room`), which the
 * sandbox page's workers serve: a session's `oh.session` across its
 * hooks, the request mutations a script leaves, `oh.require` over the
 * workspace's packages, and what `oh.sendRequest` hands the host.
 *
 * The room is opened on the test's own thread: the frame and the worker
 * a browser puts around it are the room unit's and the built
 * extension's to hold. The test plays the host: it answers each `oh.*`
 * call a run makes and reads the run's result.
 */

import type {
  RequestSnapshot,
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptPackageModule,
} from '@openheaders/core/scripts';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { runOneShot } from '@openheaders/script-room/one-shot-run';
import { type RunHost, sessionRuns } from '@openheaders/script-room/session-runs';
import { afterEach, describe, expect, it } from 'vitest';

const BASE_REQUEST: RequestSnapshot = {
  method: 'GET',
  url: 'https://api.openheaders.io/v1/ping',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' },
};

let nextExecution = 0;

/** What the run under way asked of its host, and what answers it. */
let hostRequests: ScriptHostRequest[] = [];
let answerHostRequest: (req: ScriptHostRequest) => unknown = () => null;

/** Faults a room told its host of: none, in every case here. */
const faults: string[] = [];

const host: RunHost = {
  async answer(request) {
    hostRequests.push(request);
    return { executionId: request.executionId, rpcId: request.rpcId, ok: true, value: answerHostRequest(request) };
  },
  limits: ROOM_LIMITS,
  noteFault: (detail) => faults.push(detail),
};

/** The live sessions' rooms: one a session, from its first hook to its end. */
const sessions = sessionRuns(host);

function endSession(sessionId: string): void {
  sessions.end(sessionId);
}

afterEach(() => {
  expect(faults).toEqual([]);
});

async function runInSandbox(
  source: string,
  onHostRequest: (req: ScriptHostRequest) => unknown,
  packages?: ScriptPackageModule[],
  sessionId?: string,
): Promise<{ result: ScriptExecutionResult; hostRequests: ScriptHostRequest[] }> {
  nextExecution += 1;
  const executionId = `exec-${nextExecution}`;
  hostRequests = [];
  answerHostRequest = onHostRequest;
  const result =
    sessionId === undefined
      ? await runOneShot({ executionId, kind: 'pre-request', source, request: BASE_REQUEST, packages }, host)
      : await sessions.run({
          executionId,
          kind: 'ws-on-message',
          source,
          packages,
          sessionId,
          hook: {
            kind: 'ws-on-message',
            message: { direction: 'down', text: 'hi', dataBase64: 'aGk=', binary: false, index: 0 },
          },
        });
  return { result, hostRequests };
}

describe('sandbox session context', () => {
  it('keeps oh.session across the hook calls of one session and drops it on session-end', async () => {
    await runInSandbox(`oh.session.count = (oh.session.count ?? 0) + 1;`, () => null, undefined, 'send-1');
    const second = await runInSandbox(
      `oh.session.count = (oh.session.count ?? 0) + 1; console.log('count', oh.session.count);`,
      () => null,
      undefined,
      'send-1',
    );
    expect(second.result.succeeded).toBe(true);
    expect(second.result.consoleLog.some((e) => e.args.join(' ') === 'count 2')).toBe(true);

    endSession('send-1');
    const after = await runInSandbox(`console.log('count', typeof oh.session.count);`, () => null, undefined, 'send-1');
    expect(after.result.consoleLog.some((e) => e.args.join(' ') === 'count undefined')).toBe(true);
    endSession('send-1');
  });

  it('exposes no oh.session to a one-shot execution', async () => {
    const { result } = await runInSandbox(`console.log('session', typeof oh.session);`, () => null);
    expect(result.consoleLog.some((e) => e.args.join(' ') === 'session undefined')).toBe(true);
  });
});

describe('sandbox request mutations', () => {
  it('reports no mutation when a later call reverts an earlier one', async () => {
    const { result } = await runInSandbox(
      `oh.setHeader('X-Api-Key', 'value');
       oh.removeHeader('X-Api-Key');`,
      () => null,
    );
    expect(result.succeeded).toBe(true);
    expect(result.mutation).toBeUndefined();
  });

  it('keeps the surviving change when only part of a mutation is reverted', async () => {
    const { result } = await runInSandbox(
      `oh.setQueryParam('page', '1');
       oh.setHeader('X-Api-Key', 'value');
       oh.removeHeader('X-Api-Key');`,
      () => null,
    );
    expect(result.succeeded).toBe(true);
    expect(result.mutation?.headers).toBeUndefined();
    expect(result.mutation?.params).toEqual([{ key: 'page', value: '1' }]);
  });
});

describe('sandbox oh.require', () => {
  const UTILS_PACKAGE: ScriptPackageModule = {
    name: 'utils',
    source: `console.log('utils evaluated');
function add(a, b) { return a + b; }
module.exports = { add };`,
  };

  it('loads a package and exposes its module.exports', async () => {
    const { result } = await runInSandbox(
      `const utils = oh.require('utils');
       console.log('sum', utils.add(2, 3));`,
      () => null,
      [UTILS_PACKAGE],
    );
    expect(result.succeeded).toBe(true);
    expect(result.consoleLog.some((e) => e.args.join(' ').includes('sum 5'))).toBe(true);
  });

  it('memoizes the package body within one execution', async () => {
    const { result } = await runInSandbox(
      `oh.require('utils');
       oh.require('utils');`,
      () => null,
      [UTILS_PACKAGE],
    );
    expect(result.succeeded).toBe(true);
    const evaluations = result.consoleLog.filter((e) => e.args.join(' ').includes('utils evaluated'));
    expect(evaluations).toHaveLength(1);
  });

  it('fails with the available package names when the name is unknown', async () => {
    const { result } = await runInSandbox(`oh.require('missing');`, () => null, [UTILS_PACKAGE]);
    expect(result.succeeded).toBe(false);
    expect(result.error?.message).toContain('"missing" not found');
    expect(result.error?.message).toContain('utils');
  });

  it('refuses oh.require inside a package body', async () => {
    const { result } = await runInSandbox(`oh.require('outer');`, () => null, [
      UTILS_PACKAGE,
      { name: 'outer', source: `module.exports = oh.require('utils');` },
    ]);
    expect(result.succeeded).toBe(false);
    expect(result.error?.message).toContain('not available inside packages');
  });

  it('lets package code drive the oh.* mutators against the live draft', async () => {
    const { result } = await runInSandbox(
      `const auth = oh.require('auth');
       auth.sign('token-123');`,
      () => null,
      [
        {
          name: 'auth',
          source: `module.exports = { sign(token) { oh.setHeader('Authorization', 'Bearer ' + token); } };`,
        },
      ],
    );
    expect(result.succeeded).toBe(true);
    expect(result.mutation?.headers).toEqual([{ key: 'Authorization', value: 'Bearer token-123' }]);
  });
});

describe('sandbox oh.sendRequest', () => {
  it('defaults omitted headers / params / body before crossing to the host', async () => {
    const { result, hostRequests } = await runInSandbox(
      `const r = await oh.sendRequest({ url: 'https://api.openheaders.io/v1/items', method: 'GET' });
       console.log('adhoc', r.status);`,
      () => ({
        status: 200,
        statusText: 'OK',
        url: 'https://api.openheaders.io/v1/items',
        headers: [],
        body: '',
        durationMs: 1,
      }),
    );
    expect(result.succeeded).toBe(true);
    expect(result.consoleLog.some((e) => e.args.join(' ').includes('adhoc 200'))).toBe(true);

    const send = hostRequests.find((r) => r.op === 'sendRequest');
    expect(send).toBeDefined();
    if (send?.op !== 'sendRequest') throw new Error('unreachable');
    expect(send.request).toMatchObject({
      method: 'GET',
      url: 'https://api.openheaders.io/v1/items',
      headers: [],
      params: [],
      body: { type: 'none' },
    });
  });

  it('passes explicit headers and body through unchanged', async () => {
    const { hostRequests } = await runInSandbox(
      `await oh.sendRequest({
         url: 'https://api.openheaders.io/v1/items',
         method: 'POST',
         headers: [{ key: 'Content-Type', value: 'application/json' }],
         body: { type: 'json', content: '{"name":"value"}' },
       });`,
      () => ({
        status: 200,
        statusText: 'OK',
        url: 'https://api.openheaders.io/v1/items',
        headers: [],
        body: '',
        durationMs: 1,
      }),
    );
    const send = hostRequests.find((r) => r.op === 'sendRequest');
    if (send?.op !== 'sendRequest') throw new Error('sendRequest host op not captured');
    expect(send.request.headers).toEqual([{ key: 'Content-Type', value: 'application/json' }]);
    expect(send.request.body).toEqual({ type: 'json', content: '{"name":"value"}' });
    expect(send.request.params).toEqual([]);
  });
});
