/**
 * Git daemon-console e2e — the T7-automatable core (the git-sync plan §10
 * Phase 7 / §11.5) on the REAL remote-wire stack: a headless daemon
 * serving the Workbench web bundle, browser tabs as its clients, the
 * Administration Git domain tab's card driving the daemon's bindings over
 * the `daemon.admin`-gated `oh.daemon.workspaceTree.dispatch` channel,
 * and contributor-authored commits resolved through the user directory.
 *
 *   D1  the daemon serves the web bundle entry document on its bind.
 *   D2  the first browser CLAIMS the unclaimed server at the front
 *       door's setup card (the front-door plan §4.2): from loopback no
 *       setup code is asked, the claim makes that person owner of the
 *       seeded workspace and `daemon.admin`, revokes the seed's
 *       bootstrap token and says so, and lands on Administration › Users.
 *       A browser never pastes a token; the operator plane dies with
 *       the claim.
 *   D3  the Git domain tab's card binds a daemon-side folder over the
 *       wire: repo auto-init on the daemon's disk, first commit lands.
 *   D4  directory users minted through the Users domain tab: create
 *       with the mandatory workspace grant (admission confers access),
 *       password, per-user Git email (the §11.5 knob).
 *   D5  a directory user signs in via password login; the granted
 *       workspace syncs down; the admin affordance stays hidden to them.
 *   D6  sole-contributor authorship: the user's edit commits AUTHORED
 *       by them (directory displayName + email), committer = operator.
 *   D7  the Git-email override wins the attribution chain on the next
 *       commit.
 *   D8  a mixed batch (two directory users) lands operator-authored
 *       with one Co-Authored-By per contributor. (The users.noreply
 *       synthetic fallback needs an email-less user, which password
 *       login cannot admit — that chain link stays unit-covered.)
 *   D9  push/pull over a real bare remote: console Push establishes
 *       tracking, a peer clone's foreign edit converges on console
 *       Pull and reaches a live web client.
 *
 * Deliberately NOT here: the true two-machine droplet run (network,
 * ssh, packaged daemon) stays the manual T7 acceptance; this suite is
 * its single-machine honest core. The card's dirty count does not
 * stream live to remote console tabs (known P7 residual) — status here
 * is refreshed through real gestures, never asserted on live push.
 *
 * The seeded operator token (the offline `ohd show-token` equivalent)
 * is used ONCE, before any tab loads, to mint the workspace over MCP;
 * every later act is a browser's — the claim, the Users tab, the Git
 * card. Nothing here rides the raw admin wire.
 *
 * Every tab is headless Chromium — nothing shows on screen.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`.
 */

import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import path from 'node:path';
import { type Browser, type BrowserContext, chromium, expect, type Locator, type Page, test } from '@playwright/test';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const DAEMON_MAIN = path.join(REPO_ROOT, 'apps/daemon/dist/main.js');
const WEB_ROOT = path.join(REPO_ROOT, 'apps/web/dist');
const electronBinary = createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))(
  'electron',
) as string;

// Port etiquette: off every prior suite's ports (ledger through 19938).
const DAEMON_PORT = 20037;
const ORIGIN = `http://127.0.0.1:${DAEMON_PORT}`;

const EMAIL_INPUT = 'input[data-testid=login-gate-email], [data-testid=login-gate-email] input';
const PASSWORD_INPUT = 'input[data-testid=login-gate-password], [data-testid=login-gate-password] input';
const setupInput = (field: string): string =>
  `input[data-testid=login-gate-setup-${field}], [data-testid=login-gate-setup-${field}] input`;

const OPERATOR_NAME = 'OH Operator';
const OPERATOR_EMAIL = 'operator@openheaders.io';
const ADMIN_NAME = 'John Doe';
const ADMIN_EMAIL = 'john@openheaders.io';
const ADMIN_PASSWORD = 'john-console-pass';
const DANA_NAME = 'Dana Reyes';
const DANA_EMAIL = 'dana@openheaders.io';
const DANA_GIT_EMAIL = 'dana.git@openheaders.io';
const DANA_PASSWORD = 'dana-console-pass';
const ELI_NAME = 'Eli Moran';
const ELI_EMAIL = 'eli@openheaders.io';
const ELI_PASSWORD = 'eli-console-pass';

let daemonProc: ChildProcess;
let daemonExited: Promise<number | null>;
const daemonLog: string[] = [];
let browser: Browser;
let adminContext: BrowserContext;
let adminPage: Page;
let danaContext: BrowserContext;
let danaPage: Page;
let eliContext: BrowserContext;
let eliPage: Page;
const consoleErrors: string[] = [];

let root: string;
let wsDir: string;
let remoteDir: string;
let cloneDir: string;
let daemonGitConfig: string;
let cloneGitConfig: string;
let operatorToken: string;
let workspaceId: string;
let workspaceName: string;

// ── git helpers (hermetic identity via GIT_CONFIG_GLOBAL) ───────────

function runGit(cwd: string, config: string, args: string[], attempt = 0): string {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf-8',
      env: { ...process.env, GIT_CONFIG_GLOBAL: config, GIT_TERMINAL_PROMPT: '0' },
    }).trim();
  } catch (err) {
    // A test-side git command can race the daemon's own passes on the
    // shared repo (index.lock) — git refuses cleanly; retry.
    const detail = String((err as { stderr?: unknown; message?: unknown }).stderr ?? (err as Error).message);
    if (detail.includes('index.lock') && attempt < 20) {
      execFileSync('sleep', ['0.25']);
      return runGit(cwd, config, args, attempt + 1);
    }
    throw err;
  }
}

/** The daemon-side workspace repo (read-side assertions + remote add). */
function ws(...args: string[]): string {
  return runGit(wsDir, daemonGitConfig, args);
}

/** The peer clone — the "second machine" — under its own identity. */
function clone(...args: string[]): string {
  return runGit(cloneDir, cloneGitConfig, args);
}

/** The bare remote (read-only queries). */
function remote(...args: string[]): string {
  return runGit(root, daemonGitConfig, ['--git-dir', remoteDir, ...args]);
}

/** Commit count on the daemon repo's current branch (0 while HEAD is unborn). */
function commitCount(): number {
  try {
    return Number(ws('rev-list', '--count', 'HEAD'));
  } catch {
    return 0;
  }
}

// ── tree helpers ────────────────────────────────────────────────────

function walkYamlFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === '.git' || entry === '.oh') continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walkYamlFiles(full));
    else if (entry.endsWith('.yaml')) out.push(full);
  }
  return out;
}

/** Whether any yaml file in the tree carries `text`. */
function treeContains(rootDir: string, text: string): boolean {
  if (!existsSync(rootDir)) return false;
  return walkYamlFiles(rootDir).some((file) => readFileSync(file, 'utf-8').includes(text));
}

/** The yaml file in `rootDir` whose `name:` line carries `name`, or null. */
function entityFileByName(rootDir: string, name: string): string | null {
  if (!existsSync(rootDir)) return null;
  for (const file of walkYamlFiles(rootDir)) {
    if (readFileSync(file, 'utf-8').includes(`name: ${name}`)) return file;
  }
  return null;
}

// ── daemon rig ──────────────────────────────────────────────────────

async function spawnDaemon(): Promise<void> {
  const dataDir = path.join(root, 'daemon-data');
  mkdirSync(dataDir);
  const tokenHash = createHash('sha256').update(operatorToken).digest('hex');
  await writeFile(
    path.join(dataDir, 'storage.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': { 'mcp.enabled': true, 'mcp.allowWrite': true },
        'oh.daemonAuthTokens': [
          {
            id: 'git-console-bootstrap',
            tokenHash,
            label: 'git console e2e',
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          },
        ],
      },
      secrets: {},
    }),
  );
  daemonProc = spawn(
    electronBinary,
    [
      DAEMON_MAIN,
      '--data-dir',
      dataDir,
      '--bind-address',
      '127.0.0.1',
      '--egress-allow-own-machine',
      '--bind-port',
      String(DAEMON_PORT),
      '--web-root',
      WEB_ROOT,
    ],
    {
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        GIT_CONFIG_GLOBAL: daemonGitConfig,
        // The claimant binds from a browser tab, so the folder stands
        // beneath the one this server declares for workspaces.
        OH_DAEMON_WORKSPACES_DIR: root,
      },
    },
  );
  for (const stream of [daemonProc.stdout, daemonProc.stderr]) {
    stream?.on('data', (chunk: Buffer) => daemonLog.push(chunk.toString()));
  }
  daemonExited = new Promise<number | null>((resolve) => daemonProc.once('exit', (code) => resolve(code)));
  await expect
    .poll(
      async () => {
        try {
          return (await fetch(`${ORIGIN}/healthz`)).status;
        } catch {
          return 0;
        }
      },
      { timeout: 20_000 },
    )
    .toBe(200);
}

// ── MCP helpers (operator token; the seed only) ─────────────────────

async function mcpRpc(
  method: string,
  params: Record<string, unknown>,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const response = await fetch(`${ORIGIN}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      authorization: `Bearer ${operatorToken}`,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, json };
}

async function callTool(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { status, json } = await mcpRpc('tools/call', { name, arguments: args });
  expect(status, name).toBe(200);
  const result = json.result as { isError?: boolean; content: Array<{ text: string }> };
  expect(result.isError, `${name}: ${result.content?.[0]?.text}`).toBeFalsy();
  return JSON.parse(result.content[0]?.text ?? '{}') as Record<string, unknown>;
}

// ── page helpers ────────────────────────────────────────────────────

function watchConsole(target: Page, label: string): void {
  target.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[${label}] ${msg.text()}`);
  });
  target.on('pageerror', (err) => consoleErrors.push(`[${label}] pageerror: ${err.message}`));
}

/** Read one `oh.host-storage` kv slot from the page's origin IDB. */
function readHostSlot(target: Page, key: string): Promise<unknown> {
  return target.evaluate(
    (k) =>
      new Promise((resolve) => {
        const open = indexedDB.open('oh.host-storage');
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction('kv', 'readonly').objectStore('kv').get(k);
          req.onsuccess = () => resolve(req.result?.value ?? null);
          req.onerror = () => resolve(null);
        };
        open.onerror = () => resolve(null);
      }),
    key,
  );
}

/** Whether any per-workspace rule slot in the page's origin IDB carries `name`. */
function ruleInTabIdb(target: Page, name: string): Promise<boolean> {
  return target.evaluate(
    (n) =>
      new Promise<boolean>((resolve) => {
        const open = indexedDB.open('oh.host-storage');
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction('kv', 'readonly').objectStore('kv').getAll();
          req.onsuccess = () =>
            resolve(
              JSON.stringify(
                (req.result as Array<{ key: string }>).filter((r) => /^oh\.ws\..*\.rules$/.test(r.key)),
              ).includes(n),
            );
          req.onerror = () => resolve(false);
        };
        open.onerror = () => resolve(false);
      }),
    name,
  );
}

/** Wait for antd modal zoom motion to settle before clicking inside it. */
async function settleModal(target: Page): Promise<void> {
  await expect(target.locator('.ant-modal[class*="zoom-"]')).toHaveCount(0);
}

/** Pick an option by exact title in the one open antd select dropdown. */
async function pickDropdownOption(target: Page, label: string): Promise<void> {
  await target
    .locator(`.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option[title="${label}"]`)
    .click();
}

/**
 * A served tab at a desktop-window viewport: the request editor's tab
 * strip and the rule editor overflow the 1280-wide default.
 */
async function openTab(label: string): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const target = await context.newPage();
  watchConsole(target, label);
  return [context, target];
}

/**
 * Claim the unclaimed server from the first browser (the front-door
 * plan §4.2). Loopback is the proof, so no setup code is asked; the
 * claim reports the devices it unpaired (the seed's bootstrap token)
 * and its Continue lands the tab on Administration › Users — the
 * directory is the operator's next job, and the Users tab is the
 * claim's receipt.
 */
async function claimServer(target: Page, name: string, email: string, password: string): Promise<void> {
  await target.goto(`${ORIGIN}/`);
  await target.waitForSelector(setupInput('name'), { timeout: 5_000 });
  await expect(target.locator(setupInput('code'))).toHaveCount(0);
  await target.fill(setupInput('name'), name);
  await target.fill(setupInput('email'), email);
  await target.fill(setupInput('password'), password);
  await target.fill(setupInput('confirm'), password);
  await target.click('[data-testid=login-gate-setup-submit]');
  await expect(target.locator('[data-testid=login-gate-setup-done]')).toContainText('Pair it again');
  await expect(target.locator('[data-testid=login-gate-setup-continue]')).toHaveText('Continue to Administration');
  await target.click('[data-testid=login-gate-setup-continue]');
  await target.waitForSelector('[data-testid=login-gate]', { state: 'detached', timeout: 5_000 });
}

/** Sign in at the front door's password card (the directory users the admin mints). */
async function joinWithPassword(target: Page, email: string, password: string): Promise<void> {
  await target.goto(`${ORIGIN}/`);
  await target.waitForSelector(EMAIL_INPUT, { timeout: 5_000 });
  await target.fill(EMAIL_INPUT, email);
  await target.fill(PASSWORD_INPUT, password);
  await target.click('[data-testid=login-gate-password-submit]');
  await target.waitForSelector('[data-testid=login-gate]', { state: 'detached', timeout: 5_000 });
}

/**
 * Open Settings → Backup and Sync › Sync on a workbench tab. Backup and
 * Sync is a root whose children (the always-on card lives on Sync)
 * appear in the tree only around an active descendant, so the walk goes
 * through the landing page.
 */
async function openBackendSettings(target: Page): Promise<void> {
  await target.getByRole('button', { name: 'Settings menu' }).click();
  await target.getByRole('button', { name: 'Settings…' }).click();
  await target.locator('.settings-category-nav').getByRole('button', { name: 'Backup and Sync', exact: true }).click();
  await target.getByRole('button', { name: 'Sync', exact: true }).filter({ visible: true }).click();
}

/**
 * Bring one Administration domain tab to the front from the dock strip's
 * nav rows — every domain is its own singleton workbench tab, and the
 * gestures below need theirs visible.
 */
async function openServerAdminSection(section: 'users' | 'git'): Promise<void> {
  const strip = adminPage.locator('[data-tool-window="server-admin"]').first();
  if ((await strip.getAttribute('aria-selected')) !== 'true') await strip.click();
  await adminPage.click(`[data-testid=server-admin-panel-${section}]`);
  if (section === 'git') await openGitLine();
}

/**
 * The Git page lists the server's workspaces, none open while it holds
 * several: the gestures below need the minted workspace's line open — a
 * press on an open line would close it.
 */
async function openGitLine(): Promise<void> {
  const line = adminPage.locator('[data-testid^="server-admin-git-row-"]').filter({ hasText: workspaceName });
  if ((await line.getAttribute('aria-expanded')) !== 'true') await line.click();
}

/**
 * The daemon-side card has no live status stream to remote console
 * tabs (P7 residual) — refresh it through a real gesture: the
 * bypass-hooks switch dispatches twice and refetches status each time.
 */
async function nudgeCardStatus(): Promise<void> {
  await adminPage.getByTestId('git-pane-bypass-hooks-switch').click();
  await expect(adminPage.getByTestId('git-pane-bypass-hooks-warning')).toBeVisible();
  await adminPage.getByTestId('git-pane-bypass-hooks-switch').click();
  await expect(adminPage.getByTestId('git-pane-bypass-hooks-warning')).toBeHidden();
}

/** Commit whatever the daemon tree holds through the Git domain tab's card. */
async function commitViaConsole(message: string): Promise<void> {
  const before = commitCount();
  await openServerAdminSection('git');
  await nudgeCardStatus();
  await expect(adminPage.getByTestId('git-pane-commit-button')).toBeEnabled();
  await adminPage.getByTestId('git-pane-commit-message').fill(message);
  await adminPage.getByTestId('git-pane-commit-button').click();
  await expect.poll(() => commitCount(), { timeout: 5_000 }).toBe(before + 1);
  await expect.poll(() => ws('status', '--porcelain'), { timeout: 5_000 }).toBe('');
}

/** The directory row for a user on the Users domain tab, located by display name. */
function userRow(name: string): Locator {
  return adminPage.locator('[data-testid^="server-admin-user-"]').filter({ hasText: name });
}

/** Open a user's row on the Users domain tab — a press on an open row would close it. */
async function openUserRow(name: string): Promise<void> {
  const row = userRow(name);
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
}

/**
 * Admit a directory user through the Users tab's dialog. Admission
 * confers access: the dialog carries the mandatory workspace + role, so
 * the Editor grant on the seeded workspace lands in the same act.
 */
async function createUser(name: string, email: string): Promise<void> {
  await openServerAdminSection('users');
  await adminPage.getByTestId('server-admin-add-open').click();
  await settleModal(adminPage);
  await adminPage.getByTestId('server-admin-add-name').fill(name);
  await adminPage.getByTestId('server-admin-add-email').fill(email);
  await adminPage.getByTestId('server-admin-add-workspace').click();
  await pickDropdownOption(adminPage, workspaceName);
  await adminPage.getByTestId('server-admin-add-role').click();
  await pickDropdownOption(adminPage, 'Editor');
  await adminPage.getByTestId('server-admin-add-user').click();
  await expect(userRow(name)).toBeVisible();
  await expect(userRow(name).locator('.ant-tag').filter({ hasText: 'Editor' })).toBeVisible();
}

/** Set a user's password through the Users tab's modal. */
async function setUserPassword(name: string, password: string): Promise<void> {
  await openServerAdminSection('users');
  await openUserRow(name);
  await adminPage.getByRole('button', { name: 'Set password' }).click();
  await settleModal(adminPage);
  await adminPage.getByTestId('server-admin-password-input').fill(password);
  await adminPage.getByTestId('server-admin-password-save').click();
  await expect(adminPage.getByTestId('server-admin-password-input')).toBeHidden();
}

/**
 * Create a rule on a joined web tab through the command palette's New
 * Block Rule command (the keyboard path into a draft — the empty
 * state's Create rule menu nests templated types in hover submenus a
 * headless pointer cannot hold), name it, save it into a collection,
 * and wait for it to reach the daemon's materialized git tree.
 */
async function createRuleViaEditor(target: Page, name: string): Promise<void> {
  await target.getByRole('button', { name: 'Search or run a command', exact: false }).first().click();
  const palette = target.getByPlaceholder('Search rules, collections, or type > for commands...');
  await palette.fill('New Block Rule');
  await target.getByText('New Block Rule', { exact: true }).filter({ visible: true }).first().click();
  const nameInput = target.locator('input[value^="New Block Rule"]').filter({ visible: true }).first();
  await nameInput.waitFor({ timeout: 5_000 });
  await nameInput.fill(name);
  await target
    .locator('button:visible')
    .filter({ hasText: /^Save$/ })
    .first()
    .click();

  // Save dialog: Save arms only once a target collection is chosen.
  await target.waitForSelector('.ant-modal', { timeout: 5_000 });
  await settleModal(target);
  const collectionOption = target.locator('.ant-modal [role=option]').first();
  if ((await collectionOption.count()) > 0) {
    await collectionOption.click();
  } else {
    await target.locator('.ant-modal').getByText('New collection', { exact: false }).first().click();
    const collectionInput = target.locator('.ant-modal input:visible').last();
    await collectionInput.fill('T7 Rules');
    await collectionInput.press('Enter');
  }
  await target
    .locator('.ant-modal button:visible')
    .filter({ hasText: /^Save$/ })
    .last()
    .click();

  await expect.poll(() => treeContains(wsDir, name), { timeout: 5_000 }).toBe(true);
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'oh-git-daemon-console-'));
  wsDir = path.join(root, 'ws');
  remoteDir = path.join(root, 'remote.git');
  cloneDir = path.join(root, 'clone');
  daemonGitConfig = path.join(root, 'daemon-gitconfig');
  cloneGitConfig = path.join(root, 'clone-gitconfig');
  mkdirSync(wsDir);
  writeFileSync(
    daemonGitConfig,
    `[user]\n\tname = ${OPERATOR_NAME}\n\temail = ${OPERATOR_EMAIL}\n[init]\n\tdefaultBranch = main\n`,
  );
  writeFileSync(
    cloneGitConfig,
    '[user]\n\tname = Clone Author\n\temail = clone@openheaders.io\n[init]\n\tdefaultBranch = main\n',
  );

  operatorToken = `oh_gitconsole_${randomBytes(24).toString('hex')}`;
  await spawnDaemon();

  // A distinctly-named workspace: every joined tab also carries its own
  // local "Workspace", so name-keyed pickers need an unambiguous target.
  // Minted BEFORE the claim — the claim revokes the token this rides,
  // and makes the claimant owner of every workspace the host serves.
  workspaceName = 'T7 Git Workspace';
  const created = await callTool('workspaces_create', { name: workspaceName, activate: true });
  workspaceId = (created.workspace as { id: string }).id;

  browser = await chromium.launch();
});

test.afterAll(async () => {
  await browser?.close();
  if (daemonProc && !daemonProc.killed) {
    daemonProc.kill('SIGTERM');
    await daemonExited;
  }
  // Triage context on failures — the daemon's own stdout/stderr tail.
  process.stdout.write(`[daemon] ${daemonLog.join('').split('\n').slice(-40).join('\n[daemon] ')}\n`);
});

// ── D1: the daemon is the web front door ────────────────────────────

test('D1 — the daemon serves the web bundle entry document on its bind', async () => {
  const res = await fetch(`${ORIGIN}/`);
  expect(res.status).toBe(200);
  expect(await res.text()).toContain('<div id="root">');
});

// ── D2: the first browser claims the server, lands on Administration ──

test('D2 — the first browser claims the unclaimed server at the front door and lands on Administration › Users', async () => {
  // The gate's own probe, asked from this machine: the claim is open
  // and no code is demanded of a loopback peer.
  const meta = (await (await fetch(`${ORIGIN}/auth/setup/meta`)).json()) as unknown;
  expect(meta).toEqual({ unclaimed: true, requiresCode: false });

  [adminContext, adminPage] = await openTab('admin');
  await claimServer(adminPage, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD);

  // The post-claim landing: the Users domain tab with the claimant's
  // own row, the Administration nav window brought forward beside it.
  await expect(adminPage.getByTestId('server-admin-tab')).toBeVisible();
  await expect(adminPage.getByTestId('server-admin-tab')).toContainText(ADMIN_EMAIL);
  await expect(adminPage.getByTestId('server-admin-panel')).toBeVisible();

  // The claim closed the box: the server is claimed, and the seeded
  // operator token — the only unbound credential — answers the MCP
  // route's refusal from here on. Everything below is a browser's act.
  expect((await (await fetch(`${ORIGIN}/auth/setup/meta`)).json()) as unknown).toEqual({
    unclaimed: false,
    requiresCode: false,
  });
  expect((await mcpRpc('tools/list', {})).status).toBe(401);
});

// ── D3: bind + first commit over the dispatch wire ──────────────────

test('D3 — the Git domain tab binds a daemon-side folder and lands the first commit', async () => {
  await openServerAdminSection('git');
  await adminPage.getByTestId('git-pane-path-input').fill(wsDir);
  await adminPage.getByTestId('git-pane-bind-button').click();

  await expect.poll(() => existsSync(path.join(wsDir, '.git')), { timeout: 5_000 }).toBe(true);
  await expect.poll(() => existsSync(path.join(wsDir, 'workspace.yaml')), { timeout: 5_000 }).toBe(true);

  await commitViaConsole('daemon console: initial tree');
  expect(ws('log', '-1', '--format=%s')).toBe('daemon console: initial tree');
});

// ── D4: directory users through the Users domain tab ────────────────

test('D4 — the Users tab mints two directory users with grants, passwords, and one Git email', async () => {
  await createUser(DANA_NAME, DANA_EMAIL);
  await setUserPassword(DANA_NAME, DANA_PASSWORD);

  await createUser(ELI_NAME, ELI_EMAIL);
  await setUserPassword(ELI_NAME, ELI_PASSWORD);
});

// ── D5: password login + RBAC posture ───────────────────────────────

test('D5 — Dana signs in via password, the granted workspace syncs down, the admin affordance stays hidden', async () => {
  [danaContext, danaPage] = await openTab('dana');
  await joinWithPassword(danaPage, DANA_EMAIL, DANA_PASSWORD);

  await expect.poll(() => readHostSlot(danaPage, 'oh.runtimeActive.active'), { timeout: 5_000 }).toBe(workspaceId);

  // The admin affordance is probe-gated per session — a directory user
  // sees no ⋯ on the served row at all (the server re-gates every call
  // regardless).
  await openBackendSettings(danaPage);
  await expect(danaPage.getByTestId('synced-row-menu')).toHaveCount(0);
  await danaPage.keyboard.press('Escape');
  await expect(danaPage.locator('.ant-modal-wrap:visible')).toHaveCount(0);
});

// ── D6: sole-contributor authorship ─────────────────────────────────

test('D6 — a directory user edit commits AUTHORED by them; the committer stays the operator', async () => {
  await createRuleViaEditor(danaPage, 'Dana pipeline rule');
  await commitViaConsole('daemon console: dana sole edit');

  // §11.5: sole contributor = git author (directory displayName +
  // email chain), committer = operator — the web-commit split.
  expect(ws('log', '-1', '--format=%an <%ae>')).toBe(`${DANA_NAME} <${DANA_EMAIL}>`);
  expect(ws('log', '-1', '--format=%cn <%ce>')).toBe(`${OPERATOR_NAME} <${OPERATOR_EMAIL}>`);
  expect(ws('log', '-1', '--format=%B')).not.toContain('Co-Authored-By');
});

// ── D7: the per-user Git-email knob wins the chain ──────────────────

test('D7 — a Git-email override set on the Users tab wins attribution on the next commit', async () => {
  await openServerAdminSection('users');
  await openUserRow(DANA_NAME);
  await adminPage.getByRole('button', { name: 'Set Git email' }).click();
  await settleModal(adminPage);
  await adminPage.getByTestId('server-admin-git-email-input').fill(DANA_GIT_EMAIL);
  await adminPage.getByTestId('server-admin-git-email-save').click();
  await expect(adminPage.getByTestId('server-admin-git-email-input')).toBeHidden();

  await createRuleViaEditor(danaPage, 'Dana override rule');
  await commitViaConsole('daemon console: dana gitEmail edit');
  expect(ws('log', '-1', '--format=%an <%ae>')).toBe(`${DANA_NAME} <${DANA_GIT_EMAIL}>`);
});

// ── D8: mixed batch → operator author + trailers ────────────────────

test('D8 — a two-user batch lands operator-authored with one Co-Authored-By per contributor', async () => {
  [eliContext, eliPage] = await openTab('eli');
  await joinWithPassword(eliPage, ELI_EMAIL, ELI_PASSWORD);
  await expect.poll(() => readHostSlot(eliPage, 'oh.runtimeActive.active'), { timeout: 5_000 }).toBe(workspaceId);

  await createRuleViaEditor(danaPage, 'Dana mixed rule');
  await createRuleViaEditor(eliPage, 'Eli mixed rule');
  await commitViaConsole('daemon console: mixed batch');

  const author = ws('log', '-1', '--format=%an');
  expect(author).not.toBe(DANA_NAME);
  expect(author).not.toBe(ELI_NAME);
  const body = ws('log', '-1', '--format=%B');
  expect(body).toContain(`Co-Authored-By: ${DANA_NAME} <${DANA_GIT_EMAIL}>`);
  expect(body).toContain(`Co-Authored-By: ${ELI_NAME} <${ELI_EMAIL}>`);
});

// ── D9: push/pull over a real bare remote ───────────────────────────

test('D9 — console Push establishes tracking; a foreign clone edit converges on Pull and reaches a live client', async () => {
  runGit(root, daemonGitConfig, ['init', '--bare', remoteDir]);
  ws('remote', 'add', 'origin', remoteDir);

  await openServerAdminSection('git');
  await adminPage.getByTestId('git-pane-push-button').click();
  await expect
    .poll(
      () => {
        try {
          return remote('rev-parse', 'refs/heads/main');
        } catch {
          return null;
        }
      },
      { timeout: 5_000 },
    )
    .toBe(ws('rev-parse', 'HEAD'));
  await expect(adminPage.getByTestId('git-pane-remote-line')).toContainText('in sync');

  // The "second machine": a peer clone renames Dana's rule and pushes.
  runGit(root, cloneGitConfig, ['clone', remoteDir, cloneDir]);
  const ruleFile = entityFileByName(cloneDir, 'Dana pipeline rule');
  expect(ruleFile).not.toBeNull();
  const text = readFileSync(ruleFile as string, 'utf-8');
  writeFileSync(ruleFile as string, text.replace('name: Dana pipeline rule', 'name: Renamed by clone'));
  clone('commit', '-a', '-m', 'clone: rename dana rule');
  clone('push');
  const foreignSha = clone('rev-parse', 'HEAD');

  await adminPage.getByTestId('git-pane-pull-button').click();
  await expect.poll(() => ws('rev-parse', 'HEAD'), { timeout: 5_000 }).toBe(foreignSha);
  await expect.poll(() => ws('status', '--porcelain'), { timeout: 5_000 }).toBe('');

  // The full T7 loop: the foreign edit swept into the engine and
  // reached a LIVE web client over the daemon's wire.
  await expect.poll(() => ruleInTabIdb(danaPage, 'Renamed by clone'), { timeout: 5_000 }).toBe(true);
});

// ── Hygiene ─────────────────────────────────────────────────────────

test('zero console errors across every leg', async () => {
  expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  await danaContext?.close();
  await eliContext?.close();
  await adminContext?.close();
});
