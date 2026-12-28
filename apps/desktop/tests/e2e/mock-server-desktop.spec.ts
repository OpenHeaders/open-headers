/**
 * A mock run on the workspace's server from the desktop app — the built
 * app joined to a spawned headless server as a client (the
 * `daemon-desktop-client` idiom: one backend record through the window's
 * storage bridge), the server's workspace synced down:
 *
 *   S1  a new mock in the server's workspace runs in the desktop app
 *       until said otherwise; "Run mock on" lists the server beside the
 *       app, and the server picked is kept on this device and said in
 *       the app's own words.
 *   S2  Start hands the mock to the server: it runs at the server's
 *       address, a path under its door, and nothing runs at the app's
 *       own door; the address answers.
 *   S3  Stop: the server's door says no mock runs at the address.
 *
 * Nothing is seeded: the mock is made by the sidebar's own `+`. Requires
 * `pnpm turbo build --filter=@openheaders/desktop
 * --filter=@openheaders/daemon`. It dials no playground.
 */

import { type ChildProcess, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test';
import { WorkbenchPage } from '../../../extension/tests/e2e/pages/workbench-page';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(APP_ROOT, '../..');
const DAEMON_MAIN = path.join(REPO_ROOT, 'apps/daemon/dist/main.js');
const electronBinary = createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))(
  'electron',
) as string;

// Port etiquette: fresh ports off every prior suite (ledger through 24438).
const SERVER_PORT = 24537;
const APP_PORT = 24538;
const MOCKS_PORT = 24539;
const SERVER_MCP_URL = `http://127.0.0.1:${SERVER_PORT}/mcp`;
const APP_MCP_URL = `http://127.0.0.1:${APP_PORT}/mcp`;
const DOOR = `http://127.0.0.1:${MOCKS_PORT}`;
// The place button reads the record's label.
const BACKEND_ID = '01980000-0000-7000-8000-0000000f10cf';
const BACKEND_LABEL = 'mock server e2e server';

interface RunningRow {
  mockUid: string;
  address?: string;
}

let server: ChildProcess | undefined;
let serverExited: Promise<number | null> | undefined;
let workspaceId: string;
let electronApp: ElectronApplication;
let page: Page;
let address: string;
const serverLog: string[] = [];

const editor = (): Locator => page.getByTestId('mock-editor');
const placeButton = (): Locator => editor().getByTestId('execution-place-chip');
const placePicker = (): Locator => page.getByTestId('execution-place-popover').filter({ visible: true });

async function invoke<T>(message: Record<string, unknown>): Promise<T> {
  return (await page.evaluate(async (msg) => {
    const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
    return await bridge.invoke(msg);
  }, message)) as T;
}

/** What runs in the workspace: at the server where `atServer`, else at the app's own door. */
async function running(atServer: boolean): Promise<RunningRow[]> {
  const { mocks } = await invoke<{ mocks: RunningRow[] }>({
    type: 'listRunningMocks',
    workspaceId,
    ...(atServer ? { executionPlace: { backendId: BACKEND_ID } } : {}),
  });
  return mocks;
}

async function callTool(
  url: string,
  token: string,
  name: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const response = await fetch(url, {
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
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(180_000);

  // The server: an operator token pre-seeded, its door for mocks on this spec's port.
  const serverDataDir = await mkdtemp(path.join(tmpdir(), 'oh-mock-server-desktop-e2e-server-'));
  const serverToken = `oh_${randomBytes(32).toString('base64url')}`;
  await writeFile(
    path.join(serverDataDir, 'storage.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': { 'mcp.enabled': true, 'mcp.allowWrite': true },
        'oh.daemonAuthTokens': [
          {
            id: 'mock-server-desktop-e2e-token',
            tokenHash: createHash('sha256').update(serverToken).digest('hex'),
            label: 'mock server desktop e2e',
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          },
        ],
      },
      secrets: {},
    }),
  );
  server = spawn(
    electronBinary,
    [
      DAEMON_MAIN,
      '--data-dir',
      serverDataDir,
      '--bind-address',
      '127.0.0.1',
      '--egress-allow-own-machine',
      '--bind-port',
      String(SERVER_PORT),
    ],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', OH_DAEMON_MOCKS_PORT: String(MOCKS_PORT) } },
  );
  for (const stream of [server.stdout, server.stderr]) {
    stream?.on('data', (chunk: Buffer) => serverLog.push(chunk.toString()));
  }
  const child = server;
  serverExited = new Promise((resolve) => child.once('exit', (code) => resolve(code)));
  await expect
    .poll(
      async () => {
        try {
          return (await fetch(`http://127.0.0.1:${SERVER_PORT}/healthz`)).status;
        } catch {
          return 0;
        }
      },
      { timeout: 20_000 },
    )
    .toBe(200);

  // The first write mints the server's workspace.
  await callTool(SERVER_MCP_URL, serverToken, 'requests_save', {
    request: {
      name: 'mock server: plain',
      method: 'GET',
      url: 'https://api.openheaders.io/users',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  });
  const listed = (await callTool(SERVER_MCP_URL, serverToken, 'workspaces_list', {})) as {
    workspaces: Array<{ id: string }>;
  };
  expect(listed.workspaces[0]).toBeTruthy();
  workspaceId = listed.workspaces[0].id;

  // The app, off the default port.
  const userData = await mkdtemp(path.join(tmpdir(), 'oh-mock-server-desktop-e2e-'));
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: { 'oh.settings.user': { 'mcp.enabled': true, 'backend.bindPort': APP_PORT } },
      secrets: {},
    }),
  );
  electronApp = await launchDesktopApp(APP_ROOT, userData);
  page = await electronApp.firstWindow();
  await expect
    .poll(
      async () => {
        try {
          const res = await invoke<{ activeWorkspaceId: string | null }>({ type: 'getActiveWorkspaceId' });
          return typeof res.activeWorkspaceId === 'string';
        } catch {
          return false;
        }
      },
      { timeout: 60_000 },
    )
    .toBe(true);
  // The app's own agent door says which workspaces it holds.
  const minted = await invoke<{ ok: boolean; secret?: string }>({
    type: 'oh.daemon.tokens.mint',
    label: 'mock-server-e2e',
  });
  expect(minted.ok).toBe(true);
  const appToken = minted.secret ?? '';

  // The join: one backend record through the window's storage bridge; the server's workspace syncs down
  // and becomes the one the window shows.
  await page.evaluate(
    async ({ value }) => {
      const storage = (
        window as unknown as { oh: { storage: { set(write: { key: string; value: unknown }): Promise<unknown> } } }
      ).oh.storage;
      await storage.set({ key: 'oh.backends', value });
    },
    {
      value: [
        {
          id: BACKEND_ID,
          label: BACKEND_LABEL,
          url: `ws://127.0.0.1:${SERVER_PORT}`,
          authToken: serverToken,
          autoConnect: true,
          enabled: true,
          addedAt: new Date().toISOString(),
          lastConnectedAt: null,
        },
      ],
    },
  );
  await expect
    .poll(
      async () => {
        const held = await callTool(APP_MCP_URL, appToken, 'workspaces_list', {});
        return (held.workspaces as Array<{ id: string }>).map((workspace) => workspace.id);
      },
      { timeout: 15_000 },
    )
    .toContain(workspaceId);

  // The window on the server's workspace — the per-tab binding, read at the page's boot.
  await page.evaluate((id) => {
    window.location.hash = `/ws/${id}`;
  }, workspaceId);
  await page.reload();

  const workbench = new WorkbenchPage(page);
  await workbench.collapseRightSidebar();
  const notifications = page.locator('[role="tab"][data-tool-window="notifications"]').first();
  if ((await notifications.getAttribute('aria-selected')) === 'true') await notifications.click();
  await workbench.showRequestsSection();
});

test.afterAll(async () => {
  await electronApp?.close().catch(() => undefined);
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await serverExited;
  }
  if (test.info().status !== test.info().expectedStatus) console.log(`server log:\n${serverLog.join('')}`);
});

test('S1 — a new mock runs in the desktop app until the server is picked, and the pick is said in the app’s words', async () => {
  await page.getByTestId('sidebar-create-mock').filter({ visible: true }).first().click();
  await expect(editor()).toBeVisible();
  await editor().getByTestId('mock-add-route').click();
  await editor().locator('button').filter({ hasText: 'Save' }).click();
  await expect(editor().locator('button').filter({ hasText: 'Saved' })).toBeVisible();

  await expect(placeButton()).toHaveAttribute('aria-label', 'Runs locally: in the desktop app');
  await placeButton().click();
  await expect(placePicker()).toContainText('Run mock on');
  const option = placePicker().locator('[data-testid="execution-place-option"][data-role="workspace-server"]');
  await expect(option).toBeEnabled();
  await option.click();
  await expect(option).toBeChecked();

  await expect(placeButton()).toHaveAttribute('aria-label', `Runs remotely: on ${BACKEND_LABEL}`);
  await expect(placePicker()).toContainText(
    `Runs on ${BACKEND_LABEL}. The desktop app hands it the mock and the values it names, secrets included, and ${BACKEND_LABEL} answers the calls.`,
  );
  await placeButton().click();
  await expect(placePicker()).toHaveCount(0);
});

test('S2 — Start hands the mock to the server: it runs at the server’s address, not at the app’s door, and answers', async () => {
  expect(await running(true)).toEqual([]);
  await editor().getByTestId('mock-start').click();
  await expect(editor().getByTestId('mock-run-refusal')).toHaveCount(0);
  await expect(editor().getByTestId('mock-stop')).toBeVisible();

  const [row] = await running(true);
  expect(row?.address).toMatch(new RegExp(`^${DOOR}/[a-z0-9-]+-[a-z0-9]{8}$`));
  address = row?.address ?? '';
  expect(await running(false)).toEqual([]);

  const taken = await fetch(`${address}/`);
  expect(taken.status).toBe(200);
  await expect(editor().getByTestId('mock-tab-log').getByTestId('oh-section-count')).toHaveText('1');
});

test('S3 — Stop: Start is back and the server’s door says no mock runs at the address', async () => {
  await editor().getByTestId('mock-stop').click();
  await expect(editor().getByTestId('mock-start')).toBeVisible();

  const gone = await fetch(`${address}/`);
  expect(gone.status).toBe(404);
  expect(await running(true)).toEqual([]);
});
