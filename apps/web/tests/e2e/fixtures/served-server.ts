/**
 * A built OpenHeaders Server on this machine that serves the built web
 * app, for a spec that needs a real back end behind its browser tabs:
 * spawned headless on loopback (the spec's own port) with a data dir of
 * its own, and the ways a spec speaks to it — its `/mcp` endpoint like an
 * agent client, and the operator's admin wire.
 *
 * The token ledger is seeded in `storage.json` before the first spawn —
 * the offline equivalent of `oh-daemon show-token`, since the headless
 * server has no admin surface to mint the first one.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. The server runs under the
 * repo's electron binary with ELECTRON_RUN_AS_NODE (the monorepo's
 * better-sqlite3 is compiled for Electron's ABI).
 */

import { type ChildProcess, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const DAEMON_MAIN = path.join(REPO_ROOT, 'apps/daemon/dist/main.js');
const WEB_DIST = path.join(REPO_ROOT, 'apps/web/dist');
// The repo's electron binary doubles as the server's Node runtime
// (better-sqlite3 ABI); resolve it from the package that declares it.
const electronBinary = createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))(
  'electron',
) as string;

export interface ServedServerOptions {
  /** The port the server binds — a spec's own, so suites never collide. */
  port: number;
  /** A short name for the spec: the data dir's prefix and the admin wire's node id. */
  label: string;
  /** The port the server's door for mocks listens on — a spec's own, where it starts a mock; absent, the server's default. */
  mocksPort?: number;
}

/** What the admin plane answers a call that names a person. */
export interface AdminAnswer {
  readonly ok: boolean;
  readonly error?: string;
  readonly userId?: string;
}

export interface ServedServer {
  /** Where the server answers, and the address a tab opens. */
  readonly origin: string;
  /** One MCP tool call that must succeed, with the seeded token; its parsed payload. */
  callTool(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>>;
  /**
   * The operator's admin plane over a real socket: HELLO with the seeded
   * token, one request frame per call, its `:response` awaited in order.
   */
  adminOverWire(calls: Array<Record<string, unknown>>): Promise<Array<Record<string, unknown>>>;
  /** One admin call that must succeed; its payload. */
  admin(call: Record<string, unknown>): Promise<AdminAnswer>;
  /** Stop, merge `values` into what the server stores, and start again on them. */
  restartWith(values: Record<string, unknown>): Promise<void>;
  /** Stop, and start again as an operator who set the public-links switch on or off would. */
  restartWithPublicLinks(on: boolean): Promise<void>;
  /** SIGTERM, and the exit awaited. */
  stop(): Promise<void>;
  /** Everything the server wrote to its output so far. */
  log(): string;
}

export async function startServedServer({ port, label, mocksPort }: ServedServerOptions): Promise<ServedServer> {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), `oh-served-${label}-`));
  const storagePath = path.join(dataDir, 'storage.json');
  const origin = `http://127.0.0.1:${port}`;

  // Offline admin bootstrap: a known secret, its hash on the ledger.
  const token = `oh_${randomBytes(32).toString('base64url')}`;
  await writeFile(
    storagePath,
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': { 'mcp.enabled': true, 'mcp.allowWrite': true },
        'oh.daemonAuthTokens': [
          {
            id: `${label}-e2e-token`,
            tokenHash: createHash('sha256').update(token).digest('hex'),
            label: `${label} e2e`,
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          },
        ],
      },
      secrets: {},
    }),
  );

  const output: string[] = [];
  let daemon: ChildProcess | undefined;
  let exited: Promise<void> = Promise.resolve();
  // The operator's public-links switch; null leaves the server at its own default.
  let publicLinks: boolean | null = null;

  const start = async (): Promise<void> => {
    const child = spawn(
      electronBinary,
      [
        DAEMON_MAIN,
        '--data-dir',
        dataDir,
        '--bind-address',
        '127.0.0.1',
        '--egress-allow-own-machine',
        '--bind-port',
        String(port),
        '--web-root',
        WEB_DIST,
      ],
      {
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: '1',
          ...(publicLinks === null ? {} : { OH_PUBLIC_WORKSPACES: publicLinks ? '1' : '0' }),
          ...(mocksPort === undefined ? {} : { OH_DAEMON_MOCKS_PORT: String(mocksPort) }),
        },
      },
    );
    for (const stream of [child.stdout, child.stderr]) {
      stream?.on('data', (chunk: Buffer) => output.push(chunk.toString()));
    }
    exited = new Promise((resolve) => child.once('exit', () => resolve()));
    daemon = child;
    await expect
      .poll(
        async () => {
          try {
            return (await fetch(`${origin}/healthz`)).status;
          } catch {
            return 0;
          }
        },
        { timeout: 20_000 },
      )
      .toBe(200);
  };

  const stop: ServedServer['stop'] = async () => {
    if (daemon && daemon.exitCode === null) {
      daemon.kill('SIGTERM');
      await exited;
    }
    daemon = undefined;
  };

  const callTool: ServedServer['callTool'] = async (name, args) => {
    const response = await fetch(`${origin}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    });
    expect(response.status).toBe(200);
    const json = (await response.json()) as { result: { isError?: boolean; content: Array<{ text: string }> } };
    expect(json.result.isError, json.result.content[0]?.text).toBeFalsy();
    return JSON.parse(json.result.content[0]?.text ?? '{}') as Record<string, unknown>;
  };

  const adminOverWire: ServedServer['adminOverWire'] = async (calls) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}`);
    const inbox = new Map<string, Array<Record<string, unknown>>>();
    const waiters = new Map<string, (frame: Record<string, unknown>) => void>();
    socket.addEventListener('message', (event) => {
      const frame = JSON.parse(String(event.data)) as Record<string, unknown> & { type: string };
      const waiter = waiters.get(frame.type);
      if (waiter) {
        waiters.delete(frame.type);
        waiter(frame);
        return;
      }
      const queue = inbox.get(frame.type) ?? [];
      queue.push(frame);
      inbox.set(frame.type, queue);
    });
    const awaitFrame = (type: string): Promise<Record<string, unknown>> => {
      const queued = inbox.get(type)?.shift();
      if (queued) return Promise.resolve(queued);
      return new Promise((resolve) => waiters.set(type, resolve));
    };
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve(), { once: true });
      socket.addEventListener('error', () => reject(new Error('admin wire failed to open')), { once: true });
    });
    const welcomePromise = awaitFrame('oh.sync.welcome');
    socket.send(
      JSON.stringify({
        type: 'oh.sync.hello',
        protocolVersion: 1,
        role: 'web',
        nodeId: `${label}-admin-wire`,
        workspaceId: `${label}-admin-wire`,
        agent: '@openheaders/web@e2e',
        authToken: token,
      }),
    );
    const welcome = (await welcomePromise) as { accepted?: boolean };
    expect(welcome.accepted).toBe(true);
    const responses: Array<Record<string, unknown>> = [];
    for (const call of calls) {
      const responsePromise = awaitFrame(`${String(call.type)}:response`);
      socket.send(JSON.stringify(call));
      responses.push(await responsePromise);
    }
    socket.close();
    return responses;
  };

  const admin: ServedServer['admin'] = async (call) => {
    const [answer] = await adminOverWire([call]);
    const payload = answer.payload as AdminAnswer;
    expect(payload.ok, payload.error).toBe(true);
    return payload;
  };

  const restartWith: ServedServer['restartWith'] = async (values) => {
    await stop();
    const envelope = JSON.parse(await readFile(storagePath, 'utf-8')) as { values: Record<string, unknown> };
    Object.assign(envelope.values, values);
    await writeFile(storagePath, JSON.stringify(envelope));
    await start();
  };

  const restartWithPublicLinks: ServedServer['restartWithPublicLinks'] = async (on) => {
    await stop();
    publicLinks = on;
    await start();
  };

  await start();
  return {
    origin,
    callTool,
    adminOverWire,
    admin,
    restartWith,
    restartWithPublicLinks,
    stop,
    log: () => output.join(''),
  };
}
