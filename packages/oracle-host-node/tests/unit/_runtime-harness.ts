/**
 * The REAL workspace-tree runtime for a unit test: `createWorkspaceTreeRuntime`
 * bound to a temp folder it makes a repo of, its engine on in-memory
 * persistence (the boot of `mcp-runtime-tools.test.ts`), real watchers,
 * real git isolated from the machine's config — or the git runner a test
 * hands it. What the host logged and every status frame it sent are kept
 * for the test to wait on. It answers once the tree's watch is live: a
 * test's first hand write is heard. One more workspace can be bound to a
 * folder of its own.
 *
 * Leading underscore: not a test file.
 */

import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { type HostLogger, setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { __initGlobalSyncServiceForTests, disposeGlobal } from '@openheaders/oracle/sync/global-service';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import {
  bootstrap as bootstrapWorkspaces,
  bridgeExtensionWorkspaceSyncEngine,
  getActiveWorkspaceId,
  peekActiveWorkspaceId,
  __resetForTests as resetWorkspaceStore,
  seedWorkspace,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { createGitExec } from '../../src/git/git-exec';
import {
  createWorkspaceTreeRuntime,
  type WorkspaceTreeGitStatusRpcResult,
  type WorkspaceTreeRuntime,
  type WorkspaceTreeRuntimeOptions,
} from '../../src/workspace-tree/runtime';
import { createHostStorageFake, type HostStorageFake } from './_host-storage-fake';
import { signInTheOperator } from './_operators-token';

const run = promisify(execFile);

const IDENTITY_ENV = {
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'John Doe',
  GIT_AUTHOR_EMAIL: 'john@openheaders.io',
  GIT_COMMITTER_NAME: 'John Doe',
  GIT_COMMITTER_EMAIL: 'john@openheaders.io',
};

/**
 * The platform's recursive watch hears nothing for a moment after it is
 * asked for — tens of milliseconds on a busy machine — and a file written
 * in that moment waits for the next event in the tree. The bind returns
 * inside it.
 */
const TREE_WATCH_LIVE_MS = 500;

/** A workspace bound to a folder of its own. */
export interface BoundFolder {
  readonly workspaceId: string;
  readonly rootDir: string;
}

export interface RuntimeHarness extends BoundFolder {
  readonly runtime: WorkspaceTreeRuntime;
  /** The device's storage the runtime and its engine write. */
  readonly storage: HostStorageFake;
  /** Every line the host logged, as `level scope text`. */
  readonly logged: string[];
  /** Every status frame the runtime sent, oldest first. */
  readonly frames: WorkspaceTreeGitStatusRpcResult[];
  /** A plain git in the bound folder, as from a terminal; answers its trimmed output. */
  git(...args: string[]): Promise<string>;
  /** One more workspace, made by the host and bound to a folder of its own; answers once its watch is live. */
  bindAnother(name: string): Promise<BoundFolder>;
  dispose(): Promise<void>;
}

/** Poll `check` until it holds; throws naming `what` when it does not within `withinMs`. */
export async function until(what: string, check: () => boolean | Promise<boolean>, withinMs: number): Promise<void> {
  const deadline = Date.now() + withinMs;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`not within ${withinMs} ms: ${what}`);
    await delay(25);
  }
}

/**
 * `gitRunner` stands in for the machine's git — one that is not there,
 * say; absent, the real one runs. The harness binds as the host's
 * operator, so its own folders stand wherever it makes them whatever
 * `foldersRoot` the host declares.
 */
export async function openRuntimeHarness(
  options: Pick<WorkspaceTreeRuntimeOptions, 'keepsArrivalTrust' | 'gitRunner' | 'foldersRoot'> = {},
): Promise<RuntimeHarness> {
  const logged: string[] = [];
  const capture =
    (level: string) =>
    (scope: string, ...args: unknown[]): void => {
      logged.push(`${level} ${scope} ${args.map(String).join(' ')}`);
    };
  const logger: HostLogger = {
    error: capture('error'),
    warn: capture('warn'),
    info: capture('info'),
    debug: capture('debug'),
  };
  setHostLogger(logger);
  const storage = createHostStorageFake();
  setHostStorage(storage);
  await signInTheOperator();
  resetWorkspaceStore();
  setOracleHostHooks({ getActiveWorkspaceId, peekActiveWorkspaceId });
  __initGlobalSyncServiceForTests();
  await bootstrapWorkspaces({ seedOnEmpty: true });
  await bridgeExtensionWorkspaceSyncEngine();
  const workspaceId = getActiveWorkspaceId();
  __initSyncServiceForTests(workspaceId);

  const roots: string[] = [];
  const makeRoot = async (): Promise<string> => {
    const made = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'oh-tree-runtime-')));
    roots.push(made);
    return made;
  };
  const frames: WorkspaceTreeGitStatusRpcResult[] = [];
  const base = createGitExec({ audit: () => undefined });
  const runtime = createWorkspaceTreeRuntime({
    hostId: 'host-harness',
    ...options,
    gitRunner:
      options.gitRunner ??
      ((args, invocation) => base(args, { ...invocation, env: { ...IDENTITY_ENV, ...invocation.env } })),
    onGitStatus: (_workspaceId, status) => frames.push(status),
  });
  const bind = async (id: string): Promise<BoundFolder> => {
    const rootDir = await makeRoot();
    const bound = await runtime.bind(id, rootDir, { operator: true });
    if (!bound.ok) throw new Error(`the harness could not bind ${rootDir}: ${bound.reason}`);
    await delay(TREE_WATCH_LIVE_MS);
    return { workspaceId: id, rootDir };
  };
  const { rootDir } = await bind(workspaceId);

  return {
    rootDir,
    workspaceId,
    runtime,
    storage,
    logged,
    frames,
    git: async (...args) =>
      (await run('git', args, { cwd: rootDir, env: { ...process.env, ...IDENTITY_ENV } })).stdout.trim(),
    bindAnother: async (name) => bind((await seedWorkspace({ name })).id),
    dispose: async () => {
      await runtime.dispose();
      disposeSyncService();
      disposeGlobal();
      resetWorkspaceStore();
      for (const root of roots) await fs.rm(root, { recursive: true, force: true });
    },
  };
}
