/**
 * T3 acceptance — the standalone headless daemon as a real backend
 * (the daemon plan §7 Phase 1):
 *
 *   1. Spawn the built `apps/daemon` bundle headless on a LAN bind
 *      (`0.0.0.0`, non-default port) with an isolated data dir. The
 *      token ledger is pre-seeded in `storage.json` — the offline
 *      equivalent of the Phase-2 `oh-daemon show-token` bootstrap,
 *      since the headless daemon has no admin surface yet.
 *   2. Drive the daemon's `/mcp` endpoint like an agent client:
 *      admission chain (401/403), initialize, rules_create.
 *   3. The administrator admits a person over the operator wire in ONE
 *      act — a name, an email, a workspace grant and an initial
 *      password (the client sign-in plan D5) — and tells them the
 *      server address, the email and the password. Nothing is minted
 *      for their devices.
 *   4. Launch Chromium with the built extension and join the daemon
 *      in its own row of the Sync page, on the machine's LAN address —
 *      the person's own sign-in (the client sign-in plan §14): Enter in
 *      the address field is Sign in, and runs the authorization code
 *      grant with PKCE in the service worker, whose identity API opens
 *      the server's authorize URL in a window of its own. This bind
 *      serves no web bundle and the window reaches it at a plain-http
 *      LAN address, so the daemon renders the consent page itself; the
 *      person signs in there with the email + password and approves,
 *      the browser is sent to the extension's registered redirect with
 *      the one-shot code, the identity API closes the window, the
 *      worker redeems the code with its verifier, the one signed-in
 *      dial is welcomed, the row lands — its strip reads "Signed in as
 *      <person>" off a real handshake — and the daemon's workspace +
 *      rule sync down (consume-only join, ADR-9). No dialog opens over
 *      Settings, no credential is ever seeded into the extension, and
 *      no page ever carries the secret.
 *   5. Mutate through MCP while the extension is connected — the
 *      rename must replicate live over the WS pipe.
 *   6. Assert nothing pollutes upward: the extension's own local
 *      workspace never appears on the daemon.
 *   7. The secondary path still pairs from a real extension page — an
 *      admin-issued six-cell code, typed under a row, confirms from the
 *      extension's own origin (the F0-a proof). The row is opened on
 *      the daemon's other address: the one the list already holds is
 *      not asked twice.
 *   8. The ledger carries the person's device session; SIGTERM shuts
 *      the daemon down clean.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon`
 * and the extension `dist/chrome`. The daemon runs under the repo's
 * electron binary with ELECTRON_RUN_AS_NODE (the monorepo's
 * better-sqlite3 is compiled for Electron's ABI — plain-Node
 * distribution is a Phase 2 packaging concern).
 */

import { type ChildProcess, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test, type Worker } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const EXTENSION_PATH = path.resolve(__dirname, '../../dist/chrome');
const DAEMON_MAIN = path.join(REPO_ROOT, 'apps/daemon/dist/main.js');
// The repo's electron binary doubles as the daemon's Node runtime
// (better-sqlite3 ABI); resolve it from the package that declares it.
const electronBinary = createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))(
  'electron',
) as string;

// Off the default 8137 AND off mcp.spec's 18137 so suites never collide.
const DAEMON_PORT = 18238;
const MCP_URL = `http://127.0.0.1:${DAEMON_PORT}/mcp`;

// The person the administrator invites — what they are told, verbatim.
const PERSON = { name: 'Pia', email: 'pia@openheaders.io', password: 'pia-first-password' };
const F0A_DEVICE_LABEL = 'f0a admin-issued code';

const INITIALIZE_PARAMS = {
  protocolVersion: '2025-06-18',
  capabilities: {},
  clientInfo: { name: 'openheaders-t3-client', version: '0.0.0' },
};

/** First non-internal IPv4 — the honest LAN leg. Loopback fallback keeps
 * the suite green on airgapped machines (token admission is identical). */
function lanIpv4(): string {
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family === 'IPv4' && !addr.internal) return addr.address;
    }
  }
  return '127.0.0.1';
}

let daemon: ChildProcess;
let daemonExited: Promise<number | null>;
let dataDir: string;
let token: string;
let extensionContext: BrowserContext | undefined;
let extensionId: string;
let workbench: Page;
let personId: string;
const daemonLog: string[] = [];

async function rpc(
  method: string,
  params: Record<string, unknown>,
  overrides: { token?: string; headers?: Record<string, string> } = {},
): Promise<{ status: number; json: Record<string, unknown> }> {
  const response = await fetch(MCP_URL, {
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
}

async function callTool(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { status, json } = await rpc('tools/call', { name, arguments: args });
  expect(status).toBe(200);
  const result = json.result as { isError?: boolean; content: Array<{ text: string }> };
  expect(result.isError, result.content[0]?.text).toBeFalsy();
  return JSON.parse(result.content[0]?.text ?? '{}') as Record<string, unknown>;
}

/**
 * The operator's admin plane over a real socket — the same idiom the web
 * join spec uses: HELLO with the bootstrap token, one request frame per
 * call, its `:response` awaited in order. The admission itself carries
 * the grant and the initial password (D5), so an invite is one call.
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
      nodeId: 't3-admin-wire',
      workspaceId: 't3-admin-wire',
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
}

/** The newest extension service worker — MV3 restarts invalidate older handles. */
async function latestWorker(): Promise<Worker> {
  const context = extensionContext;
  if (!context) throw new Error('no extension context');
  const existing = context.serviceWorkers().at(-1);
  if (existing) return existing;
  const waiter = context.waitForEvent('serviceworker', { timeout: 5_000 }).catch(() => null);
  await workbench
    .evaluate(() => {
      void chrome.runtime.sendMessage({ type: 'oh-e2e-wake' }).catch(() => undefined);
    })
    .catch(() => undefined);
  const woken = context.serviceWorkers().at(-1) ?? (await waiter);
  if (!woken) throw new Error('no extension service worker');
  return woken;
}

/** Deliver a workspace intent to the open workbench tab (the settings opener). */
async function deliverIntent(intent: object): Promise<void> {
  await (await latestWorker()).evaluate(
    async ({ url, intent }: { url: string; intent: object }) => {
      const tabs: chrome.tabs.Tab[] = await new Promise((resolve) => {
        chrome.tabs.query({ url: `${url}*` }, (found) => resolve(found));
      });
      const tabId = tabs[0]?.id;
      if (typeof tabId !== 'number') return;
      try {
        await new Promise<void>((resolve) => {
          chrome.tabs.sendMessage(tabId, { type: 'workspace-intent', intent }, () => {
            void chrome.runtime.lastError;
            resolve();
          });
        });
      } catch {
        // Listener doesn't respond; the message was delivered.
      }
    },
    { url: `chrome-extension://${extensionId}/workbench.html`, intent },
  );
}

async function openBackendSettings(): Promise<void> {
  await deliverIntent({ kind: 'open-settings', target: { categoryId: 'backendConnections' } });
  await expect(workbench.getByRole('button', { name: 'Sign in to a server…' })).toBeVisible();
}

/**
 * Open the row in progress on `address` — one string, as the admin
 * would say it: host:port — and wait for the server's page to answer
 * it. The address is asked after the typing pause, with no dial of the
 * socket: the row says an OpenHeaders Server answers, and how a person
 * signs in there. Returns the row.
 */
async function openRowAtServer(address: string): Promise<Locator> {
  await workbench.getByRole('button', { name: 'Sign in to a server…' }).click();
  const draft = workbench.getByTestId('synced-draft-row');
  await draft.getByRole('textbox', { name: 'Server address', exact: true }).fill(address);
  await expect(draft.getByText('OpenHeaders Server')).toBeVisible();
  await expect(draft.getByText('You sign in on its page, with your own account.')).toBeVisible();
  return draft;
}

/** One Synced-with row, keyed by the address it reads back. */
function syncedRow(page: string): Locator {
  return workbench.getByTestId('synced-row').filter({ hasText: page });
}

/**
 * Whether any replicated `oh.ws.<id>.rules` record in the extension's
 * chrome.storage carries the given rule name. Re-acquires the newest
 * service worker per call — MV3 restarts invalidate older handles.
 */
async function ruleVisibleInExtension(name: string): Promise<boolean> {
  const worker = extensionContext?.serviceWorkers().at(-1);
  if (!worker) return false;
  return worker.evaluate(
    async (ruleName) =>
      new Promise<boolean>((resolve) => {
        chrome.storage.local.get(null, (items) => {
          const serialized = JSON.stringify(Object.entries(items).filter(([key]) => /^oh\.ws\..*\.rules$/.test(key)));
          resolve(serialized.includes(ruleName));
        });
      }),
    name,
  );
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  dataDir = await mkdtemp(path.join(os.tmpdir(), 'oh-daemon-t3-'));

  // Offline admin bootstrap: a known secret, its hash on the ledger.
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
            id: 't3-bootstrap-token',
            tokenHash,
            label: 't3 e2e',
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          },
        ],
      },
      secrets: {},
    }),
  );

  daemon = spawn(
    electronBinary,
    [
      DAEMON_MAIN,
      '--data-dir',
      dataDir,
      '--bind-address',
      '0.0.0.0',
      '--bind-port',
      String(DAEMON_PORT),
      '--allow-insecure-lan',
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
          const res = await fetch(`http://127.0.0.1:${DAEMON_PORT}/healthz`);
          return res.status;
        } catch {
          return 0;
        }
      },
      { timeout: 20_000 },
    )
    .toBe(200);
});

test.afterAll(async () => {
  await extensionContext?.close();
  if (daemon && daemon.exitCode === null) {
    daemon.kill('SIGTERM');
    await daemonExited;
  }
  if (test.info().status !== test.info().expectedStatus) {
    console.log(`daemon log:\n${daemonLog.join('')}`);
  }
});

// ── MCP admission on the standalone daemon ──────────────────────────

test('rejects a missing or unknown bearer token with 401', async () => {
  const missing = await fetch(MCP_URL, { method: 'POST', body: '{}' });
  expect(missing.status).toBe(401);
  expect(missing.headers.get('www-authenticate')).toBe('Bearer');

  const unknown = await rpc('initialize', INITIALIZE_PARAMS, { token: 'oh_not-a-real-token' });
  expect(unknown.status).toBe(401);
});

test('rejects any browser-originated request with 403', async () => {
  const { status } = await rpc('initialize', INITIALIZE_PARAMS, {
    headers: { origin: 'https://openheaders.io' },
  });
  expect(status).toBe(403);
});

test('answers initialize with the server identity', async () => {
  const { status, json } = await rpc('initialize', INITIALIZE_PARAMS);
  expect(status).toBe(200);
  const result = json.result as { serverInfo: { name: string } };
  expect(result.serverInfo.name).toBe('open-headers');
});

// ── MCP writes land on the headless engine ──────────────────────────

let ruleUid: string;
let daemonWorkspaceIds: string[];

test('rules_create lands on the daemon workspace', async () => {
  const payload = await callTool('rules_create', {
    rule: {
      name: 'Daemon header rule',
      type: 'header',
      enabled: true,
      published: true,
      conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
      action: {
        requestHeaders: [{ operation: 'override', headerName: 'X-Daemon', value: 't3' }],
        responseHeaders: [],
      },
    },
  });
  ruleUid = (payload.rule as { uid: string }).uid;
  expect(ruleUid).toBeTruthy();

  const workspaces = await callTool('workspaces_list', {});
  daemonWorkspaceIds = (workspaces.workspaces as Array<{ id: string }>).map((ws) => ws.id);
  expect(daemonWorkspaceIds.length).toBeGreaterThan(0);
});

// ── The invite: one act over the operator wire ──────────────────────

test('the administrator admits the person in one act — name, email, workspace grant, initial password', async () => {
  const [created] = await adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: PERSON.name,
      email: PERSON.email,
      password: PERSON.password,
      grants: [{ workspaceId: daemonWorkspaceIds[0], role: 'owner' }],
    },
  ]);
  const payload = created.payload as { ok: boolean; userId?: string; error?: string };
  expect(payload.ok, payload.error).toBe(true);
  personId = payload.userId as string;

  // A password holder exists, so the server's login is the password:
  // the device page will draw the email + password form.
  const meta = (await (await fetch(`http://127.0.0.1:${DAEMON_PORT}/auth/password/meta`)).json()) as {
    enabled: boolean;
  };
  expect(meta.enabled).toBe(true);
});

// ── The extension signs the person in through the browser ───────────

test('the extension signs the person in on the code grant over the LAN bind and the rule syncs down', async () => {
  extensionContext = await launchExtensionContext('', EXTENSION_PATH);
  const bootWorker = extensionContext.serviceWorkers()[0] ?? (await extensionContext.waitForEvent('serviceworker'));
  extensionId = bootWorker.url().split('/')[2];

  // Mark the onboarding tour completed BEFORE opening the workbench — on
  // a fresh profile the tour's modal mask covers the whole page.
  await bootWorker.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        chrome.storage.local.set({ onboardingCompleted: true }, () => resolve());
      }),
  );

  workbench = await extensionContext.newPage();
  workbench.on('console', (msg) => {
    if (msg.type() === 'error') console.log(`[workbench console.error] ${msg.text()}`);
  });
  workbench.on('pageerror', (err) => console.log(`[workbench pageerror] ${err.message}`));
  await workbench.goto(`chrome-extension://${extensionId}/workbench.html`);
  await workbench.waitForFunction(() => {
    const root = document.getElementById('root');
    return root !== null && root.children.length > 0;
  });

  await openBackendSettings();
  // The three meta reads (from the extension's own origin — the
  // auth-meta admission row) answer the address before anything is
  // pressed; nothing is stored yet.
  const lanAddress = `${lanIpv4()}:${DAEMON_PORT}`;
  const draft = await openRowAtServer(lanAddress);
  await expect(syncedRow(`http://${lanAddress}`)).toHaveCount(0);

  // Enter is Sign in. The service worker runs the code grant: the
  // identity API opens the authorize URL in a window of its own,
  // registered to come back at https://<id>.chromiumapp.org/callback.
  // The row takes the server's name and draws the waiting line and
  // nothing else — no code, the PKCE verifier binds this client.
  const addressField = draft.getByRole('textbox', { name: 'Server address', exact: true });
  let [consentPage] = await Promise.all([extensionContext.waitForEvent('page'), addressField.press('Enter')]);
  await expect(draft.getByText('Waiting for you in the browser…')).toBeVisible();
  await expect(draft.getByTestId('draft-row-sign-in-code')).toHaveCount(0);

  // The daemon parks the request and hands the window to the consent
  // rendering — on this bind the server's own page (no web bundle, a
  // plain-http LAN address): the same record, with the credential form.
  await consentPage.waitForLoadState();
  expect(new URL(consentPage.url()).pathname).toMatch(/^\/auth\/oauth\/authorize\/[A-Za-z0-9_-]+$/);
  await expect(consentPage.getByRole('heading', { name: 'Approve this device?' })).toBeVisible();
  await expect(consentPage.getByText('(the browser extension)')).toBeVisible();
  // Same machine asked and approves: no address line. No user code
  // either — the code grant shows none.
  await expect(consentPage.getByText('a different device')).toHaveCount(0);
  await expect(consentPage.getByText('check that it matches')).toHaveCount(0);

  // Not me takes the same road with the refusal (RFC 6749 §4.1.2.1):
  // the browser is sent to the registered redirect with
  // error=access_denied, the identity API intercepts it and closes the
  // window, and the row reads the refusal off its poll: the address
  // field is back, with how the try ended on the strip. Try again
  // starts a fresh grant in a fresh window.
  await Promise.all([
    consentPage.waitForEvent('close', { timeout: 5_000 }),
    consentPage.getByRole('button', { name: 'Not me' }).click(),
  ]);
  await expect(draft.getByText("The sign-in was declined on the server's page.")).toBeVisible({ timeout: 10_000 });
  await expect(addressField).toHaveValue(lanAddress);
  [consentPage] = await Promise.all([
    extensionContext.waitForEvent('page'),
    draft.getByRole('button', { name: 'Try again', exact: true }).click(),
  ]);
  await consentPage.waitForLoadState();
  await expect(consentPage.getByRole('heading', { name: 'Approve this device?' })).toBeVisible();

  // The person signs in on the SERVER'S page — the extension never sees
  // the password. Approve sends the browser to the client's registered
  // redirect with the one-shot code; the identity API intercepts that
  // navigation and closes the window. No approved page, no secret in
  // any document.
  await consentPage.fill('input[name=email]', PERSON.email);
  await consentPage.fill('input[name=password]', PERSON.password);
  await Promise.all([
    consentPage.waitForEvent('close', { timeout: 5_000 }),
    consentPage.getByRole('button', { name: 'Approve' }).click(),
  ]);

  // The worker redeems the code with its verifier at the token endpoint;
  // the row dials once with the session credential, and only the
  // welcome stores the record. The row in progress leaves once the join
  // settled, and the listed row's strip names the person off the REAL
  // handshake.
  await expect(draft).toHaveCount(0, { timeout: 20_000 });
  const row = syncedRow(`http://${lanAddress}`);
  await expect(row.getByText('Connected', { exact: true })).toBeVisible();
  await expect(row.getByTestId('synced-row-landed')).toContainText(`Signed in as ${PERSON.name}.`);

  // Consume-only join: the daemon's workspace (and the MCP-created rule
  // inside it) replicates into chrome.storage under oh.ws.<id>.rules.
  await expect.poll(() => ruleVisibleInExtension('Daemon header rule'), { timeout: 20_000 }).toBe(true);
});

test('an MCP mutation replicates live into the connected extension', async () => {
  await callTool('rules_update', { uid: ruleUid, updates: { name: 'Daemon header rule v2' } });

  await expect.poll(() => ruleVisibleInExtension('Daemon header rule v2'), { timeout: 5_000 }).toBe(true);
});

// ── Consume-only upward semantics ───────────────────────────────────

test('the extension local workspace never pollutes the daemon', async () => {
  const workspaces = await callTool('workspaces_list', {});
  const ids = (workspaces.workspaces as Array<{ id: string }>).map((ws) => ws.id);
  expect(ids.sort()).toEqual([...daemonWorkspaceIds].sort());

  const rules = await callTool('rules_list', {});
  expect((rules.rules as Array<{ name: string }>).map((r) => r.name)).toEqual(['Daemon header rule v2']);
});

// ── The secondary path: an admin-issued code from a real extension page (F0-a)

test('the secondary path still pairs — an admin-issued six-cell code confirms from the extension origin', async () => {
  // The administrator issues a code for a device they set up by hand.
  const [started] = await adminOverWire([{ type: 'oh.daemon.pairing.start', deviceLabel: F0A_DEVICE_LABEL }]);
  const pair = started.payload as { ok: boolean; code?: string; error?: string };
  expect(pair.ok, pair.error).toBe(true);
  const code = pair.code as string;

  // The daemon binds every interface, so it answers under another
  // address than the one the list holds.
  const otherAddress = `localhost:${DAEMON_PORT}`;
  const draft = await openRowAtServer(otherAddress);
  await draft.getByText('Have a pairing code or token?').click();
  // The six cells advance on their own; the confirm POSTs from the
  // extension's own origin — the pairing row admits it (F0-a).
  await draft.getByRole('group', { name: 'Pairing code' }).locator('input').first().click();
  await workbench.keyboard.type(code);
  await draft.getByRole('button', { name: 'Pair', exact: true }).click();
  // A code pairs and connects in one act: the row in progress leaves.
  await expect(draft).toHaveCount(0, { timeout: 20_000 });

  // Proof on the server: the confirm minted the token under the code's
  // label.
  const [tokens] = await adminOverWire([{ type: 'oh.daemon.tokens.list' }]);
  const rows = (tokens.payload as { tokens: Array<{ label?: string; kind?: string }> }).tokens;
  expect(rows.some((row) => row.label === F0A_DEVICE_LABEL)).toBe(true);

  // It is the same server under a second record: its claim on the Org
  // is refused on its own row, and the first row keeps syncing. The
  // second record consumed nothing, so its remove is the plain confirm.
  const twin = syncedRow(`http://${otherAddress}`);
  await expect(twin.getByRole('alert').filter({ hasText: 'is already provided by' })).toBeVisible();
  await twin.getByTestId('synced-row-menu').click();
  await workbench.getByRole('menuitem', { name: 'Remove…', exact: true }).click();
  await workbench.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(twin).toHaveCount(0);
  await expect(syncedRow(`http://${lanIpv4()}:${DAEMON_PORT}`).getByText('Connected', { exact: true })).toBeVisible();
});

// ── Ledger + clean shutdown ─────────────────────────────────────────

test("the persisted ledger carries the stamped bootstrap row and the person's device session", async () => {
  const envelope = JSON.parse(await readFile(path.join(dataDir, 'storage.json'), 'utf-8')) as {
    values: Record<string, unknown>;
    secrets: Record<string, string>;
  };
  const ledger = envelope.values['oh.daemonAuthTokens'] as Array<{
    id: string;
    label?: string;
    kind?: string;
    userId?: string;
    lastUsedAt: number | null;
  }>;
  expect(ledger[0].id).toBe('t3-bootstrap-token');
  expect(ledger[0].lastUsedAt).toBeGreaterThan(0);
  expect(envelope.secrets['oh.daemonAuthTokens']).toBeUndefined();
  // The device sign-in minted a session-kind row bound to the person,
  // labelled by the client that asked and the browser it named itself
  // by — the row Paired devices lists and deactivation revokes.
  const session = ledger.find((row) => row.kind === 'session' && row.userId === personId);
  expect(session?.label).toMatch(/^device:extension:.+/);
  expect(session?.lastUsedAt).toBeGreaterThan(0);
});

test('SIGTERM shuts the daemon down clean', async () => {
  await extensionContext?.close();
  extensionContext = undefined;
  daemon.kill('SIGTERM');
  expect(await daemonExited).toBe(0);
});
