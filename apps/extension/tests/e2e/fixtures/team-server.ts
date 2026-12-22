/**
 * A built OpenHeaders Server on this machine, for a spec that needs a
 * real back end: spawned headless on a LAN bind (`0.0.0.0`, the spec's
 * own port) with a data dir of its own, and the ways a spec speaks to it
 * — its `/mcp` endpoint like an agent client, and the operator's admin
 * wire.
 *
 * The token ledger is seeded in `storage.json` before the spawn — the
 * offline equivalent of `oh-daemon show-token`, since the headless server
 * has no admin surface to mint the first one.
 *
 * Requires the build: `pnpm turbo build --filter=@openheaders/daemon`.
 * The server runs under the repo's electron binary with
 * ELECTRON_RUN_AS_NODE (the monorepo's better-sqlite3 is compiled for
 * Electron's ABI).
 */

import { type ChildProcess, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import path from 'node:path';
import { expect } from '@playwright/test';

const REPO_ROOT = path.resolve(__dirname, '../../../../..');
const DAEMON_MAIN = path.join(REPO_ROOT, 'apps/daemon/dist/main.js');
// The repo's electron binary doubles as the server's Node runtime
// (better-sqlite3 ABI); resolve it from the package that declares it.
const electronBinary = createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))(
  'electron',
) as string;

/** The ledger row of the token a spec's server is seeded with. */
export const BOOTSTRAP_TOKEN_ID = 'e2e-bootstrap-token';

/** First non-internal IPv4 — the honest LAN leg. Loopback fallback keeps
 * a spec green on airgapped machines (token admission is identical). */
export function lanIpv4(): string {
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family === 'IPv4' && !addr.internal) return addr.address;
    }
  }
  return '127.0.0.1';
}

export interface TeamServerOptions {
  /** The port the server binds — a spec's own, so suites never collide. */
  port: number;
  /** A short name for the spec: the data dir's prefix and the admin wire's node id. */
  label: string;
  /** The operator's public-links switch; a server starts with it off. */
  publicLinks?: boolean;
}

/** What the admin plane answers a call that names a person. */
export interface AdminAnswer {
  readonly ok: boolean;
  readonly error?: string;
  readonly userId?: string;
}

export interface TeamServer {
  readonly port: number;
  readonly dataDir: string;
  readonly mcpUrl: string;
  /** The seeded token, for a browser that joins as the operator's own. */
  readonly token: string;
  /** `host:port` on the machine's LAN address — one string, as an admin would say it. */
  readonly lanAddress: string;
  /** One JSON-RPC call to `/mcp`, with the seeded token unless `overrides` says otherwise. */
  rpc(
    method: string,
    params: Record<string, unknown>,
    overrides?: { token?: string; headers?: Record<string, string> },
  ): Promise<{ status: number; json: Record<string, unknown> }>;
  /** One MCP tool call that must succeed; its parsed payload. */
  callTool(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>>;
  /**
   * The operator's admin plane over a real socket: HELLO with the seeded
   * token, one request frame per call, its `:response` awaited in order.
   */
  adminOverWire(calls: Array<Record<string, unknown>>): Promise<Array<Record<string, unknown>>>;
  /** One admin call that must succeed; its payload. */
  admin(call: Record<string, unknown>): Promise<AdminAnswer>;
  /** SIGTERM, once; the server's exit code. */
  stop(): Promise<number | null>;
  /** Everything the server wrote to its output so far. */
  log(): string;
}

export async function startTeamServer({ port, label, publicLinks = false }: TeamServerOptions): Promise<TeamServer> {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), `oh-daemon-${label}-`));
  const mcpUrl = `http://127.0.0.1:${port}/mcp`;

  // Offline admin bootstrap: a known secret, its hash on the ledger.
  const token = `oh_${randomBytes(32).toString('base64url')}`;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  await writeFile(
    path.join(dataDir, 'storage.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': { 'mcp.enabled': true, 'mcp.allowWrite': true },
        'oh.daemonAuthTokens': [
          {
            id: BOOTSTRAP_TOKEN_ID,
            tokenHash,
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

  const daemon: ChildProcess = spawn(
    electronBinary,
    [
      DAEMON_MAIN,
      '--data-dir',
      dataDir,
      '--bind-address',
      '0.0.0.0',
      '--egress-allow-own-machine',
      '--bind-port',
      String(port),
      '--allow-insecure-lan',
    ],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', ...(publicLinks ? { OH_PUBLIC_WORKSPACES: '1' } : {}) } },
  );
  const output: string[] = [];
  for (const stream of [daemon.stdout, daemon.stderr]) {
    stream?.on('data', (chunk: Buffer) => output.push(chunk.toString()));
  }
  const exited = new Promise<number | null>((resolve) => daemon.once('exit', (code) => resolve(code)));

  await expect
    .poll(
      async () => {
        try {
          const res = await fetch(`http://127.0.0.1:${port}/healthz`);
          return res.status;
        } catch {
          return 0;
        }
      },
      { timeout: 20_000 },
    )
    .toBe(200);

  const rpc: TeamServer['rpc'] = async (method, params, overrides = {}) => {
    const response = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: `Bearer ${overrides.token ?? token}`,
        ...overrides.headers,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: response.status, json };
  };

  const callTool: TeamServer['callTool'] = async (name, args) => {
    const { status, json } = await rpc('tools/call', { name, arguments: args });
    expect(status).toBe(200);
    const result = json.result as { isError?: boolean; content: Array<{ text: string }> };
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    return JSON.parse(result.content[0]?.text ?? '{}') as Record<string, unknown>;
  };

  const adminOverWire: TeamServer['adminOverWire'] = async (calls) => {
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
        agent: '@openheaders/extension@e2e',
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

  const admin: TeamServer['admin'] = async (call) => {
    const [answer] = await adminOverWire([call]);
    const payload = answer.payload as AdminAnswer;
    expect(payload.ok, payload.error).toBe(true);
    return payload;
  };

  const stop: TeamServer['stop'] = () => {
    if (daemon.exitCode === null && !daemon.killed) daemon.kill('SIGTERM');
    return exited;
  };

  return {
    port,
    dataDir,
    mcpUrl,
    token,
    lanAddress: `${lanIpv4()}:${port}`,
    rpc,
    callTool,
    adminOverWire,
    admin,
    stop,
    log: () => output.join(''),
  };
}
