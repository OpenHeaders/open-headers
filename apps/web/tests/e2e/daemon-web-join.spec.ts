/**
 * Phase 4b B2 acceptance + the server access epic (S2–S5) — the web
 * tab joins its serving daemon:
 *
 *   1. Spawn the built `apps/daemon` bundle on `0.0.0.0` with an
 *      isolated data dir, serving the built `apps/web` bundle
 *      (`--web-root`). The token ledger + MCP settings are pre-seeded
 *      in `storage.json` (the offline `ohd show-token`
 *      equivalent, same idiom as the extension T3 gate). That token
 *      is the OPERATOR plane every wire/MCP probe below rides; the
 *      browser legs never touch it, because a browser no longer can.
 *      `daemon.json` (passed via `--config` — `--data-dir` never moves
 *      the config file) names the server; the awaiting-access screen
 *      reads that name back out.
 *   2. A fresh origin renders the LOGIN GATE (no stored session). On
 *      the unclaimed server it is the SETUP card — no pairing token is
 *      ever asked of a browser — and once a directory admin exists it
 *      is the sign-in card: a wrong password is refused in band, the
 *      right one joins and mounts the Workbench.
 *   3. Admission confers access (A2): `users.create` refuses a
 *      grant-less admission in band, and every admitted user below
 *      carries a workspace grant in the same act.
 *   4. A daemon-side rule (seeded via MCP before the join) replicates
 *      DOWN into the tab's origin IDB; an MCP rename lands in the OPEN
 *      tab live.
 *   5. Join → adopt is the WIRE's decision (A10): the daemon's active
 *      pointer is a hint, adopted when it syncs down; a rule created
 *      through the real editor flow then syncs UP (visible via MCP
 *      `rules_list`). A user whose grant is NOT the operator's pointer
 *      is adopted onto the first workspace they can read instead.
 *   6. Consume-only: the served tab boots EMPTY (seed-as-policy, A4) —
 *      no tab-invented workspace ever appears on the daemon; a
 *      workspace created from the joined tab lands ON the server (the
 *      Org-choice clamp).
 *   7. A reload skips the gate (token persisted origin-scoped) and
 *      rejoins; a non-loopback (LAN IP) origin gates and joins too.
 *   8. The operator administers the daemon FROM the tab (settings CTA →
 *      admin console reading the SERVER's workspace projection, A6 —
 *      the invite form requires a workspace + role; token minted in
 *      the UI with its show-once secret, then revoked — evicting the
 *      live peer riding it); a directory user joining with a bound
 *      token sees no admin affordance (probe-gated), while the
 *      server-side gate stands regardless.
 *   9. Zero grants gets the explained awaiting-access screen (A7) —
 *      identity line, server name, NO invented workspace — and a live
 *      grant resolves it in place through the ARMED wire adoption.
 *  10. The consent route (the client sign-in plan §14.4): a native
 *      client's sign-in parks on the daemon's OAuth server and the
 *      browser decides it on the SPA's consent card — a signed-in tab
 *      approves a device grant at once and the CLI's poll mints the
 *      session credential; "Not me" denies the next; a settled verdict
 *      shows without a session; a code grant with no session gates
 *      first, the password sign-in hands back to the card, Allow lands
 *      the tab at the client's registered redirect and only the
 *      verifier redeems the code; the built `oh login` runs the device
 *      grant end to end — a headless shell prints the link and the
 *      code, the card approves, and `cli.json` lands as
 *      `oh connect --token` leaves it.
 *  11. The claim itself, on a throwaway daemon of its own: the first
 *      browser creates the admin from loopback with no setup code,
 *      hears which paired devices that unpaired, and lands joined.
 *  12. Zero console errors across every leg; SIGTERM exits clean.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon`,
 * `pnpm turbo build --filter=@openheaders/web` and
 * `pnpm turbo build --filter=@openheaders/cli`. The daemon runs
 * under the repo's electron binary with ELECTRON_RUN_AS_NODE (the
 * monorepo's better-sqlite3 is compiled for Electron's ABI).
 */

import { type ChildProcess, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser, type BrowserContext, chromium, expect, type Page, test } from '@playwright/test';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const DAEMON_MAIN = path.join(REPO_ROOT, 'apps/daemon/dist/main.js');
const WEB_DIST = path.join(REPO_ROOT, 'apps/web/dist');
const CLI_BIN = path.join(REPO_ROOT, 'apps/cli/dist/cli.js');

// The repo's electron binary doubles as the daemon's Node runtime
// (better-sqlite3 ABI); resolve it from the package that declares it.
const electronBinary = createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))(
  'electron',
) as string;

// Port etiquette: off every prior suite's ports (18337–18339, 18443,
// 18537, 18637, 18737, 18747, plus this session's 18937 smoke).
const DAEMON_PORT = 19037;
const PROXY_PORT = 19039;
// The claim leg's throwaway daemon — a box it is allowed to take over.
const CLAIM_PORT = 19041;
// The consent leg's stand-in for the desktop app's loopback callback.
const CALLBACK_PORT = 19043;
const ORIGIN = `http://127.0.0.1:${DAEMON_PORT}`;
const MCP_URL = `${ORIGIN}/mcp`;
const DAEMON_RIG = path.join(REPO_ROOT, 'playground/daemon-rig');

const INITIALIZE_PARAMS = {
  protocolVersion: '2025-06-18',
  capabilities: {},
  clientInfo: { name: 'openheaders-web-join-client', version: '0.0.0' },
};

const EMAIL_INPUT = 'input[data-testid=login-gate-email], [data-testid=login-gate-email] input';
const PASSWORD_INPUT = 'input[data-testid=login-gate-password], [data-testid=login-gate-password] input';
const setupInput = (field: string): string =>
  `input[data-testid=login-gate-setup-${field}], [data-testid=login-gate-setup-${field}] input`;

// The admin this run signs in as. Admitted over the wire rather than
// by claiming the box, so the seeded operator token survives to drive
// every MCP and raw-wire probe; the claim gets a daemon of its own at
// the end, which it is free to take over.
const ADMIN_EMAIL = 'john@openheaders.io';
const ADMIN_PASSWORD = 'web-join-admin-2026';

// `daemon.json` names the server (A9); the awaiting-access screen and
// the daemon's Org carry this name instead of the OS hostname.
const SERVER_NAME = 'Web Join Server';

/** First non-internal IPv4 — the honest non-loopback leg. Null on airgapped machines (leg skips). */
function lanIpv4(): string | null {
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family === 'IPv4' && !addr.internal) return addr.address;
    }
  }
  return null;
}

let daemon: ChildProcess;
let proxy: ChildProcess;
let daemonExited: Promise<number | null>;
let dataDir: string;
let token: string;
let browser: Browser;
let context: BrowserContext;
let page: Page;
const daemonLog: string[] = [];
const consoleErrors: string[] = [];
// Every console line from every watched page — the wire-adoption
// assert reads the `join → adopt` INFO line out of this.
const consoleLines: string[] = [];

async function rpc(
  method: string,
  params: Record<string, unknown>,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const response = await fetch(MCP_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, json };
}

async function callTool(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { status, json } = await rpc('tools/call', { name, arguments: args });
  expect(status).toBe(200);
  const result = json.result as { isError?: boolean; content: Array<{ text: string }> };
  expect(result.isError, result.content[0]?.text).toBeFalsy();
  return JSON.parse(result.content[0]?.text ?? '{}') as Record<string, unknown>;
}

function watchConsole(target: Page, label: string): void {
  target.on('console', (msg) => {
    consoleLines.push(`[${label}] ${msg.text()}`);
    // The browser logs every non-2xx resource load; the password leg's
    // deliberate wrong-credential probe answers a uniform 401 by design.
    if (msg.type() === 'error' && !msg.text().includes('status of 401')) {
      consoleErrors.push(`[${label}] ${msg.text()}`);
    }
  });
  target.on('pageerror', (err) => consoleErrors.push(`[${label}] pageerror: ${err.message}`));
}

/** Whether `label`'s page logged the wire's one adoption of `workspaceId` (A10). */
const wireAdopted = (label: string, workspaceId: string): boolean =>
  consoleLines.some((line) => line.startsWith(`[${label}]`) && line.includes(`join → adopt ${workspaceId}`));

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

/** Drive the gate's sign-in form: the password first, then Enter from the email field. */
async function signInAtGate(target: Page, email: string, password: string): Promise<void> {
  await target.fill(PASSWORD_INPUT, password);
  await target.fill(EMAIL_INPUT, email);
  await target.press(EMAIL_INPUT, 'Enter');
}

/** Sign a fresh context in and wait for `readySelector` to land. */
async function openSignedInUntil(
  label: string,
  email: string,
  password: string,
  readySelector: string,
): Promise<[BrowserContext, Page]> {
  const ctx = await browser.newContext();
  const target = await ctx.newPage();
  watchConsole(target, label);
  await target.goto(ORIGIN);
  await target.waitForSelector(EMAIL_INPUT, { timeout: 5_000 });
  await signInAtGate(target, email, password);
  await target.waitForSelector(readySelector, { timeout: 5_000 });
  return [ctx, target];
}

/** Sign a fresh context in and wait for the Workbench to mount. */
const openSignedIn = (label: string, email: string, password: string): Promise<[BrowserContext, Page]> =>
  openSignedInUntil(label, email, password, '[aria-label="Settings menu"]');

/**
 * Admit a directory user over the operator wire with everything a
 * browser sign-in needs: an email to key on, a password, and a grant
 * so join → adopt lands somewhere. Returns the new user's id.
 */
async function admitPasswordUser(
  displayName: string,
  email: string,
  password: string,
  workspaceId: string,
  role: 'owner' | 'editor' | 'viewer',
): Promise<string> {
  // A2: the admission itself carries the grant — one act, no follow-up
  // users.grant call.
  const [created] = await adminOverWire([
    { type: 'oh.daemon.users.create', displayName, email, grants: [{ workspaceId, role }] },
  ]);
  const userId = (created.payload as { ok: true; userId: string }).userId;
  const [passworded] = await adminOverWire([{ type: 'oh.daemon.users.setPassword', userId, password }]);
  expect((passworded.payload as { ok: boolean }).ok).toBe(true);
  return userId;
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  dataDir = await mkdtemp(path.join(os.tmpdir(), 'oh-daemon-web-join-'));

  // Offline admin bootstrap: a known secret, its hash on the ledger,
  // MCP enabled for the acceptance probes.
  token = `oh_${randomBytes(32).toString('base64url')}`;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  await writeFile(
    path.join(dataDir, 'storage.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': { 'mcp.enabled': true, 'mcp.allowWrite': true },
        'oh.daemonAuthTokens': [
          {
            id: 'web-join-bootstrap-token',
            tokenHash,
            label: 'web-join e2e',
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          },
        ],
      },
      secrets: {},
    }),
  );

  // The server's name (A9). `--data-dir` does not move the config
  // file, so the file is passed explicitly.
  await writeFile(path.join(dataDir, 'daemon.json'), JSON.stringify({ serverName: SERVER_NAME }));

  daemon = spawn(
    electronBinary,
    [
      DAEMON_MAIN,
      '--config',
      path.join(dataDir, 'daemon.json'),
      '--data-dir',
      dataDir,
      '--bind-address',
      '0.0.0.0',
      '--egress-allow-own-machine',
      '--bind-port',
      String(DAEMON_PORT),
      '--web-root',
      WEB_DIST,
      // The TLS leg fronts this daemon with the rig proxy as oh.test.
      '--trusted-proxy',
      '--allowed-host',
      'oh.test',
    ],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } },
  );
  for (const stream of [daemon.stdout, daemon.stderr]) {
    stream?.on('data', (chunk: Buffer) => daemonLog.push(chunk.toString()));
  }
  daemonExited = new Promise((resolve) => daemon.once('exit', (code) => resolve(code)));

  await expect
    .poll(
      async () => {
        try {
          const res = await fetch(`${ORIGIN}/healthz`);
          return res.status;
        } catch {
          return 0;
        }
      },
      { timeout: 20_000 },
    )
    .toBe(200);

  // The rig's TLS-terminating proxy (self-signed oh.test cert, WS
  // upgrade forwarding) — the same fixture the WAN gate uses. It gives
  // the non-loopback leg a SECURE origin, which the web app requires
  // (crypto is withheld on plain-http origins off loopback).
  // `playground/` is a symlink since the repo split; Node canonicalizes
  // `import.meta.url` to the realpath, so the fixture's run-as-main
  // guard only fires when argv carries the realpath too.
  proxy = spawn(process.execPath, [await realpath(path.join(DAEMON_RIG, 'tls-proxy.mjs'))], {
    env: { ...process.env, PROXY_PORT: String(PROXY_PORT), DAEMON_PORT: String(DAEMON_PORT) },
  });
  let proxyOut = '';
  proxy.stdout?.on('data', (chunk: Buffer) => {
    proxyOut += chunk.toString();
  });
  proxy.stderr?.on('data', (chunk: Buffer) => {
    proxyOut += chunk.toString();
  });
  await expect.poll(() => proxyOut.includes('listening'), { timeout: 5_000 }).toBe(true);

  browser = await chromium.launch();
});

test.afterAll(async () => {
  await browser?.close();
  proxy?.kill('SIGTERM');
  if (daemon && daemon.exitCode === null) {
    daemon.kill('SIGTERM');
    await daemonExited;
  }
  if (test.info().status !== test.info().expectedStatus) {
    console.log(`daemon log:\n${daemonLog.join('')}`);
  }
});

// ── Daemon-side seed (before any tab joins) ─────────────────────────

let ruleUid: string;
let daemonWorkspaceIds: string[];
let daemonWorkspaceNames: Map<string, string>;

test('MCP seeds a daemon-side rule before any tab joins', async () => {
  const { status } = await rpc('initialize', INITIALIZE_PARAMS);
  expect(status).toBe(200);

  const payload = await callTool('rules_create', {
    rule: {
      name: 'Daemon web rule',
      type: 'header',
      enabled: true,
      published: true,
      conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
      action: {
        requestHeaders: [{ operation: 'override', headerName: 'X-Daemon', value: 'web-join' }],
        responseHeaders: [],
      },
    },
  });
  ruleUid = (payload.rule as { uid: string }).uid;
  expect(ruleUid).toBeTruthy();

  const workspaces = await callTool('workspaces_list', {});
  const rows = workspaces.workspaces as Array<{ id: string; name: string }>;
  daemonWorkspaceIds = rows.map((ws) => ws.id);
  daemonWorkspaceNames = new Map(rows.map((ws) => [ws.id, ws.name]));
  expect(daemonWorkspaceIds.length).toBeGreaterThan(0);
});

// ── Admission confers access (the server access plan A2) ────────────

test('admission without a workspace grant is refused in band', async () => {
  const [bare, unknownWorkspace] = await adminOverWire([
    { type: 'oh.daemon.users.create', displayName: 'No Grant', email: 'nogrant@openheaders.io', grants: [] },
    {
      type: 'oh.daemon.users.create',
      displayName: 'Bad Grant',
      email: 'badgrant@openheaders.io',
      grants: [{ workspaceId: 'not-a-workspace', role: 'viewer' }],
    },
  ]);
  // The refusal happens BEFORE the admission, so neither consumed a
  // seat and neither user exists.
  expect((bare.payload as { ok: boolean; error?: string }).ok).toBe(false);
  expect((bare.payload as { error?: string }).error).toContain('grant');
  expect((unknownWorkspace.payload as { ok: boolean; error?: string }).ok).toBe(false);
  expect((unknownWorkspace.payload as { error?: string }).error).toContain('unknown workspace');
  const [listed] = await adminOverWire([{ type: 'oh.daemon.users.list' }]);
  const users = (listed.payload as { users: Array<{ displayName: string }> }).users;
  expect(users.some((u) => u.displayName === 'No Grant' || u.displayName === 'Bad Grant')).toBe(false);
});

// ── The front door's states (the front door plan §4.1) ──────────────

test('an unclaimed server draws the setup card and asks a browser for no machine credential', async () => {
  const firstContext = await browser.newContext();
  const firstPage = await firstContext.newPage();
  watchConsole(firstPage, 'unclaimed');
  await firstPage.goto(`${ORIGIN}/`);
  await firstPage.waitForSelector('[data-testid=login-gate]', { timeout: 5_000 });

  const gate = firstPage.locator('[data-testid=login-gate]');
  await expect(gate).toContainText('Set up this server');
  // Signing in is the only way past: no local-only bypass on any
  // posture, no pairing-token field anywhere, and no `ohd` command
  // shown to a visitor who has not proved anything yet.
  expect(await firstPage.$('[data-testid=login-gate-skip]')).toBeNull();
  expect(await firstPage.$('[data-testid=login-gate-token]')).toBeNull();
  await expect(gate).not.toContainText('ohd ');
  // This browser is on the box, so the server asks it for no setup code
  // and the form draws no field for one — the dominant first run never
  // meets the code at all.
  expect(await firstPage.$('[data-testid=login-gate-setup-code]')).toBeNull();
  await expect(gate).not.toContainText('Setup code');
  // Chromium under Playwright resolves to the Chrome Web Store listing
  // and one desktop download named for this machine's OS.
  await expect(firstPage.locator('[data-testid=login-gate-client-extension]')).toHaveCount(1);
  await expect(firstPage.locator('[data-testid=login-gate-client-extension]')).toContainText('Chrome');
  await expect(firstPage.locator('[data-testid=login-gate-client-desktop]')).toHaveCount(1);

  // The daemon's own minimum, mirrored client-side: a password too
  // short to be accepted never leaves the browser.
  await firstPage.fill(setupInput('name'), 'John Doe');
  await firstPage.fill(setupInput('email'), ADMIN_EMAIL);
  await firstPage.fill(setupInput('password'), 'short');
  await firstPage.fill(setupInput('confirm'), 'short');
  await expect(firstPage.locator('[data-testid=login-gate-setup-submit]')).toBeDisabled();

  await firstContext.close();
});

test('a claimed server signs the admin in; a wrong password is refused in band', async () => {
  await admitPasswordUser('John Doe', ADMIN_EMAIL, ADMIN_PASSWORD, daemonWorkspaceIds[0], 'owner');
  const [adminIsAdmin] = await adminOverWire([{ type: 'oh.daemon.users.list' }]);
  const adminRow = (adminIsAdmin.payload as { users: Array<{ userId: string; email?: string }> }).users.find(
    (u) => u.email === ADMIN_EMAIL,
  );
  expect(adminRow).toBeDefined();
  const [promoted] = await adminOverWire([
    { type: 'oh.daemon.users.setDaemonAdmin', userId: adminRow?.userId, allowed: true },
  ]);
  expect((promoted.payload as { ok: boolean }).ok).toBe(true);

  context = await browser.newContext();
  page = await context.newPage();
  watchConsole(page, 'loopback');
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector('[data-testid=login-gate]', { timeout: 5_000 });
  await expect(page.locator('[data-testid=login-gate]')).toContainText('Sign in to this server');
  expect(await page.$('[data-testid=login-gate-token]')).toBeNull();

  await signInAtGate(page, ADMIN_EMAIL, 'not-the-password');
  await page.waitForSelector('[data-testid=login-gate-error]', { timeout: 5_000 });
  await expect(page.locator('[data-testid=login-gate-error]')).toContainText('Sign-in failed');

  await signInAtGate(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.waitForSelector('[data-testid=login-gate]', { state: 'detached', timeout: 5_000 });

  // A session persisted origin-scoped, only after the WELCOME accepted
  // it — and it is NOT the operator's bootstrap token.
  const session = (await readHostSlot(page, 'oh.webBackendToken')) as string | null;
  expect(session).toBeTruthy();
  expect(session).not.toBe(token);
  const joined = (await readHostSlot(page, 'oh.joinedOrgs')) as Array<{ backendId: string }> | null;
  expect(joined?.map((row) => row.backendId)).toEqual(['web-serving-daemon']);
});

// ── Down-sync + live replication ────────────────────────────────────

test('the daemon rule synced down and an MCP rename replicates live', async () => {
  await expect.poll(() => ruleInTabIdb(page, 'Daemon web rule'), { timeout: 5_000 }).toBe(true);

  await callTool('rules_update', { uid: ruleUid, updates: { name: 'Daemon web rule v2' } });
  await expect.poll(() => ruleInTabIdb(page, 'Daemon web rule v2'), { timeout: 5_000 }).toBe(true);
});

// ── No inbound echo of the catch-up stream ──────────────────────────

test('the catch-up stream is not echoed back to the daemon', async () => {
  // Up to here the tab has only CONSUMED: the join's catch-up plus the
  // live rename came down, and the user created nothing in the tab.
  // Every wire-inbound envelope the daemon applies stamps a
  // workspace.write audit line — and the pin is EXACTLY ZERO of them:
  // post-adoption initialization no longer mints (the consumed-
  // workspace default-collection guard) and layout-state is host-local
  // (never crosses). Before those, the tab's post-adoption bookkeeping
  // put 1–2 lines here; before origin-aware forwarding, it re-uploaded
  // the ENTIRE catch-up stream (snapshot re-seed + delta echo) — 15+
  // lines in a burst right after the join.
  await page.waitForTimeout(500);
  const audits = daemonLog
    .join('')
    .split('\n')
    .filter((line) => line.includes('workspace.write'));
  expect(audits.length, audits.join('\n')).toBe(0);
});

// ── Join → adopt + upward sync through the real editor flow ─────────

test('join adopted the daemon workspace and a tab-created rule syncs up', async () => {
  // The gate flow mounts only after adoption promoted the daemon's
  // workspace, so the first tab's editing scope is the adopted one.
  await expect
    .poll(async () => {
      const active = await readHostSlot(page, 'oh.runtimeActive.active');
      return daemonWorkspaceIds.includes(active as string);
    })
    .toBe(true);

  // The promotion was the WIRE's one adoption (A10), not the
  // mount-plane safety net — the controller logs the decision.
  const adopted = (await readHostSlot(page, 'oh.runtimeActive.active')) as string;
  expect(wireAdopted('loopback', adopted), consoleLines.join('\n')).toBe(true);

  // The command palette's New Block Rule command — the keyboard path
  // into a draft (the empty state's Create rule menu nests templated
  // types in hover submenus, which a headless pointer cannot hold).
  await page.getByRole('button', { name: 'Search or run a command', exact: false }).first().click();
  const palette = page.getByPlaceholder('Search rules, collections, or type > for commands...');
  await palette.fill('New Block Rule');
  await page.getByText('New Block Rule', { exact: true }).filter({ visible: true }).first().click();
  await page.waitForSelector('input[value^="New Block Rule"]', { timeout: 5_000 });
  await page
    .locator('button:visible')
    .filter({ hasText: /^Save$/ })
    .first()
    .click();

  // Save dialog: Save arms only once a target collection is chosen.
  // The adopted workspace already carries the daemon's collection —
  // pick it; fall back to creating one inline on an empty workspace.
  await page.waitForSelector('.ant-modal', { timeout: 5_000 });
  const collectionOption = page.locator('.ant-modal [role=option]').first();
  if ((await collectionOption.count()) > 0) {
    await collectionOption.click();
  } else {
    await page.locator('.ant-modal').getByText('New collection', { exact: false }).first().click();
    const collectionInput = page.locator('.ant-modal input:visible').last();
    await collectionInput.fill('Web Join');
    await collectionInput.press('Enter');
  }
  await page
    .locator('.ant-modal button:visible')
    .filter({ hasText: /^Save$/ })
    .last()
    .click();

  await expect
    .poll(
      async () => {
        const rules = await callTool('rules_list', {});
        return (rules.rules as Array<{ name: string }>).some((r) => r.name === 'New Block Rule');
      },
      { timeout: 5_000 },
    )
    .toBe(true);
});

// ── Consume-only upward semantics ───────────────────────────────────

test('the joined tab invents no workspace on the daemon', async () => {
  // Seed-as-policy (A4): the served tab boots EMPTY — the gate flow
  // never minted a local workspace, so there is nothing local to leak
  // and the daemon's set is exactly what it seeded itself.
  const workspaces = await callTool('workspaces_list', {});
  const ids = (workspaces.workspaces as Array<{ id: string }>).map((ws) => ws.id);
  expect(ids.sort()).toEqual([...daemonWorkspaceIds].sort());
});

// ── Reload: no gate, auto-rejoin ────────────────────────────────────

test('a reload skips the gate and rejoins with the daemon data present', async () => {
  await page.reload();
  await page.waitForTimeout(1500);
  expect(await page.$('[data-testid=login-gate]')).toBeNull();
  await expect.poll(() => ruleInTabIdb(page, 'Daemon web rule v2'), { timeout: 5_000 }).toBe(true);
  await context.close();
});

// ── The admin console (peer admin plane end-to-end) ─────────────────

/**
 * Drive the daemon's gated peer admin plane over a raw operator wire
 * (Node's global WebSocket): HELLO with the pre-seeded operator token,
 * then request/response on the `<type>:response` idiom.
 */
async function adminOverWire(calls: Array<Record<string, unknown>>): Promise<Array<Record<string, unknown>>> {
  const socket = new WebSocket(`ws://127.0.0.1:${DAEMON_PORT}`);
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
      nodeId: 'e2e-admin-wire',
      workspaceId: 'e2e-admin-wire',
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
}

/**
 * Open Settings → Backup and Sync › Sync on `target` via the topbar
 * gear menu. Backup and Sync is a root whose children (the always-on
 * card lives on Sync) appear in the tree only around an active
 * descendant, so the walk goes through the landing page.
 */
async function openBackendSettings(target: Page): Promise<void> {
  await target.click('[aria-label="Settings menu"]');
  await target.click('text=Settings…');
  await target.locator('.settings-category-nav').getByRole('button', { name: 'Backup and Sync', exact: true }).click();
  await target.getByRole('button', { name: 'Sync', exact: true }).filter({ visible: true }).click();
}

/**
 * Show one Administration domain from the dock strip's nav rows. The
 * settings CTA lands on the Users domain; every other domain (Paired
 * devices, Git, Audit, Server) is a page of the same one tab, named by
 * its row in the Administration tool window — no everything-page.
 */
async function openServerAdminSection(target: Page, section: 'devices' | 'ended' | 'git' | 'audit'): Promise<void> {
  const strip = target.locator('[data-tool-window="server-admin"]').first();
  if ((await strip.getAttribute('aria-selected')) !== 'true') await strip.click();
  await target.click(`[data-testid=server-admin-panel-${section}]`);
}

test('admin console: the server projection feeds the invite, and users and devices are managed from the tab; a directory user sees no admin CTA', async () => {
  // Admin context — fresh storage, signed in with the password. The
  // console reaches the gated plane on the `daemon.admin` role, not on
  // an operator credential the browser never sees.
  const [operatorContext, operatorPage] = await openSignedIn('admin-console', ADMIN_EMAIL, ADMIN_PASSWORD);

  // Settings → Backup and Sync › Sync → the served row's ⋯ → the
  // probe-gated Administer item → the Users domain tab.
  await openBackendSettings(operatorPage);
  // The row's state is the wire's own slot, the same fact the status
  // popover reads — never a stale "connecting" over a synced wire.
  await expect(operatorPage.locator('[data-testid=synced-row-status]')).toHaveText('Connected', { timeout: 5_000 });
  await operatorPage.click('[data-testid=synced-row-menu]');
  await operatorPage.click('[data-testid=open-daemon-admin]');
  await expect(operatorPage.locator('[data-testid=server-admin-tab]')).toBeVisible();

  const seededName = daemonWorkspaceNames.get(daemonWorkspaceIds[0]) ?? '';
  expect(seededName).not.toBe('');

  // Admit Alice through the console UI — the whole write path runs
  // over the wire into the daemon's gated plane, and the invite
  // carries the mandatory workspace + role (A2) and the mandatory
  // email (the client sign-in plan D5: every sign-in route joins on
  // it). The workspace select offers the SERVER's projection by name
  // (A6), never the tab's own mirror.
  await operatorPage.click('[data-testid=server-admin-add-open]');
  await operatorPage.fill(
    'input[data-testid=server-admin-add-name], [data-testid=server-admin-add-name] input',
    'Alice',
  );
  await operatorPage.fill(
    'input[data-testid=server-admin-add-email], [data-testid=server-admin-add-email] input',
    'alice@openheaders.io',
  );
  await operatorPage.click('[data-testid=server-admin-add-workspace]');
  const workspaceOption = operatorPage.locator('.ant-select-item-option', { hasText: seededName }).first();
  await expect(workspaceOption).toBeVisible();
  await workspaceOption.click();
  await operatorPage.click('[data-testid=server-admin-add-user]');
  const aliceRow = operatorPage.locator('[data-testid^=server-admin-user-]', { hasText: 'Alice' });
  await expect(aliceRow).toBeVisible();
  // The admission landed, so its dialog is gone; and the reader's own
  // row, the administrator's, is the one that says so.
  await expect(operatorPage.locator('[data-testid=server-admin-add-name]')).toBeHidden();
  const ownRow = operatorPage.locator('[data-testid^=server-admin-user-]', { hasText: ADMIN_EMAIL });
  await expect(ownRow.getByText('You', { exact: true })).toBeVisible();
  await expect(aliceRow.getByText('You', { exact: true })).toHaveCount(0);
  // The row under the pointer, and the column the list is sorted by, are
  // tinted over the page's own ground — never painted over it. Each is
  // read once it has stopped changing.
  const aliceGround = (): Promise<string> =>
    aliceRow.evaluate((row) =>
      [row, ...row.querySelectorAll(':scope > [role=cell]')]
        .map((part) => getComputedStyle(part).backgroundColor)
        .join(' | '),
    );
  const settledGround = async (): Promise<string> => {
    let last = await aliceGround();
    for (let read = 0; read < 30; read++) {
      await operatorPage.waitForTimeout(100);
      const next = await aliceGround();
      if (next === last) return next;
      last = next;
    }
    return last;
  };
  const lastSeenHead = operatorPage.locator('[data-testid=server-admin-tab] [role=columnheader]', {
    hasText: 'Last seen',
  });
  const atRest = await settledGround();
  await aliceRow.hover();
  await expect.poll(aliceGround).not.toBe(atRest);
  expect(await settledGround()).not.toContain('rgb(0, 0, 0)');
  await lastSeenHead.click();
  await operatorPage.mouse.move(0, 0);
  expect(await settledGround()).not.toContain('rgb(0, 0, 0)');
  // Two more presses put the list back in its own order.
  await lastSeenHead.click();
  await lastSeenHead.click();
  // The grant tag resolves the workspace NAME through the projection —
  // the raw-uuid symptom (Q2) stays closed.
  await expect(aliceRow).toContainText(seededName);
  await expect(aliceRow).not.toContainText(daemonWorkspaceIds[0]);

  // A user's roles wait for Save, as an editor's changes do. A switch
  // moved writes nothing: the page's Save lights, and the tab says it
  // holds unsaved work.
  const aliceId = ((await aliceRow.getAttribute('data-testid')) ?? '').replace('server-admin-user-', '');
  const serverAlice = async (): Promise<{ mayCreateWorkspaces: boolean; isDaemonAdmin: boolean; role: string }> => {
    const [directory] = await adminOverWire([{ type: 'oh.daemon.users.list' }]);
    const { users } = directory.payload as {
      users: Array<{
        userId: string;
        mayCreateWorkspaces: boolean;
        isDaemonAdmin: boolean;
        grants: Array<{ workspaceId: string; role: string }>;
      }>;
    };
    const alice = users.find((user) => user.userId === aliceId);
    return {
      mayCreateWorkspaces: alice?.mayCreateWorkspaces === true,
      isDaemonAdmin: alice?.isDaemonAdmin === true,
      role: alice?.grants.find((grant) => grant.workspaceId === daemonWorkspaceIds[0])?.role ?? '',
    };
  };
  // By her id: once her row is open, her email in it answers to her name too.
  const aliceLine = operatorPage.locator(`[data-testid=server-admin-user-${aliceId}]`);
  // The editors' own Save, in the page's header row.
  const usersSave = operatorPage.locator('[data-testid=server-admin-users] .rules-editor-header-actions button', {
    hasText: /^Saved?$/,
  });
  const tabUnsaved = operatorPage.locator('[data-tab-id^="server-admin"] .rules-tab-unsaved');
  await expect(usersSave).toHaveText('Saved');
  await expect(usersSave).toBeDisabled();
  await aliceLine.click();
  await operatorPage.click(`[data-testid=server-admin-role-create-${aliceId}]`);
  await expect(usersSave).toHaveText('Save');
  await expect(tabUnsaved).toHaveCount(1);
  await expect(aliceLine.locator('[data-testid=oh-setting-unsaved-dot]')).toHaveCount(1);
  expect(await serverAlice()).toEqual({ mayCreateWorkspaces: false, isDaemonAdmin: false, role: 'viewer' });

  // Save sends it; what landed is no longer unsaved, on the page or on the tab.
  await usersSave.click();
  await expect(usersSave).toHaveText('Saved');
  await expect(tabUnsaved).toHaveCount(0);
  expect((await serverAlice()).mayCreateWorkspaces).toBe(true);

  // A role chosen in its box and put back by hand was never written: nothing is left to save.
  const aliceRole = operatorPage.locator(`[data-testid=server-admin-grant-role-${aliceId}-${daemonWorkspaceIds[0]}]`);
  const pickRole = async (label: string): Promise<void> => {
    await aliceRole.click();
    await operatorPage
      .locator(`.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option[title="${label}"]`)
      .click();
  };
  await pickRole('Owner');
  await expect(usersSave).toHaveText('Save');
  await pickRole('Viewer');
  await expect(usersSave).toHaveText('Saved');
  await expect(tabUnsaved).toHaveCount(0);
  expect((await serverAlice()).role).toBe('viewer');

  // The draft is the tab's: it outlives a move to another of its pages…
  await pickRole('Editor');
  await openServerAdminSection(operatorPage, 'audit');
  await expect(tabUnsaved).toHaveCount(1);
  await operatorPage.click('[data-testid=server-admin-panel-users]');
  await expect(usersSave).toHaveText('Save');
  // …and closing the tab asks first, as closing any editor does. "Don't
  // save" drops the draft with the tab: nothing was written.
  await operatorPage.locator('[data-tab-id^="server-admin"] .rules-tab-close').click();
  await expect(operatorPage.getByRole('dialog', { name: 'Save changes?' })).toContainText(
    'Administration has unsaved changes.',
  );
  await operatorPage.getByRole('button', { name: 'Don’t save' }).click();
  await expect(operatorPage.locator('[data-tab-id^="server-admin"]')).toHaveCount(0);
  expect((await serverAlice()).role).toBe('viewer');

  // Opened again, the page is clean; a role changed and kept by "Save
  // changes" on close is written.
  await operatorPage.click('[data-testid=server-admin-panel-users]');
  await expect(usersSave).toHaveText('Saved');
  await aliceLine.click();
  await pickRole('Editor');
  await operatorPage.locator('[data-tab-id^="server-admin"] .rules-tab-close').click();
  await operatorPage.getByRole('button', { name: 'Save changes' }).click();
  await expect(operatorPage.locator('[data-tab-id^="server-admin"]')).toHaveCount(0);
  await expect.poll(async () => (await serverAlice()).role).toBe('editor');
  await operatorPage.click('[data-testid=server-admin-panel-users]');
  await expect(aliceLine).toContainText('Editor');

  // The Git domain lists the server's workspace set too (A6): the
  // server's first workspace has a line there, by name.
  await openServerAdminSection(operatorPage, 'git');
  await expect(operatorPage.locator('[data-testid=server-admin-git-list]')).toContainText(seededName);

  // Device management on the Paired devices page: generate a token
  // from its dialog — which asks what it connects, who it is for and
  // its name first, then shows the secret exactly once with what to do
  // with it — then revoke it and watch the daemon evict the live peer
  // riding it.
  await openServerAdminSection(operatorPage, 'devices');
  await expect(operatorPage.locator('[data-testid=server-admin-devices]')).toBeVisible();
  await operatorPage.click('[data-testid=server-admin-devices-generate]');
  // Nothing is made of nothing in particular: the dialog stays until it is told what and for whom.
  await operatorPage.click('[data-testid=server-admin-generate-submit]');
  await expect(operatorPage.getByText('Pick what you are connecting.')).toBeVisible();
  await expect(operatorPage.getByText('Pick who it is for.')).toBeVisible();
  await operatorPage.click('[data-testid=server-admin-generate-kind-cli]');
  await operatorPage.click('[data-testid="server-admin-generate-owner-option-oh:nobody"]');
  await expect(operatorPage.locator('[data-testid=server-admin-generate-owner-says]')).toContainText(
    'connects as the server itself',
  );
  const generateName = operatorPage.locator(
    'input[data-testid=server-admin-generate-name], [data-testid=server-admin-generate-name] input',
  );
  await generateName.fill('console device');
  await operatorPage.click('[data-testid=server-admin-generate-submit]');
  const secretLine = operatorPage.locator('[data-testid=server-admin-made-secret]');
  await expect(secretLine).toBeVisible();
  const consoleSecret = (await secretLine.textContent()) ?? '';
  expect(consoleSecret.length).toBeGreaterThan(0);
  // A command line's token goes by a command: the one line carries this server's address and the token.
  await expect(operatorPage.locator('[data-testid=server-admin-made-command]')).toHaveText(
    `oh connect --daemon ${new URL(operatorPage.url()).origin} --token ${consoleSecret}`,
  );
  await operatorPage.click('[data-testid=server-admin-generate-saved]');
  await expect(secretLine).toBeHidden();
  await expect(generateName).toBeHidden();

  // The UI-minted secret admits a real peer over a raw wire.
  const [consoleTokens] = await adminOverWire([{ type: 'oh.daemon.tokens.list' }]);
  const consoleRow = (consoleTokens.payload as { tokens: Array<{ id: string; label?: string }> }).tokens.find(
    (t) => t.label === 'console device',
  );
  expect(consoleRow).toBeDefined();
  const deviceSocket = new WebSocket(`ws://127.0.0.1:${DAEMON_PORT}`);
  const deviceWelcome = new Promise<{ accepted?: boolean }>((resolve) => {
    deviceSocket.addEventListener('message', (event) => {
      const frame = JSON.parse(String(event.data)) as { type: string; accepted?: boolean };
      if (frame.type === 'oh.sync.welcome') resolve(frame);
    });
  });
  await new Promise<void>((resolve, reject) => {
    deviceSocket.addEventListener('open', () => resolve(), { once: true });
    deviceSocket.addEventListener('error', () => reject(new Error('device wire failed to open')), { once: true });
  });
  deviceSocket.send(
    JSON.stringify({
      type: 'oh.sync.hello',
      protocolVersion: 1,
      role: 'web',
      nodeId: 'e2e-console-minted-device',
      workspaceId: 'e2e-console-minted-device',
      agent: '@openheaders/web@e2e',
      authToken: consoleSecret,
    }),
  );
  expect((await deviceWelcome).accepted).toBe(true);
  const deviceClosed = new Promise<void>((resolve) => {
    deviceSocket.addEventListener('close', () => resolve(), { once: true });
  });

  // The page's next read of the ledger has the peer: its line under
  // Devices says it is connected, and what its hello said it is.
  const consoleLine = operatorPage.locator(
    `[data-testid=server-admin-devices-list-devices] [data-testid=server-admin-device-row-${consoleRow?.id}]`,
  );
  const consoleState = operatorPage.locator(`[data-testid=server-admin-device-state-${consoleRow?.id}]`);
  await expect(consoleState).toHaveAttribute('data-state', 'connected', { timeout: 8_000 });
  await expect(consoleLine).toContainText('console device');
  await expect(consoleLine).toContainText('Browser tab');

  // Revoke from the page — the live socket is evicted (persist-before-
  // evict on the daemon side), and the line leaves Devices for the page
  // of the lines that ended, one more in the nav, where it reads Revoked.
  const endedCount = operatorPage.locator('[data-testid=server-admin-panel-ended-count]');
  const endedBefore = Number(await endedCount.textContent());
  await operatorPage.click(`[data-testid=server-admin-device-revoke-${consoleRow?.id}]`);
  await operatorPage.click('.ant-popconfirm button:has-text("Revoke")');
  await deviceClosed;
  await expect(consoleLine).toHaveCount(0);
  await expect(endedCount).toHaveText(String(endedBefore + 1));
  await openServerAdminSection(operatorPage, 'ended');
  await expect(consoleState).toHaveAttribute('data-state', 'revoked');
  await expect(
    operatorPage.locator(
      `[data-testid=server-admin-devices-list-ended] [data-testid=server-admin-device-row-${consoleRow?.id}]`,
    ),
  ).toContainText('Revoked');

  // The Audit domain: the operator's own admin calls above are
  // enforcement rows, and each gated connect (this tab's join included)
  // stamped a distinguishable Admission row.
  await openServerAdminSection(operatorPage, 'audit');
  const audit = operatorPage.locator('[data-testid=server-admin-audit-list]');
  const auditLines = audit.locator('[data-testid^=server-admin-audit-row-]');
  await operatorPage.click('[data-testid=server-admin-audit-refresh]');
  // The newest line is the read of the log itself: an admin call, allowed.
  await expect(auditLines.first()).toContainText('Admin plane');
  await expect(auditLines.first()).toContainText('daemon.admin');
  await expect(auditLines.first().locator('[data-outcome=allow]')).toBeVisible();
  // The server narrows the log by a head's pick: by kind, the first line is an Admission.
  await operatorPage.click('[data-testid=server-admin-filter-event]');
  await operatorPage.click('[data-testid="server-admin-filter-event-value-daemon.admission"]');
  await operatorPage.keyboard.press('Escape');
  await expect(auditLines.first()).toContainText('Admission (connect)');
  await expect(auditLines.first().locator('[data-outcome=allow]')).toBeVisible();
  await expect(audit).not.toContainText('Admin plane');

  // Every domain above was a page of the ONE Administration tab. The
  // panel leads with the Workspace group — the server speaks for the
  // shown workspace — whose Roles and permissions opens in that same tab.
  await expect(operatorPage.locator('[data-tab-id^="server-admin"]')).toHaveCount(1);
  await expect(operatorPage.locator('[data-testid=server-admin-panel-group-heading-organization]')).toContainText(
    'Organization',
  );
  await expect(operatorPage.locator('[data-testid=server-admin-panel] [data-testid=desktop-app-badge]')).toHaveCount(0);
  await operatorPage.click('[data-testid=server-admin-panel-group-workspace] [data-testid=server-admin-panel-roles]');
  await expect(operatorPage.locator('[data-testid=administration-page-roles]')).toBeVisible();
  await expect(operatorPage.locator('[data-tab-id^="server-admin"]')).toHaveCount(1);

  // The tab has the calls of the workspace's own pages: its members and
  // who can see it stand before the roles, each a page of that same tab.
  await expect(operatorPage.locator('[data-testid=server-admin-panel-group-workspace] .rules-sidebar-item')).toHaveText(
    ['Members', 'Access', 'Roles and permissions'],
  );
  await operatorPage.click('[data-testid=server-admin-panel-members]');
  await expect(operatorPage.locator('[data-testid=workspace-members-list] [role=row]').first()).toBeVisible();
  await operatorPage.click('[data-testid=server-admin-panel-access]');
  await expect(
    operatorPage.locator('[data-testid=workspace-access-choices], [data-testid=workspace-access-fact]'),
  ).toBeVisible();
  await expect(operatorPage.locator('[data-tab-id^="server-admin"]')).toHaveCount(1);

  // A panel left open comes back open: the layout keeps the window's
  // place while the reload's probe is still out. The window is made wide
  // first — a narrow one collapses the left side on every load.
  await operatorPage.setViewportSize({ width: 1512, height: 862 });
  await operatorPage.reload();
  await expect(operatorPage.locator('[data-testid=server-admin-panel]')).toBeVisible({ timeout: 15_000 });
  await expect(operatorPage.locator('[data-tool-window="server-admin"]').first()).toHaveAttribute(
    'aria-selected',
    'true',
  );

  await operatorContext.close();

  // The Users domain admitted Alice without an email (its one optional
  // field); a browser sign-in keys on an email, so the plain-user leg
  // rides a wire-admitted user carrying one.
  const [listed] = await adminOverWire([{ type: 'oh.daemon.users.list' }]);
  const users = (listed.payload as { users: Array<{ userId: string; displayName: string }> }).users;
  expect(users.some((u) => u.displayName === 'Alice')).toBe(true);
  await admitPasswordUser('Ada Lovelace', 'ada@openheaders.io', 'ada-first-password', daemonWorkspaceIds[0], 'viewer');

  // A plain directory user: the Workbench mounts on the granted
  // workspace, and the backend card shows NO admin CTA (the probe
  // answered false over the same wire).
  const [aliceContext, alicePage] = await openSignedIn('plain-user', 'ada@openheaders.io', 'ada-first-password');

  // A member who does not administer the server still has Administration:
  // the Workspace group alone, each page read and nothing on it that
  // changes the workspace — she is a viewer.
  await alicePage.locator('[data-tool-window="server-admin"]').first().click();
  await expect(alicePage.locator('[data-testid=server-admin-panel] .rules-sidebar-item')).toHaveText([
    'Members',
    'Access',
    'Roles and permissions',
  ]);
  await expect(alicePage.locator('[data-testid=server-admin-panel-group-organization]')).toHaveCount(0);
  await alicePage.click('[data-testid=server-admin-panel-members]');
  await expect(alicePage.locator('[data-testid^=workspace-members-role-word-]').first()).toBeVisible();
  await expect(alicePage.locator('[data-testid=workspace-members-add-open]')).toHaveCount(0);
  await expect(alicePage.locator('[data-testid^=workspace-members-remove-]')).toHaveCount(0);
  await alicePage.click('[data-testid=server-admin-panel-access]');
  await expect(alicePage.locator('[data-testid=workspace-access-fact]')).toBeVisible();
  await expect(alicePage.locator('[data-testid=workspace-access-choices]')).toHaveCount(0);
  await alicePage.click('[data-testid=server-admin-panel-roles]');
  await expect(alicePage.locator('[data-testid=administration-page-roles]')).toBeVisible();
  // Her panel, left open, comes back open (in a window wide enough that
  // the left side is not collapsed on load).
  await alicePage.setViewportSize({ width: 1512, height: 862 });
  await alicePage.reload();
  await expect(alicePage.locator('[data-testid=server-admin-panel-group-workspace]')).toBeVisible({ timeout: 15_000 });

  await openBackendSettings(alicePage);
  await expect(alicePage.locator('text=Always on').first()).toBeVisible();
  expect(await alicePage.$('[data-testid=synced-row-menu]')).toBeNull();
  await aliceContext.close();
});

// ── The zero-grant landing (A7 + A10) ───────────────────────────────

test('zero grants: the awaiting-access screen stands, then a live grant resolves it through the wire adoption', async () => {
  // A fresh directory user who can sign in and holds ZERO grants. The
  // A2 mandate means the admission carries a grant, so the zero-grant
  // state is reached the sanctioned way (A7): admit-with-grant, then
  // the admin revokes everything.
  const zoeId = await admitPasswordUser(
    'Zoe',
    'zoe@openheaders.io',
    'zoe-first-password',
    daemonWorkspaceIds[0],
    'viewer',
  );
  const [revoked] = await adminOverWire([
    { type: 'oh.daemon.users.revokeGrant', userId: zoeId, workspaceId: daemonWorkspaceIds[0] },
  ]);
  expect((revoked.payload as { ok: boolean }).ok).toBe(true);

  // The served tab is a replica (A4): with nothing granted there is
  // nothing to invent, so the sign-in lands on the explained screen,
  // not a Workbench over a fabricated workspace.
  const [zoeContext, zoePage] = await openSignedInUntil(
    'zero-grant-zoe',
    'zoe@openheaders.io',
    'zoe-first-password',
    '[data-testid=awaiting-access-screen]',
  );

  // The screen names the configured server (A9) and who is signed in —
  // the ungated `admin.status` probe answers the caller's own identity.
  await expect(zoePage.locator('[data-testid=awaiting-access-screen]')).toContainText(SERVER_NAME);
  const identity = zoePage.locator('[data-testid=awaiting-access-identity]');
  await expect(identity).toContainText('Zoe');
  await expect(identity).toContainText('zoe@openheaders.io');
  await expect(zoePage.locator('[data-testid=awaiting-access-sign-out]')).toBeVisible();

  // The empty boot is honest: no workspace exists in the tab store and
  // no active pointer was set (the A8 seed fires only on a
  // NEVER-JOINED offline mount, and this tab is joined).
  expect(await readHostSlot(zoePage, 'oh.runtimeActive.active')).toBeNull();
  const tabWorkspaces = (await readHostSlot(zoePage, 'oh.workspaces')) as unknown[] | null;
  expect(tabWorkspaces ?? []).toEqual([]);

  // Grant viewer while her tab stays open — the daemon's grant-time
  // offer re-fans the workspace row down the already-connected wire,
  // and the STILL-ARMED wire adoption (a zero-grant join never
  // disarms) promotes it the moment it syncs.
  const grantedWorkspaceId = daemonWorkspaceIds[0];
  const [granted] = await adminOverWire([
    { type: 'oh.daemon.users.grant', userId: zoeId, workspaceId: grantedWorkspaceId, role: 'viewer' },
  ]);
  expect((granted.payload as { ok: boolean }).ok).toBe(true);

  // The screen resolves in place — no reload — onto an active pointer
  // set by the WIRE adoption, not the mount-plane safety net.
  await zoePage.waitForSelector('[data-testid=awaiting-access-screen]', { state: 'detached', timeout: 5_000 });
  await zoePage.waitForSelector('[aria-label="Settings menu"]', { timeout: 5_000 });
  await expect.poll(() => readHostSlot(zoePage, 'oh.runtimeActive.active')).toBe(grantedWorkspaceId);
  await expect.poll(() => wireAdopted('zero-grant-zoe', grantedWorkspaceId)).toBe(true);

  await zoeContext.close();
});

test('zero grants as a server admin: the Workbench names the posture, and Open Administration lands on the Users tab', async () => {
  // Zoe, granted viewer at the end of the last leg, becomes a server
  // admin with NOTHING granted (the seat cap forbids a sixth user). An
  // admin is not gated — admin ≠ data access — so the Workbench mounts
  // over zero workspaces and names the one surface the role carries.
  // The row hands the opener a click, never a section: the tab must
  // still be the Users domain.
  const [listed] = await adminOverWire([{ type: 'oh.daemon.users.list' }]);
  const zoe = (listed.payload as { users: Array<{ userId: string; email: string | null }> }).users.find(
    (u) => u.email === 'zoe@openheaders.io',
  );
  expect(zoe).toBeTruthy();
  const zoeId = (zoe as { userId: string }).userId;
  const [promoted] = await adminOverWire([{ type: 'oh.daemon.users.setDaemonAdmin', userId: zoeId, allowed: true }]);
  expect((promoted.payload as { ok: boolean }).ok).toBe(true);
  const [revoked] = await adminOverWire([
    { type: 'oh.daemon.users.revokeGrant', userId: zoeId, workspaceId: daemonWorkspaceIds[0] },
  ]);
  expect((revoked.payload as { ok: boolean }).ok).toBe(true);

  const [zoeContext, zoePage] = await openSignedInUntil(
    'zero-grant-admin',
    'zoe@openheaders.io',
    'zoe-first-password',
    '[data-testid=zero-workspace-admin-empty]',
  );
  await zoePage.click('[data-testid=zero-workspace-admin-open-server-admin]');
  await expect(zoePage.locator('[data-testid=server-admin-tab]')).toBeVisible({ timeout: 5_000 });
  await expect(zoePage.locator('[data-testid^=server-admin-user-]', { hasText: 'Zoe' })).toBeVisible({
    timeout: 5_000,
  });
  await zoeContext.close();
});

// ── Adoption targets the user's access, not the operator's pointer ──

test('a user granted only a non-active workspace is adopted onto it, never the daemon hint', async () => {
  // A second daemon workspace the operator never switches to: the
  // daemon's active pointer (the WELCOME hint) stays the seeded one.
  const created = await callTool('workspaces_create', { name: 'Wire Adoption Target' });
  const targetId = (created.workspace as { id: string }).id;
  expect(targetId).toBeTruthy();
  expect(daemonWorkspaceIds).not.toContain(targetId);

  await admitPasswordUser('Bob', 'bob@openheaders.io', 'bob-first-password', targetId, 'editor');

  // Bob's hint never syncs down — he holds no grant on it — so once
  // the `__global__` catch-up SYNCED, the wire adopts the first
  // workspace HE can read (A10).
  const [bobContext, bobPage] = await openSignedIn('grant-not-pointer', 'bob@openheaders.io', 'bob-first-password');
  await expect.poll(() => readHostSlot(bobPage, 'oh.runtimeActive.active')).toBe(targetId);
  await expect.poll(() => wireAdopted('grant-not-pointer', targetId)).toBe(true);
  const adoptionLine = consoleLines.find(
    (line) => line.startsWith('[grant-not-pointer]') && line.includes(`join → adopt ${targetId}`),
  );
  expect(adoptionLine).toContain('first in sort order');
  await bobContext.close();
});

// ── The served create path lands on the server (the Org clamp) ──────

test('a workspace created from the joined tab is created on the server', async () => {
  // Workspace creation is role-gated server-side — confer it on the
  // admin first.
  const [listed] = await adminOverWire([{ type: 'oh.daemon.users.list' }]);
  const adminRow = (listed.payload as { users: Array<{ userId: string; email?: string }> }).users.find(
    (u) => u.email === ADMIN_EMAIL,
  );
  const [allowed] = await adminOverWire([
    { type: 'oh.daemon.users.setCreateWorkspaces', userId: adminRow?.userId, allowed: true },
  ]);
  expect((allowed.payload as { ok: boolean }).ok).toBe(true);

  // Drive the real create flow: switcher → Manage workspaces → New
  // workspace. On the joined web host the Org choice is clamped to the
  // server (S5b), so the create syncs UP and the daemon's own list
  // gains the workspace — never an unsyncable browser-Org island.
  const [creatorContext, creatorPage] = await openSignedIn('served-create', ADMIN_EMAIL, ADMIN_PASSWORD);
  await creatorPage.click('[aria-label*="editing workspace:"]');
  await creatorPage.getByText('Manage workspaces', { exact: true }).click();
  await creatorPage.getByRole('button', { name: 'New workspace' }).click();
  await creatorPage.locator('.ant-modal').getByLabel('Name').fill('Tab Created');
  await creatorPage
    .locator('.ant-modal button:visible')
    .filter({ hasText: /^Create$/ })
    .click();
  await expect
    .poll(
      async () => {
        const rows = await callTool('workspaces_list', {});
        return (rows.workspaces as Array<{ name: string }>).some((ws) => ws.name === 'Tab Created');
      },
      { timeout: 5_000 },
    )
    .toBe(true);
  await creatorContext.close();
});

// ── Local password login (enterprise Phase 3) ───────────────────────

test('password login: the operator sets a password in the console; a fresh gate signs the user in', async () => {
  // A directory user with an email (the login join key) and a grant so
  // the join adopts cleanly. No OIDC is configured on this daemon, so
  // the password routes are composed.
  const [created] = await adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: 'Pia',
      email: 'pia@openheaders.io',
      grants: [{ workspaceId: daemonWorkspaceIds[0], role: 'viewer' }],
    },
  ]);
  const piaId = (created.payload as { ok: true; userId: string }).userId;

  // The admin already holds one, so the sign-in card is what the gate
  // draws — Pia simply has no password of her own yet.
  const meta = (await (await fetch(`${ORIGIN}/auth/password/meta`)).json()) as { enabled: boolean };
  expect(meta.enabled).toBe(true);

  // The admin sets Pia's password through the console UI — the whole
  // write path runs over the wire into the gated admin plane.
  const [operatorContext, operatorPage] = await openSignedIn('password-admin', ADMIN_EMAIL, ADMIN_PASSWORD);
  await openBackendSettings(operatorPage);
  await operatorPage.click('[data-testid=synced-row-menu]');
  await operatorPage.click('[data-testid=open-daemon-admin]');
  // A user's sign-in facts are in their open row.
  await operatorPage.click(`[data-testid=server-admin-user-${piaId}]`);
  await operatorPage.click(`[data-testid=server-admin-password-${piaId}]`);
  await operatorPage.fill(
    'input[data-testid=server-admin-password-input], [data-testid=server-admin-password-input] input',
    'pia-first-password',
  );
  await operatorPage.click('[data-testid=server-admin-password-save]');
  // The projection refreshes: the row's action now offers a reset.
  await expect(operatorPage.locator(`[data-testid=server-admin-password-${piaId}]`)).toContainText('Reset password', {
    timeout: 5_000,
  });
  await operatorContext.close();

  // A fresh origin now gates with the password form; a wrong password
  // is refused uniformly; the right one signs Pia in.
  const piaContext = await browser.newContext();
  const piaPage = await piaContext.newPage();
  watchConsole(piaPage, 'password-pia');
  await piaPage.goto(ORIGIN);
  await piaPage.waitForSelector(EMAIL_INPUT, { timeout: 5_000 });
  // Managed login (password) — same rule, and the native clients ride
  // along here too.
  expect(await piaPage.$('[data-testid=login-gate-skip]')).toBeNull();
  expect(await piaPage.$('[data-testid=login-gate-native-clients]')).not.toBeNull();
  await signInAtGate(piaPage, 'pia@openheaders.io', 'not-her-password');
  await piaPage.waitForSelector('[data-testid=login-gate-error]', { timeout: 5_000 });
  await expect(piaPage.locator('[data-testid=login-gate-error]')).toContainText('Sign-in failed');

  await signInAtGate(piaPage, 'pia@openheaders.io', 'pia-first-password');
  await piaPage.waitForSelector('[data-testid=login-gate]', { state: 'detached', timeout: 5_000 });
  await piaPage.waitForSelector('[aria-label="Settings menu"]', { timeout: 5_000 });

  // The login minted a session-kind ledger row bound to Pia — the same
  // shape the SSO flow mints, on the same revocation surface.
  const [tokens] = await adminOverWire([{ type: 'oh.daemon.tokens.list' }]);
  const sessionRow = (
    tokens.payload as { tokens: Array<{ userId?: string; kind?: string; label?: string }> }
  ).tokens.find((t) => t.userId === piaId && t.kind === 'session');
  expect(sessionRow?.label).toBe('password:pia@openheaders.io');

  await piaContext.close();
});

// ── The consent route (the client sign-in plan §14.4) ───────────────

const DEVICE_CODE_GRANT = 'urn:ietf:params:oauth:grant-type:device_code';

/** RFC 8628 §3.1 — the CLI's start; no Origin, as a native process sends none. */
async function startDeviceSignIn(
  deviceLabel: string,
): Promise<{ device_code: string; user_code: string; verification_uri_complete: string }> {
  const response = await fetch(`${ORIGIN}/auth/oauth/device`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: 'openheaders-cli', device_label: deviceLabel }),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as { device_code: string; user_code: string; verification_uri_complete: string };
}

/** One token-endpoint call, either grant — the RFC error vocabulary rides the JSON. */
async function redeemAtTokenEndpoint(
  params: Record<string, string>,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const response = await fetch(`${ORIGIN}/auth/oauth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(params),
  });
  return { status: response.status, json: (await response.json().catch(() => ({}))) as Record<string, unknown> };
}

/** The consent location the daemon sends a browser to for `url` — the SPA fragment on this loopback origin. */
async function consentLocationFor(url: string): Promise<string> {
  const response = await fetch(url, { redirect: 'manual' });
  expect(response.status).toBe(302);
  const location = response.headers.get('location') ?? '';
  expect(location.startsWith('/#authorize=')).toBe(true);
  return location;
}

async function findUserId(email: string): Promise<string> {
  const [listed] = await adminOverWire([{ type: 'oh.daemon.users.list' }]);
  const row = (listed.payload as { users: Array<{ userId: string; email?: string }> }).users.find(
    (u) => u.email === email,
  );
  expect(row, email).toBeDefined();
  return row?.userId ?? '';
}

async function findSessionRow(label: string): Promise<{ userId?: string; kind?: string } | undefined> {
  const [tokens] = await adminOverWire([{ type: 'oh.daemon.tokens.list' }]);
  return (tokens.payload as { tokens: Array<{ userId?: string; kind?: string; label?: string }> }).tokens.find(
    (t) => t.label === label,
  );
}

test('consent: a signed-in tab approves a device-grant sign-in on the card and the CLI redeems it; Switch account re-gates onto the same decision; Decline denies; a settled verdict shows without a session', async () => {
  const first = await startDeviceSignIn('e2e box');
  expect(first.user_code).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{4}-[BCDFGHJKLMNPQRSTVWXZ]{4}$/);

  // A tab with a session: the verify link lands on the SPA's consent
  // card at once — no gate, the fragment stripped, the code shown with
  // the check-it sentence, the person named once the probe lands.
  const [adminContext, adminPage] = await openSignedIn('consent-device', ADMIN_EMAIL, ADMIN_PASSWORD);
  await adminPage.goto(first.verification_uri_complete);
  await adminPage.waitForSelector('[data-testid=consent-card][data-state=pending]', { timeout: 5_000 });
  expect(new URL(adminPage.url()).hash).toBe('');
  expect(await adminPage.$('[data-testid=login-gate]')).toBeNull();
  await expect(adminPage.locator('[data-testid=consent-card-code]')).toContainText(
    `Code ${first.user_code} — check that it matches the code your device shows.`,
  );
  await expect(adminPage.locator('[data-testid=consent-card-asks]')).toContainText(
    'The command-line tool would like to sign in to this server',
    { timeout: 5_000 },
  );
  // The device grant names the device — the one grant a person may
  // approve from another machine.
  await expect(adminPage.locator('[data-testid=consent-card-device]')).toHaveText('From e2e box.');

  // Allow settles the record; nothing is minted until the CLI polls.
  await adminPage.click('[data-testid=consent-card-allow]');
  await adminPage.waitForSelector('[data-testid=consent-card][data-state=approved]', { timeout: 5_000 });
  const minted = await redeemAtTokenEndpoint({
    grant_type: DEVICE_CODE_GRANT,
    device_code: first.device_code,
    client_id: 'openheaders-cli',
  });
  expect(minted.status, JSON.stringify(minted.json)).toBe(200);
  expect(minted.json.token_type).toBe('Bearer');
  expect(String(minted.json.access_token).startsWith('oh_')).toBe(true);
  // The credential IS the session kind, bound to the approver, on the
  // same revocation surface as every browser session.
  const adminId = await findUserId(ADMIN_EMAIL);
  const cliRow = await findSessionRow('device:cli:e2e box');
  expect(cliRow?.kind).toBe('session');
  expect(cliRow?.userId).toBe(adminId);
  // The tab is the app: the verdict offers the way on.
  await adminPage.click('[data-testid=consent-card-continue]');
  await adminPage.waitForSelector('[aria-label="Settings menu"]', { timeout: 5_000 });

  // A second sign-in the person does not recognise: Not me denies it
  // and the device's poll hears so.
  const second = await startDeviceSignIn('someone else');
  const deniedLocation = await consentLocationFor(second.verification_uri_complete);
  await adminPage.goto(second.verification_uri_complete);
  await adminPage.waitForSelector('[data-testid=consent-card][data-state=pending]', { timeout: 5_000 });
  // Someone else's session on this browser: Switch account drops it as
  // a sign-out does, the gate draws, and the next sign-in returns to
  // the SAME decision — the id kept across the reload, the code unchanged.
  await expect(adminPage.locator('[data-testid=consent-card-identity]')).toContainText('Signed in as John Doe', {
    timeout: 5_000,
  });
  await adminPage.click('[data-testid=consent-card-switch-account]');
  await adminPage.waitForSelector(EMAIL_INPUT, { timeout: 5_000 });
  expect(await adminPage.$('[data-testid=consent-card]')).toBeNull();
  await signInAtGate(adminPage, 'pia@openheaders.io', 'pia-first-password');
  await adminPage.waitForSelector('[data-testid=consent-card][data-state=pending]', { timeout: 5_000 });
  await expect(adminPage.locator('[data-testid=consent-card-code]')).toContainText(`Code ${second.user_code} —`);
  await expect(adminPage.locator('[data-testid=consent-card-identity]')).toContainText('Signed in as Pia', {
    timeout: 5_000,
  });
  await adminPage.click('[data-testid=consent-card-deny]');
  await adminPage.waitForSelector('[data-testid=consent-card][data-state=denied]', { timeout: 5_000 });
  const refused = await redeemAtTokenEndpoint({
    grant_type: DEVICE_CODE_GRANT,
    device_code: second.device_code,
    client_id: 'openheaders-cli',
  });
  expect(refused.status).toBe(400);
  expect(refused.json.error).toBe('access_denied');
  await adminContext.close();

  // A settled record answers its verdict to anyone — the server page's
  // rule: no gate stands in front of a decision already made. The way
  // on from here, with no session, is the gate.
  const anonContext = await browser.newContext();
  const anonPage = await anonContext.newPage();
  watchConsole(anonPage, 'consent-anon');
  await anonPage.goto(`${ORIGIN}${deniedLocation}`);
  await anonPage.waitForSelector('[data-testid=consent-card][data-state=denied]', { timeout: 5_000 });
  expect(await anonPage.$('[data-testid=login-gate]')).toBeNull();
  await anonPage.click('[data-testid=consent-card-continue]');
  await anonPage.waitForSelector('[data-testid=login-gate]', { timeout: 5_000 });
  await anonContext.close();
});

test('consent: a code-grant sign-in gates first, the password sign-in hands back to the card, Allow lands at the client redirect and only the verifier redeems; Decline lands there with access_denied', async () => {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const state = randomBytes(8).toString('base64url');
  const redirectUri = `http://127.0.0.1:${CALLBACK_PORT}/oauth/callback`;

  // The desktop app's loopback callback, stood in for by a listener
  // that records what the browser brought it, landing by landing.
  let callbackServer: Server | null = null;
  const arrivals: URL[] = [];
  callbackServer = createServer((req, res) => {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain');
    res.end('ok');
    arrivals.push(new URL(req.url ?? '/', redirectUri));
  });
  await new Promise<void>((resolve) => callbackServer?.listen(CALLBACK_PORT, '127.0.0.1', resolve));

  const authorizeUrl = `${ORIGIN}/auth/oauth/authorize?${new URLSearchParams({
    response_type: 'code',
    client_id: 'openheaders-desktop',
    redirect_uri: redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    device_label: 'e2e desktop',
  }).toString()}`;

  const piaContext = await browser.newContext();
  const piaPage = await piaContext.newPage();
  watchConsole(piaPage, 'consent-code');
  await piaPage.goto(authorizeUrl);
  // No session: the gate draws first, exactly as it would, and the
  // pending decision survives it.
  await piaPage.waitForSelector(EMAIL_INPUT, { timeout: 5_000 });
  expect(await piaPage.$('[data-testid=consent-card]')).toBeNull();
  await signInAtGate(piaPage, 'pia@openheaders.io', 'pia-first-password');
  await piaPage.waitForSelector('[data-testid=consent-card][data-state=pending]', { timeout: 5_000 });
  await expect(piaPage.locator('[data-testid=consent-card-asks]')).toContainText(
    'The desktop app would like to sign in to this server',
    { timeout: 5_000 },
  );
  // No user code on the code grant — the verifier binds the client —
  // and no device line: the approving browser is the asking machine.
  expect(await piaPage.$('[data-testid=consent-card-code]')).toBeNull();
  expect(await piaPage.$('[data-testid=consent-card-device]')).toBeNull();

  // Allow: the tab leaves for the client's registered redirect with the
  // one-shot code, the state echoed and the issuer named (RFC 9207).
  await piaPage.click('[data-testid=consent-card-allow]');
  await expect.poll(() => arrivals.length, { timeout: 5_000 }).toBe(1);
  const arrived = arrivals[0];
  expect(arrived.pathname).toBe('/oauth/callback');
  expect(arrived.searchParams.get('state')).toBe(state);
  expect(arrived.searchParams.get('iss')).toBe(ORIGIN);
  const code = arrived.searchParams.get('code') ?? '';
  expect(code.length).toBeGreaterThan(0);
  await piaPage.waitForURL((url) => url.origin === `http://127.0.0.1:${CALLBACK_PORT}`, { timeout: 5_000 });

  // The code alone yields nothing: a wrong verifier is refused and does
  // not burn the code; the right one mints exactly once.
  const wrong = await redeemAtTokenEndpoint({
    grant_type: 'authorization_code',
    code,
    code_verifier: randomBytes(32).toString('base64url'),
    redirect_uri: redirectUri,
    client_id: 'openheaders-desktop',
  });
  expect(wrong.status).toBe(400);
  expect(wrong.json.error).toBe('invalid_grant');
  const minted = await redeemAtTokenEndpoint({
    grant_type: 'authorization_code',
    code,
    code_verifier: verifier,
    redirect_uri: redirectUri,
    client_id: 'openheaders-desktop',
  });
  expect(minted.status, JSON.stringify(minted.json)).toBe(200);
  expect(String(minted.json.access_token).startsWith('oh_')).toBe(true);
  const replay = await redeemAtTokenEndpoint({
    grant_type: 'authorization_code',
    code,
    code_verifier: verifier,
    redirect_uri: redirectUri,
    client_id: 'openheaders-desktop',
  });
  expect(replay.status).toBe(400);
  expect(replay.json.error).toBe('invalid_grant');
  const piaId = await findUserId('pia@openheaders.io');
  const desktopRow = await findSessionRow('device:desktop:e2e desktop');
  expect(desktopRow?.kind).toBe('session');
  expect(desktopRow?.userId).toBe(piaId);

  // Decline takes the same road with the refusal (RFC 6749 §4.1.2.1):
  // the browser lands at the client's redirect with error=access_denied,
  // the state echoed and the issuer named, no code anywhere — the
  // client's window closes on a no as it does on a yes.
  const declinedState = randomBytes(8).toString('base64url');
  await piaPage.goto(
    `${ORIGIN}/auth/oauth/authorize?${new URLSearchParams({
      response_type: 'code',
      client_id: 'openheaders-desktop',
      redirect_uri: redirectUri,
      state: declinedState,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      device_label: 'e2e desktop',
    }).toString()}`,
  );
  await piaPage.waitForSelector('[data-testid=consent-card][data-state=pending]', { timeout: 5_000 });
  await piaPage.click('[data-testid=consent-card-deny]');
  await expect.poll(() => arrivals.length, { timeout: 5_000 }).toBe(2);
  const refused = arrivals[1];
  expect(refused.pathname).toBe('/oauth/callback');
  expect(refused.searchParams.get('error')).toBe('access_denied');
  expect(refused.searchParams.get('state')).toBe(declinedState);
  expect(refused.searchParams.get('iss')).toBe(ORIGIN);
  expect(refused.searchParams.get('code')).toBeNull();
  await piaPage.waitForURL((url) => url.origin === `http://127.0.0.1:${CALLBACK_PORT}`, { timeout: 5_000 });

  await piaContext.close();
  await new Promise<void>((resolve) => callbackServer?.close(() => resolve()));
});

const USER_CODE_SHAPE = '[BCDFGHJKLMNPQRSTVWXZ]{4}-[BCDFGHJKLMNPQRSTVWXZ]{4}';

test('oh login: a headless shell prints the link and the code, a signed-in tab approves on the card, and cli.json lands as oh connect --token leaves it', async () => {
  // An isolated config home for the file the command persists. A remote
  // shell never opens a browser (the opener answers false under SSH_*),
  // so the link is printed for the person to open anywhere — here, the
  // signed-in tab below.
  const configHome = await mkdtemp(path.join(os.tmpdir(), 'oh-cli-login-'));
  const env: NodeJS.ProcessEnv = { ...process.env, XDG_CONFIG_HOME: configHome, SSH_TTY: 'e2e' };
  delete env.OH_DAEMON_URL;
  delete env.OH_TOKEN;
  const cli = spawn(process.execPath, [CLI_BIN, 'login', '--daemon', ORIGIN, '--label', 'e2e cli'], { env });
  let stdout = '';
  let stderr = '';
  cli.stdout?.on('data', (chunk: Buffer) => {
    stdout += chunk.toString();
  });
  cli.stderr?.on('data', (chunk: Buffer) => {
    stderr += chunk.toString();
  });
  const exited = new Promise<number | null>((resolve) => cli.once('exit', (code) => resolve(code)));

  // The device grant's two lines: the verification link complete with
  // the user code, and the code the card will show for the person to
  // compare (RFC 8628 §3.3.1).
  // Waited for by the last line printed: each is a write of its own, and may arrive alone.
  await expect.poll(() => stderr, { timeout: 5_000 }).toContain('Waiting for you to approve this device…');
  const link = /^! Open (\S+) in a browser and sign in there$/m.exec(stderr)?.[1] ?? '';
  const code = new RegExp(`approve code (${USER_CODE_SHAPE}) `).exec(stderr)?.[1] ?? '';
  expect(link).toBe(`${ORIGIN}/auth/oauth/device/verify?user_code=${encodeURIComponent(code)}`);
  expect(stderr).not.toContain('Opened it in your browser.');

  // The signed-in person opens the printed link: the card names the
  // tool by its --label and shows the same code.
  const [cliContext, cliPage] = await openSignedIn('cli-login', ADMIN_EMAIL, ADMIN_PASSWORD);
  await cliPage.goto(link);
  await cliPage.waitForSelector('[data-testid=consent-card][data-state=pending]', { timeout: 5_000 });
  await expect(cliPage.locator('[data-testid=consent-card-code]')).toContainText(`Code ${code} —`);
  await expect(cliPage.locator('[data-testid=consent-card-asks]')).toContainText(
    'The command-line tool would like to sign in to this server',
    { timeout: 5_000 },
  );
  await expect(cliPage.locator('[data-testid=consent-card-device]')).toHaveText('From e2e cli.');
  await cliPage.click('[data-testid=consent-card-allow]');
  await cliPage.waitForSelector('[data-testid=consent-card][data-state=approved]', { timeout: 5_000 });
  await cliContext.close();

  // The command's next poll, at the server's interval, mints the session
  // credential; the probe-and-save path is oh connect --token's, so the
  // file names this daemon and holds the minted secret. stdout carries
  // the outcome and the path; the secret is printed nowhere.
  expect(await exited, stderr).toBe(0);
  const [outcome] = stdout.split('\n');
  expect(outcome).toMatch(/^signed in — \d+ tool\(s\) at /);
  expect(outcome.endsWith(` at ${ORIGIN}`)).toBe(true);
  const configPath = /^saved to (.+)$/m.exec(stdout)?.[1] ?? '';
  expect(configPath).toBe(path.join(configHome, 'openheaders', 'cli.json'));
  const saved = JSON.parse(await readFile(configPath, 'utf-8')) as { daemonUrl?: string; token?: string };
  expect(saved.daemonUrl).toBe(ORIGIN);
  expect(saved.token?.startsWith('oh_')).toBe(true);
  expect(stderr).not.toContain(saved.token ?? 'oh_');
  // The credential IS the person's session, labelled by the client and
  // the label the command sent — the row Paired devices lists.
  const adminId = await findUserId(ADMIN_EMAIL);
  const cliRow = await findSessionRow('device:cli:e2e cli');
  expect(cliRow?.kind).toBe('session');
  expect(cliRow?.userId).toBe(adminId);
  await rm(configHome, { recursive: true, force: true });
});

// ── Non-loopback origins ────────────────────────────────────────────

test('a plain-http non-loopback origin explains the secure-context requirement', async () => {
  const lan = lanIpv4();
  test.skip(lan === null, 'no non-internal IPv4 on this machine');

  // The platform withholds crypto on insecure origins, so the tab
  // oracle can never boot here — the app must say so, not die blank.
  const lanContext = await browser.newContext();
  const lanPage = await lanContext.newPage();
  watchConsole(lanPage, 'plain-http-lan');
  await lanPage.goto(`http://${lan}:${DAEMON_PORT}/`);
  await lanPage.waitForSelector('[data-testid=insecure-context-notice]', { timeout: 5_000 });
  // Nothing in the app can resolve this from here, so every way out
  // must carry the page that explains it — on the docs site, not a
  // section name in a README the reader would have to go find.
  const notice = lanPage.locator('[data-testid=insecure-context-notice]');
  await expect(notice.getByRole('link', { name: 'docs.openheaders.com/server/lan-vs-tls' })).toHaveAttribute(
    'href',
    'https://docs.openheaders.com/server/lan-vs-tls',
  );
  await expect(notice.getByRole('link', { name: 'docs.openheaders.com/quickstart/server' })).toHaveAttribute(
    'href',
    'https://docs.openheaders.com/quickstart/server',
  );
  await lanContext.close();
});

test('a TLS non-loopback origin gates and joins over wss through the rig proxy', async () => {
  // A dedicated browser instance so oh.test resolves to loopback
  // without touching DNS; the rig cert is self-signed, so cert
  // validation is bypassed at the browser level — the context-level
  // ignoreHTTPSErrors does not reach service-worker script fetches
  // (the origin is still a secure context).
  const tlsBrowser = await chromium.launch({
    args: ['--host-resolver-rules=MAP oh.test 127.0.0.1', '--ignore-certificate-errors'],
  });
  const tlsContext = await tlsBrowser.newContext({ ignoreHTTPSErrors: true });
  const tlsPage = await tlsContext.newPage();
  watchConsole(tlsPage, 'tls');
  await tlsPage.goto(`https://oh.test:${PROXY_PORT}/`);
  await tlsPage.waitForSelector(EMAIL_INPUT, { timeout: 5_000 });
  await signInAtGate(tlsPage, ADMIN_EMAIL, ADMIN_PASSWORD);
  await tlsPage.waitForSelector('[data-testid=login-gate]', { state: 'detached', timeout: 5_000 });
  await expect.poll(() => ruleInTabIdb(tlsPage, 'Daemon web rule v2'), { timeout: 5_000 }).toBe(true);
  await tlsBrowser.close();
});

// ── The claim, on a daemon of its own (§4.2) ────────────────────────

test('the first browser claims an unclaimed server, hears what that unpaired, and lands joined', async () => {
  // A daemon this leg is free to take over: the claim revokes every
  // unbound token, which would strand the main run's operator plane.
  const claimDir = await mkdtemp(path.join(os.tmpdir(), 'oh-daemon-web-claim-'));
  const claimToken = `oh_${randomBytes(32).toString('base64url')}`;
  await writeFile(
    path.join(claimDir, 'storage.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.daemonAuthTokens': [
          {
            id: 'web-claim-bootstrap-token',
            tokenHash: createHash('sha256').update(claimToken).digest('hex'),
            label: 'web-claim e2e',
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          },
        ],
      },
      secrets: {},
    }),
  );
  const claimOrigin = `http://127.0.0.1:${CLAIM_PORT}`;
  const claimDaemon = spawn(
    electronBinary,
    [
      DAEMON_MAIN,
      '--data-dir',
      claimDir,
      '--egress-allow-own-machine',
      '--bind-port',
      String(CLAIM_PORT),
      '--web-root',
      WEB_DIST,
    ],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } },
  );
  const claimLog: string[] = [];
  for (const stream of [claimDaemon.stdout, claimDaemon.stderr]) {
    stream?.on('data', (chunk: Buffer) => claimLog.push(chunk.toString()));
  }
  const claimExited = new Promise<number | null>((resolve) => claimDaemon.once('exit', (code) => resolve(code)));

  try {
    await expect
      .poll(
        async () => {
          try {
            return (await fetch(`${claimOrigin}/healthz`)).status;
          } catch {
            return 0;
          }
        },
        { timeout: 20_000 },
      )
      .toBe(200);

    // The probe the gate draws its card from — asked from this machine,
    // so the claim is open and no code is demanded of this peer.
    const meta = (await (await fetch(`${claimOrigin}/auth/setup/meta`)).json()) as {
      unclaimed: boolean;
      requiresCode: boolean;
    };
    expect(meta).toEqual({ unclaimed: true, requiresCode: false });

    const claimContext = await browser.newContext();
    const claimPage = await claimContext.newPage();
    watchConsole(claimPage, 'claim');
    await claimPage.goto(`${claimOrigin}/`);
    await claimPage.waitForSelector(setupInput('name'), { timeout: 5_000 });

    // Loopback is the proof: the server asks this browser for no code.
    await claimPage.fill(setupInput('name'), 'John Doe');
    await claimPage.fill(setupInput('email'), 'john@openheaders.io');
    await claimPage.fill(setupInput('password'), 'claim-first-password');
    await claimPage.fill(setupInput('confirm'), 'claim-first-password');
    await claimPage.click('[data-testid=login-gate-setup-submit]');

    // The claim revoked the seeded bootstrap token and says which
    // devices that costs before handing the tab over.
    await claimPage.waitForSelector('[data-testid=login-gate-setup-done]', { timeout: 5_000 });
    await expect(claimPage.locator('[data-testid=login-gate-setup-done]')).toContainText('Pair it again');
    // The button says where the claim lands.
    await expect(claimPage.locator('[data-testid=login-gate-setup-continue]')).toHaveText('Continue to Administration');
    await claimPage.click('[data-testid=login-gate-setup-continue]');
    await claimPage.waitForSelector('[data-testid=login-gate]', { state: 'detached', timeout: 5_000 });
    await claimPage.waitForSelector('[aria-label="Settings menu"]', { timeout: 5_000 });

    // The post-claim landing: the operator arrives on Administration ›
    // Users — the directory tab open with their own row, the Server
    // Admin nav window brought forward beside it.
    await expect(claimPage.locator('[data-testid=server-admin-tab]')).toBeVisible({ timeout: 5_000 });
    await expect(claimPage.locator('[data-testid=server-admin-tab]')).toContainText('john@openheaders.io');
    await expect(claimPage.locator('[data-testid=server-admin-panel]')).toBeVisible({ timeout: 5_000 });

    // The session is an ordinary password-login row, and the claim is
    // one-shot by state: the route answers its uniform refusal now.
    expect(await readHostSlot(claimPage, 'oh.webBackendToken')).toBeTruthy();
    const second = await fetch(`${claimOrigin}/auth/setup/claim`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ displayName: 'Jane Doe', email: 'jane@openheaders.io', password: 'second-attempt-pw' }),
    });
    expect(second.status).toBe(403);
    expect((await (await fetch(`${claimOrigin}/auth/setup/meta`)).json()) as unknown).toEqual({
      unclaimed: false,
      requiresCode: false,
    });

    await claimContext.close();
  } finally {
    if (claimDaemon.exitCode === null) {
      claimDaemon.kill('SIGTERM');
      await claimExited;
    }
    if (test.info().status !== test.info().expectedStatus) {
      console.log(`claim daemon log:\n${claimLog.join('')}`);
    }
    await rm(claimDir, { recursive: true, force: true });
  }
});

// ── Hygiene: console silence, ledger stamp, clean shutdown ──────────

test('zero console errors across every leg', () => {
  expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
});

test('token validation stamped the persisted ledger; SIGTERM exits clean', async () => {
  const envelope = JSON.parse(await readFile(path.join(dataDir, 'storage.json'), 'utf-8')) as {
    values: Record<string, unknown>;
  };
  const ledger = envelope.values['oh.daemonAuthTokens'] as Array<{
    id: string;
    kind?: string;
    label?: string;
    lastUsedAt: number | null;
  }>;
  const bootstrap = ledger.find((row) => row.id === 'web-join-bootstrap-token');
  expect(bootstrap?.lastUsedAt).toBeGreaterThan(0);
  // Every browser leg above rode a session minted by a password login,
  // never the operator's bootstrap secret.
  const adminSession = ledger.find((row) => row.label === `password:${ADMIN_EMAIL}`);
  expect(adminSession?.kind).toBe('session');
  expect(adminSession?.lastUsedAt).toBeGreaterThan(0);

  daemon.kill('SIGTERM');
  expect(await daemonExited).toBe(0);
});
