/**
 * A built OpenHeaders Server on this machine, for a suite that holds
 * what only a socket has: `dist/main.js` started as the specs start it
 * (under the repo's app shell as Node — the monorepo's database addon
 * is compiled for it), on a port the system hands out and on scratch
 * folders of its own, the license refresh off and none of the caller's
 * `OH_` variables read. Its own sends go direct (`--proxy-mode off`),
 * whatever proxy the caller's shell names. A suite may restart it over
 * the same folders, which go at the last stop.
 *
 * Two doors for a suite: the tools' door (`callTool`, a person's or an
 * agent's word; `door`, the same as the bearer of another token) and
 * another host's wire (`openWire`).
 *
 * Requires `pnpm --filter @openheaders/daemon build`; a suite skips on
 * `BUILT_SERVER` not being there.
 */

import { type ChildProcess, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openWire, type Wire } from './wire';

const REPO_ROOT = path.resolve(__dirname, '../../../..');

export const BUILT_SERVER = path.resolve(__dirname, '../../dist/main.js');

/** The app shell's binary, asked of the package that declares it — at a start, so a suite that skips asks nothing. */
function appShell(): string {
  return createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))('electron');
}

/** The line a server writes once its config is read: this start's own word that it began. */
const START_LINE = '[oh-daemon] starting v';

const START_TIMEOUT_MS = 20_000;

export interface BuiltServerOptions {
  /** A `daemon.json` for this start, written to its scratch folder and named by `OH_DAEMON_CONFIG`. */
  configFile?: Record<string, unknown>;
  /** Variables of the server's environment, over the scratch ones. */
  env?: Record<string, string>;
  /** Flags of the start, after the bind's and the data folder's. */
  args?: readonly string[];
  /** Settings of the server, over the seeded ones: a family of tools the seed leaves off. */
  settings?: Record<string, unknown>;
}

/** The tools' door as one caller meets it: the bearer of a token. */
export interface ToolsDoor {
  /** One tool call that must be answered; its answer, read as the shape the caller names. */
  callTool<Answer>(name: string, args: Record<string, unknown>): Promise<Answer>;
  /** One tool call that may be refused: its answer, or the refusal's sentence. */
  askTool<Answer>(name: string, args: Record<string, unknown>): Promise<{ answer: Answer } | { refusal: string }>;
  /** The names of the tools this caller is listed, in the server's order. */
  listedTools(): Promise<string[]>;
}

export interface BuiltServer {
  readonly port: number;
  /** The seeded token: the operator's, bound to nobody. */
  readonly token: string;
  /** One tool call with the seeded token; its answer, read as the shape the caller names. */
  callTool<Answer>(name: string, args: Record<string, unknown>): Promise<Answer>;
  /** The tools' door as the bearer of `token`: a person's own, minted over the wire. */
  door(token: string): ToolsDoor;
  openWire(): Promise<Wire>;
  /** Every line the server wrote so far. */
  logLines(): string[];
  /**
   * This server stopped and another started over the same folders, on a
   * port of its own: what the first kept is what the second reads.
   * `rewrite` changes the stored values in between — what a device
   * keeps that no door of a server writes. This handle is spent; the
   * one answered is the server from here on.
   */
  restart(rewrite?: (values: StoredValues) => void): Promise<BuiltServer>;
  /** SIGTERM, the exit awaited, the scratch folders removed. */
  stop(): Promise<void>;
}

/** The plain values of a server's `storage.json`, by their storage key. */
export type StoredValues = Record<string, unknown>;

/** The scratch folders of a start and what was seeded there; a restart starts over the same ones. */
interface Scratch {
  root: string;
  dataDir: string;
  home: string;
  token: string;
  configPath: string | null;
}

interface Launched {
  child: ChildProcess;
  port: number;
  output(): string;
  /** The exit awaited (asked for first, if the server still runs); the scratch folders stay. */
  exit(): Promise<void>;
  /** The exit awaited and the scratch folders removed. */
  end(): Promise<void>;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      probe.close(() => {
        if (address !== null && typeof address === 'object') resolve(address.port);
        else reject(new Error('no port was handed out'));
      });
    });
  });
}

/** The offline bootstrap: a known token's hash on the ledger, and the tools' door open for writes and sends. */
function seedStorage(dataDir: string, settings: Record<string, unknown>): string {
  const token = `oh_${randomBytes(32).toString('base64url')}`;
  writeFileSync(
    path.join(dataDir, 'storage.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': { 'mcp.enabled': true, 'mcp.allowWrite': true, 'mcp.allowExecute': true, ...settings },
        'oh.daemonAuthTokens': [
          {
            id: 'built-suite-token',
            tokenHash: createHash('sha256').update(token).digest('hex'),
            label: 'built suite',
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          },
        ],
      },
      secrets: {},
    }),
  );
  return token;
}

/** The caller's environment less every `OH_` variable, its home and state folders moved to scratch. */
function scratchEnvironment(home: string, configPath: string | null, extra: Record<string, string>): NodeJS.ProcessEnv {
  const inherited = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('OH_')));
  return {
    ...inherited,
    ELECTRON_RUN_AS_NODE: '1',
    HOME: home,
    USERPROFILE: home,
    LOCALAPPDATA: path.join(home, 'AppData', 'Local'),
    XDG_CONFIG_HOME: path.join(home, '.config'),
    XDG_STATE_HOME: path.join(home, '.state'),
    OH_LICENSE_REFRESH: '0',
    ...(configPath === null ? {} : { OH_DAEMON_CONFIG: configPath }),
    ...extra,
  };
}

function scratchFor(options: BuiltServerOptions): Scratch {
  const root = mkdtempSync(path.join(os.tmpdir(), 'oh-built-server-'));
  const dataDir = path.join(root, 'data');
  const home = path.join(root, 'home');
  mkdirSync(dataDir);
  mkdirSync(home);
  const token = seedStorage(dataDir, options.settings ?? {});
  const configPath = options.configFile === undefined ? null : path.join(root, 'daemon.json');
  if (configPath !== null) writeFileSync(configPath, JSON.stringify(options.configFile));
  return { root, dataDir, home, token, configPath };
}

/** The stored values of a server that is not running, changed in place. */
function rewriteStoredValues(dataDir: string, rewrite: (values: StoredValues) => void): void {
  const file = path.join(dataDir, 'storage.json');
  const stored: { values: StoredValues } = JSON.parse(readFileSync(file, 'utf-8'));
  rewrite(stored.values);
  writeFileSync(file, JSON.stringify(stored));
}

async function launch(scratch: Scratch, options: BuiltServerOptions): Promise<Launched> {
  const port = await freePort();

  const written: string[] = [];
  const child = spawn(
    appShell(),
    [
      BUILT_SERVER,
      '--data-dir',
      scratch.dataDir,
      '--bind-address',
      '127.0.0.1',
      '--bind-port',
      String(port),
      '--proxy-mode',
      'off',
      ...(options.args ?? []),
    ],
    { env: scratchEnvironment(scratch.home, scratch.configPath, options.env ?? {}) },
  );
  for (const stream of [child.stdout, child.stderr]) {
    stream?.on('data', (chunk: Buffer) => written.push(chunk.toString()));
  }
  const closed = new Promise<void>((resolve) => child.once('close', () => resolve()));
  const exit = async (): Promise<void> => {
    if (child.exitCode === null) child.kill('SIGTERM');
    await closed;
  };
  return {
    child,
    port,
    output: () => written.join(''),
    exit,
    end: async () => {
      await exit();
      rmSync(scratch.root, { recursive: true, force: true });
    },
  };
}

async function answersHealth(port: number): Promise<boolean> {
  try {
    return (await fetch(`http://127.0.0.1:${port}/healthz`)).status === 200;
  } catch {
    return false;
  }
}

/** Whether this start came up: its own start line AND its health answer, or its exit. A port another
 *  process took answers for a server that never started, so the answer alone is not believed. */
async function cameUp(launched: Launched): Promise<boolean> {
  const deadline = Date.now() + START_TIMEOUT_MS;
  for (;;) {
    if (launched.output().includes(START_LINE) && (await answersHealth(launched.port))) return true;
    if (launched.child.exitCode !== null) return false;
    if (Date.now() > deadline) {
      const output = launched.output();
      await launched.end();
      throw new Error(`the built server neither started nor exited in ${START_TIMEOUT_MS} ms:\n${output}`);
    }
    await delay(50);
  }
}

/** What a tool call's answer carries: its text, and whether the text is a refusal's. */
interface ToolResult {
  isError?: boolean;
  content?: Array<{ text: string }>;
}

function toolsDoor(port: number, token: string): ToolsDoor {
  /** One request of the door's protocol: its status, its body as it came, and the result the body carries. */
  async function asked<Result>(
    method: string,
    params: Record<string, unknown>,
  ): Promise<{ status: number; body: string; result: Result | undefined }> {
    const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const body = await response.text();
    const answer: { result?: Result } = JSON.parse(body);
    return { status: response.status, body, result: answer.result };
  }

  return {
    callTool: async <Answer>(name: string, args: Record<string, unknown>): Promise<Answer> => {
      const { status, body, result } = await asked<ToolResult>('tools/call', { name, arguments: args });
      const text = result?.content?.[0]?.text;
      if (status !== 200 || result?.isError === true || text === undefined) {
        throw new Error(`the tool ${name} failed (${status}): ${body}`);
      }
      return JSON.parse(text);
    },
    askTool: async <Answer>(
      name: string,
      args: Record<string, unknown>,
    ): Promise<{ answer: Answer } | { refusal: string }> => {
      const { status, body, result } = await asked<ToolResult>('tools/call', { name, arguments: args });
      const text = result?.content?.[0]?.text;
      if (status !== 200 || text === undefined) {
        throw new Error(`the tool ${name} was not answered (${status}): ${body}`);
      }
      return result?.isError === true ? { refusal: text } : { answer: JSON.parse(text) };
    },
    listedTools: async () => {
      const { status, body, result } = await asked<{ tools?: Array<{ name: string }> }>('tools/list', {});
      if (status !== 200 || result?.tools === undefined) {
        throw new Error(`the tools were not listed (${status}): ${body}`);
      }
      return result.tools.map((tool) => tool.name);
    },
  };
}

/** One start over `scratch`, come up: the first of a suite, or a restart's. */
async function started(scratch: Scratch, options: BuiltServerOptions): Promise<BuiltServer> {
  const launched = await launch(scratch, options);
  if (!(await cameUp(launched))) {
    await launched.end();
    throw new Error(`the built server did not start:\n${launched.output()}`);
  }
  const { port } = launched;
  const { token } = scratch;
  return {
    port,
    token,
    callTool: toolsDoor(port, token).callTool,
    door: (bearer) => toolsDoor(port, bearer),
    openWire: () => openWire(port, token),
    logLines: () => launched.output().split('\n'),
    restart: async (rewrite) => {
      await launched.exit();
      if (rewrite !== undefined) rewriteStoredValues(scratch.dataDir, rewrite);
      return started(scratch, options);
    },
    stop: launched.end,
  };
}

export function startBuiltServer(options: BuiltServerOptions = {}): Promise<BuiltServer> {
  return started(scratchFor(options), options);
}

/**
 * A start that must not happen: what the server wrote before it exited,
 * or `null` when it came up after all (it is stopped again).
 */
export async function refusedStartOutput(options: BuiltServerOptions): Promise<string | null> {
  const launched = await launch(scratchFor(options), options);
  const started = await cameUp(launched);
  await launched.end();
  return started ? null : launched.output();
}
