/**
 * The mock command table — group/verb lookup, positional/flag →
 * tool-arg mapping, the mock name → uid resolver, the in-band outcome
 * classification (a mock that did not start → exit 1 class), the human
 * lines, and each command driven through the one call it makes.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { runToolCommand } from '../../src/commands';
import type { Connection } from '../../src/connection';
import { EXIT_OPERATION_FAILED, exitCodeFor, OperationFailedError, UsageError } from '../../src/exit-codes';
import { formatMockCall, formatMockCalls, formatMockStart, formatMockStop, formatMocks } from '../../src/format';
import { findMockCommand, MOCK_COMMANDS } from '../../src/mock-commands';
import { resolveMockTarget } from '../../src/resolvers';

const CONN: Connection = { daemonUrl: 'http://127.0.0.1:8137', token: 'oh_secret' };
const CONNECTION_ARGS = ['--daemon', CONN.daemonUrl, '--token', 'oh_secret'];

function spec(verb: string) {
  const match = findMockCommand('mock', verb);
  if (!match) throw new Error(`missing mock command: ${verb}`);
  return match;
}

function toolResult(payload: unknown): Response {
  return Response.json({
    jsonrpc: '2.0',
    id: 1,
    result: { content: [{ type: 'text', text: JSON.stringify(payload) }] },
  });
}

interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

/** A daemon that answers each tool by name; the calls it took, in order. */
function aDaemonThatAnswers(answers: Record<string, unknown>): ToolCall[] {
  const calls: ToolCall[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      const { params } = JSON.parse(init.body as string) as { params: ToolCall };
      calls.push(params);
      return Promise.resolve(toolResult(answers[params.name]));
    }),
  );
  return calls;
}

const TWO_MOCKS = {
  mocks: [
    { uid: 'm-1', name: 'orders', saved: true, running: null },
    { uid: 'm-2', name: 'notes', saved: true, running: null },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('findMockCommand', () => {
  it('matches the five verbs, each onto its own tool', () => {
    expect(MOCK_COMMANDS.map((entry) => [entry.verb, entry.tool])).toEqual([
      ['list', 'mocks_list'],
      ['start', 'mocks_start'],
      ['stop', 'mocks_stop'],
      ['calls', 'mocks_calls'],
      ['call', 'mocks_call_get'],
    ]);
  });

  it('rejects other groups and unknown verbs', () => {
    expect(findMockCommand('mock', 'update')).toBeUndefined();
    expect(findMockCommand('request', 'start')).toBeUndefined();
    expect(findMockCommand(undefined, undefined)).toBeUndefined();
  });
});

describe('mock list args', () => {
  it('takes nothing, and refuses a stray word', () => {
    expect(spec('list').buildArgs([], {})).toEqual({});
    expect(() => spec('list').buildArgs(['orders'], {})).toThrow(UsageError);
  });
});

describe('mock start args', () => {
  const start = spec('start');

  it('maps the target, --env onto environmentId and --port onto a number', () => {
    expect(start.buildArgs(['orders'], {})).toEqual({ uid: 'orders' });
    expect(start.buildArgs(['orders'], { env: 'staging', port: '9090' })).toEqual({
      uid: 'orders',
      environmentId: 'staging',
      port: 9090,
    });
    expect(start.buildArgs(['orders'], { port: '0' })).toEqual({ uid: 'orders', port: 0 });
  });

  it('has no word for other devices: a Start from here answers the daemon host alone', () => {
    expect(Object.keys(start.extraOptions ?? {})).toEqual(['env', 'port']);
  });

  it('rejects a missing target, extra positionals and a port that is none', () => {
    expect(() => start.buildArgs([], {})).toThrow(UsageError);
    expect(() => start.buildArgs(['a', 'b'], {})).toThrow(UsageError);
    expect(() => start.buildArgs(['orders'], { port: 'http' })).toThrow('--port must be a whole number, 0 or more');
    expect(() => start.buildArgs(['orders'], { port: '80.5' })).toThrow(UsageError);
    expect(() => start.buildArgs(['orders'], { port: '70000' })).toThrow('--port must be at most 65535');
  });

  it('classifies started: false as an operation failure carrying the tool’s sentence', () => {
    expect(start.checkFailure?.({ started: false, reason: 'no-place', message: 'this host runs no mocks' })).toBe(
      'not started — this host runs no mocks',
    );
    expect(start.checkFailure?.({ started: true })).toBeUndefined();
  });
});

describe('mock stop args', () => {
  const stop = spec('stop');

  it('maps the target and rejects a missing one', () => {
    expect(stop.buildArgs(['orders'], {})).toEqual({ uid: 'orders' });
    expect(() => stop.buildArgs([], {})).toThrow(UsageError);
  });

  it('a mock that does not run is no failure; a host that runs none is', () => {
    expect(stop.checkFailure?.({ stopped: true })).toBeUndefined();
    expect(stop.checkFailure?.({ stopped: false, reason: 'not-running', message: 'x' })).toBeUndefined();
    expect(stop.checkFailure?.({ stopped: false, reason: 'no-place', message: 'this host runs no mocks' })).toBe(
      'not stopped — this host runs no mocks',
    );
  });
});

describe('mock calls args', () => {
  const calls = spec('calls');

  it('maps each flag onto the tool’s own filter', () => {
    expect(
      calls.buildArgs(['orders'], {
        method: 'post',
        status: '4xx',
        path: '/orders',
        after: '12',
        limit: '20',
        offset: '40',
      }),
    ).toEqual({
      uid: 'orders',
      method: 'post',
      statusClass: '4xx',
      pathContains: '/orders',
      afterSeq: 12,
      limit: 20,
      offset: 40,
    });
    expect(calls.buildArgs(['orders'], {})).toEqual({ uid: 'orders' });
  });

  it('rejects a number that is none', () => {
    expect(() => calls.buildArgs(['orders'], { after: 'last' })).toThrow('--after must be a whole number, 0 or more');
    expect(() => calls.buildArgs(['orders'], { limit: '0' })).toThrow('--limit must be a whole number, 1 or more');
    expect(() => calls.buildArgs([], {})).toThrow(UsageError);
  });
});

describe('mock call args', () => {
  const call = spec('call');

  it('maps the target and the call’s number, masked unless --unmasked', () => {
    expect(call.buildArgs(['orders', '7'], {})).toEqual({ uid: 'orders', seq: 7 });
    expect(call.buildArgs(['orders', '7'], { unmasked: true })).toEqual({ uid: 'orders', seq: 7, unmasked: true });
  });

  it('rejects a missing number, a number that is none and extra positionals', () => {
    expect(() => call.buildArgs(['orders'], {})).toThrow(UsageError);
    expect(() => call.buildArgs(['orders', '0'], {})).toThrow(UsageError);
    expect(() => call.buildArgs(['orders', 'last'], {})).toThrow(UsageError);
    expect(() => call.buildArgs(['orders', '7', '8'], {})).toThrow(UsageError);
  });
});

describe('the human lines', () => {
  it('a list says which mocks run on the daemon host, where, and what each count counts', () => {
    expect(
      formatMocks({
        workspaceId: 'ws-1',
        runsMocksHere: true,
        mocks: [
          {
            uid: 'm-1',
            name: 'orders',
            saved: true,
            port: 8141,
            routeCount: 3,
            running: { addresses: ['127.0.0.1', '::1'], port: 8141, startedAt: 1, callsSinceStart: 12 },
          },
          { uid: 'm-2', name: 'notes', saved: true, port: 8142, routeCount: 2, running: null },
          {
            uid: 'm-3',
            name: 'gone',
            saved: false,
            running: {
              address: 'https://mocks.openheaders.io/gone-7f3k9q2m',
              addresses: [],
              port: 8139,
              startedAt: 1,
              callsSinceStart: 0,
            },
          },
        ],
      }),
    ).toEqual([
      'on   m-1  orders  http://127.0.0.1:8141  12 call(s) since it started',
      'off  m-2  notes  port 8142  2 route(s)',
      'on   m-3  gone  https://mocks.openheaders.io/gone-7f3k9q2m  0 call(s) since it started  (no longer saved)',
      '2 running on the daemon host · 1 not running · workspace ws-1',
    ]);
  });

  it('a list on a host that runs no mocks says why', () => {
    const lines = formatMocks({
      workspaceId: 'ws-1',
      runsMocksHere: false,
      whyNot: 'this host runs no mocks',
      mocks: [],
    });

    expect(lines).toEqual(['0 running on the daemon host · 0 not running · workspace ws-1', 'this host runs no mocks']);
  });

  it('a Start says where the mock answers: a server’s whole address, a computer’s port', () => {
    const mock = { uid: 'm-1', name: 'orders' };

    expect(
      formatMockStart({ workspaceId: 'ws-1', mock, restarted: false, addresses: ['127.0.0.1'], port: 8141 }),
    ).toEqual(['mock orders (m-1) → started at http://127.0.0.1:8141 · workspace ws-1']);
    expect(
      formatMockStart({
        workspaceId: 'ws-1',
        mock,
        restarted: true,
        address: 'https://mocks.openheaders.io/orders-7f3k9q2m',
        addresses: [],
        port: 8139,
      }),
    ).toEqual(['mock orders (m-1) → started again at https://mocks.openheaders.io/orders-7f3k9q2m · workspace ws-1']);
  });

  it('a Stop says it stopped, or that the mock does not run on the daemon host', () => {
    expect(formatMockStop({ workspaceId: 'ws-1', mock: { uid: 'm-1', name: 'orders' }, stopped: true })).toEqual([
      'mock orders (m-1) → stopped · workspace ws-1',
    ]);
    expect(formatMockStop({ workspaceId: 'ws-1', mock: { uid: 'm-9' }, stopped: false })).toEqual([
      'mock m-9 does not run on the daemon host · workspace ws-1',
    ]);
  });

  it('the calls are a row each, and their last line says what each number counts', () => {
    expect(
      formatMockCalls({
        workspaceId: 'ws-1',
        mock: { uid: 'm-1', name: 'orders' },
        running: true,
        callsSinceStart: 640,
        kept: 500,
        matched: 2,
        rows: [
          {
            seq: 639,
            at: Date.UTC(2026, 11, 29, 9, 30, 0),
            method: 'GET',
            path: '/orders/7',
            status: 200,
            routeUid: 'r-1',
            route: 'GET /orders/:id',
            answer: 'An order',
          },
          {
            seq: 640,
            at: Date.UTC(2026, 11, 29, 9, 30, 1),
            method: 'DELETE',
            path: '/nowhere',
            status: 404,
            routeUid: null,
          },
        ],
      }),
    ).toEqual([
      '#639  2026-12-29T09:30:00.000Z  GET     /orders/7  200  GET /orders/:id → An order',
      '#640  2026-12-29T09:30:01.000Z  DELETE  /nowhere  404  no route matched',
      '2 shown · 2 pass the filters · 500 kept of 640 call(s) since it started · mock orders (m-1) runs on the daemon host · workspace ws-1',
    ]);
  });

  it('one call opened is printed whole', () => {
    const opened = { projection: 'masked', call: { seq: 7 }, bodiesUnavailable: 'a masked read carries no bodies' };

    expect(formatMockCall(opened)).toEqual([JSON.stringify(opened, null, 2)]);
  });
});

describe('the mock name resolver', () => {
  it('resolves a unique name to its uid, and keeps a uid as it is', async () => {
    aDaemonThatAnswers({ mocks_list: TWO_MOCKS });

    expect(await resolveMockTarget({ uid: 'notes' }, CONN)).toEqual({ uid: 'm-2' });
    expect(await resolveMockTarget({ uid: 'm-1' }, CONN)).toEqual({ uid: 'm-1' });
  });

  it('finds a mock that still runs on the daemon host after it was deleted', async () => {
    aDaemonThatAnswers({ mocks_list: { mocks: [{ uid: 'm-3', name: 'gone', saved: false, running: {} }] } });

    expect(await resolveMockTarget({ uid: 'gone' }, CONN)).toEqual({ uid: 'm-3' });
  });

  it('a name two mocks share is a usage error naming their uids; a miss fails plainly', async () => {
    aDaemonThatAnswers({
      mocks_list: {
        mocks: [
          { uid: 'm-1', name: 'orders' },
          { uid: 'm-4', name: 'orders' },
        ],
      },
    });

    await expect(resolveMockTarget({ uid: 'orders' }, CONN)).rejects.toThrow(
      "mock name 'orders' is ambiguous — use a uid: m-1, m-4",
    );
    await expect(resolveMockTarget({ uid: 'ghost' }, CONN)).rejects.toThrow("no mock named 'ghost' — see oh mock list");
  });
});

describe('a mock command through the daemon', () => {
  it('oh mock start resolves the environment and the mock by name, then makes its one call', async () => {
    const calls = aDaemonThatAnswers({
      environments_list: { environments: [{ uid: 'e-1', name: 'staging' }] },
      mocks_list: TWO_MOCKS,
      mocks_start: {
        workspaceId: 'ws-1',
        mock: { uid: 'm-1', name: 'orders' },
        started: true,
        restarted: false,
        addresses: ['127.0.0.1'],
        port: 9090,
      },
    });

    const lines = await runToolCommand(spec('start'), [
      'mock',
      'start',
      'orders',
      '--env',
      'staging',
      '--port',
      '9090',
      '--workspace',
      'ws-1',
      ...CONNECTION_ARGS,
    ]);

    expect(calls.map((call) => call.name)).toEqual(['environments_list', 'mocks_list', 'mocks_start']);
    expect(calls[2].arguments).toEqual({ workspaceId: 'ws-1', uid: 'm-1', environmentId: 'e-1', port: 9090 });
    expect(lines).toEqual(['mock orders (m-1) → started at http://127.0.0.1:9090 · workspace ws-1']);
  });

  it('a mock that did not start ends as an operation failure, its --json payload kept for stdout', async () => {
    const refused = {
      workspaceId: 'ws-1',
      mock: { uid: 'm-1', name: 'orders' },
      started: false,
      reason: 'bind-refused',
      message: 'port 8141 is in use by another program — pass port to start on another one this once',
    };
    aDaemonThatAnswers({ mocks_list: TWO_MOCKS, mocks_start: refused });

    const err = await runToolCommand(spec('start'), ['mock', 'start', 'orders', '--json', ...CONNECTION_ARGS]).catch(
      (thrown: unknown) => thrown,
    );

    expect(err).toBeInstanceOf(OperationFailedError);
    expect((err as OperationFailedError).message).toBe(`not started — ${refused.message}`);
    expect((err as OperationFailedError).stdout).toEqual([JSON.stringify(refused)]);
    expect(exitCodeFor(err)).toBe(EXIT_OPERATION_FAILED);
  });

  it('oh mock list names no workspace unless told: the daemon host’s active one answers', async () => {
    const calls = aDaemonThatAnswers({ mocks_list: { workspaceId: 'ws-active', runsMocksHere: true, mocks: [] } });

    const lines = await runToolCommand(spec('list'), ['mock', 'list', ...CONNECTION_ARGS]);

    expect(calls).toEqual([{ name: 'mocks_list', arguments: {} }]);
    expect(lines).toEqual(['0 running on the daemon host · 0 not running · workspace ws-active']);
  });

  it('oh mock call asks for the call as it came only with --unmasked', async () => {
    const calls = aDaemonThatAnswers({ mocks_list: TWO_MOCKS, mocks_call_get: { projection: 'unmasked' } });

    await runToolCommand(spec('call'), ['mock', 'call', 'notes', '7', '--unmasked', ...CONNECTION_ARGS]);
    await runToolCommand(spec('call'), ['mock', 'call', 'notes', '7', ...CONNECTION_ARGS]);

    const opened = calls.filter((call) => call.name === 'mocks_call_get').map((call) => call.arguments);
    expect(opened).toEqual([
      { uid: 'm-2', seq: 7, unmasked: true },
      { uid: 'm-2', seq: 7 },
    ]);
  });
});
