/**
 * Trust at arrival, in the BUILT desktop app — a collection a door made
 * (here the tools' `requests_save`, which mints the default collection)
 * is held on this device until the person here trusts it, and the
 * Scripts tab is where they do. A small HTTP rig this spec hosts keeps
 * the headers of each send it was reached by.
 *
 *   D1  A request of the held collection carries the grant's chip in its
 *       Scripts tab, on the label's own line; its press opens the
 *       collection's box and switches no tab. The collection's sidebar
 *       row says "not trusted" for as long as it is held (D3, D4).
 *   D2  A Send while the collection is held goes without its script.
 *       The response's strip says so: its tag counts the script not run
 *       and its box offers the same trust.
 *   D3  The box's one press trusts the collection: the main process
 *       keeps it, the window's chip turns back to the script mode's, and
 *       the next Send runs the script. Until that Send the response on
 *       the page keeps its tag, which says the past in the neutral tone,
 *       and its box says with a check that the collection is trusted now.
 *   D4  The trust is taken back from the collection row's `⋯` menu,
 *       "Stop trusting on this device", with no question first: the
 *       main process holds the collection again. The strip's own press
 *       then trusts it.
 *   D5  A held Send that fails draws no strip: its header row carries
 *       the tag, and its panel says the hold's sentence and offers the
 *       trust.
 *   D6  A held Send that names a proxy credential goes to its proxy
 *       without it: the proxy's 407 comes back as the transport's own
 *       fact with the hold's sentence under it, and the tag's box names
 *       the vault entry not read. The panel's own press trusts the
 *       collection, and its "Send again" authenticates.
 *   D7  The workspace's trust is taken back on its Workspace Manager
 *       row: the row says "Not trusted" and its button goes, the main
 *       process holds the workspace, and the collection's sidebar row
 *       says so too.
 *
 * Requires `pnpm turbo build --filter=@openheaders/desktop` first. It
 * dials no playground and shows no window: the app starts hidden, as
 * from a login item, where presses drive the workbench as in a shown
 * one.
 *
 * `OH_E2E_HOLD=1` shows the window instead and keeps it open after D1,
 * the box open and the collection still held, for a look;
 * `OH_E2E_HOLD=strip` keeps it open after D2, the strip's box open;
 * `OH_E2E_HOLD=entries` keeps it open after D6 on a held Send that
 * names a proxy credential and a client certificate, its box open.
 */

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test';
import { launchDesktopApp } from './fixtures/launch-app';
import {
  mintClientCert,
  mintLocalhostCert,
  type ProxyRig,
  type Rig,
  startConnectProxy,
  startHttpsEcho,
} from './request-settings-rigs';

const APP_ROOT = path.resolve(__dirname, '../..');
// Port etiquette: off every prior suite's ports.
const DAEMON_PORT = 24037;
const HOLD = process.env.OH_E2E_HOLD === '1';
const HOLD_AT_STRIP = process.env.OH_E2E_HOLD === 'strip';
const HOLD_AT_ENTRIES = process.env.OH_E2E_HOLD === 'entries';
const SHOWN = HOLD || HOLD_AT_STRIP || HOLD_AT_ENTRIES;

const ORIGIN = `http://127.0.0.1:${DAEMON_PORT}`;
const MCP_URL = `${ORIGIN}/mcp`;

const INITIALIZE_PARAMS = {
  protocolVersion: '2025-06-18',
  capabilities: {},
  clientInfo: { name: 'openheaders-arrival-trust-desktop-client', version: '0.0.0' },
};

let electronApp: ElectronApplication;
let workbench: Page;
let token: string;
let scratchDir: string;
let rig: http.Server;
let workspaceId: string;
let heldCollectionUid: string;
const reached: http.IncomingHttpHeaders[] = [];
let httpsEcho: Rig | undefined;
let authProxy: ProxyRig | undefined;

const ONE_NOT_RUN = 'Not trusted · 1 script not run';
const ONE_SENT_BEFORE = 'Sent before trust · 1 script not run';
const TITLE_SENT_BEFORE = 'Sent before it was trusted';
const PROXY_ENTRY = 'proxy-auth';
const PROXY_PAIR = 'jdoe:rig-pass';
const CERTIFICATE_ENTRY = 'gateway-mtls';
const HOLD_SENTENCE =
  "This request ran without its scripts and without this device's secrets: it was not trusted on this device.";

type VaultEntry =
  | { uid: string; kind: 'string'; name: string; value: string }
  | { uid: string; kind: 'client-certificate'; name: string; cert: string; key: string };

interface OhWindow {
  oh: {
    invoke(message: Record<string, unknown>): Promise<unknown>;
    storage: { get(req: { key: string }): Promise<{ value: unknown }> };
  };
}

async function invoke<T>(message: Record<string, unknown>): Promise<T> {
  return (await workbench.evaluate(async (msg) => await (window as unknown as OhWindow).oh.invoke(msg), message)) as T;
}

/** What this device keeps of the workspace's trust, read through the window's own storage. */
async function keptRecord(): Promise<unknown> {
  return await workbench.evaluate(
    async (key) => (await (window as unknown as OhWindow).oh.storage.get({ key })).value,
    `oh.ws.${workspaceId}.arrivalTrust`,
  );
}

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

/** Seed one saved request desktop-side via the real MCP write tool. */
async function seedRequest(request: Record<string, unknown>): Promise<string> {
  const { status, json } = await rpc('tools/call', { name: 'requests_save', arguments: { request } });
  expect(status).toBe(200);
  const result = json.result as { isError?: boolean; content: Array<{ text: string }> };
  expect(result.isError, result.content[0]?.text).toBeFalsy();
  const payload = JSON.parse(result.content[0]?.text ?? '{}') as { request?: { uid: string } };
  const uid = payload.request?.uid ?? '';
  expect(uid).toBeTruthy();
  return uid;
}

/**
 * Vault entries arrive through the real `importWorkspace` channel (a
 * plaintext-vault export, the request-settings spec's seed). It makes
 * no request collection, so it holds nothing more.
 */
async function importVaultEntries(exportId: string, secrets: VaultEntry[]): Promise<void> {
  const seeded = await invoke<{ success: boolean; error?: string }>({
    type: 'importWorkspace',
    incoming: {
      schemaVersion: 5,
      kind: 'workspace-export',
      exportFormatVersion: 1,
      exportId,
      exportedAt: '2026-12-07T00:00:00.000Z',
      source: { app: 'desktop', appVersion: '0.0.0', platform: 'electron', workspaceLabel: 'Arrival Trust Rig' },
      scope: 'workspace',
      workspace: { uid: '01905000-0000-7000-8000-00000000a706', name: 'Arrival Trust Rig' },
      entities: {
        collections: [],
        folders: [],
        rules: [],
        requests: [],
        templates: [],
        environments: [],
        workspaceVars: { schemaVersion: 5, variables: [] },
        liveWorkflows: [],
        liveVariables: [],
        specs: [],
        vault: { schemaVersion: 5, secrets },
      },
      meta: {
        redactions: { vault: 'plaintext', liveCache: 'omitted', oauthTokens: 'omitted', totpCooldowns: 'omitted' },
        counts: {
          rules: 0,
          requests: 0,
          environments: 0,
          liveWorkflows: 0,
          liveVariables: 0,
          templates: 0,
          secrets: secrets.length,
          specs: 0,
        },
      },
    },
    strategies: {},
    target: { mode: 'current' },
    sourceHash: `sha256:arrival-trust-vault-${exportId}`,
  });
  expect(seeded.success, seeded.error).toBe(true);
}

/** Activate the API Requests tool window and expand the REQUESTS section. */
async function showRequestsView(): Promise<void> {
  const viewTab = workbench.locator('[data-tool-window="api-requests"]').first();
  if ((await viewTab.getAttribute('aria-selected')) !== 'true') {
    await viewTab.click();
  }
  const sectionHeader = workbench
    .getByRole('button', { name: /REQUESTS/ })
    .filter({ visible: true })
    .first();
  await sectionHeader.waitFor({ state: 'visible', timeout: 10_000 });
  if ((await sectionHeader.getAttribute('aria-expanded')) !== 'true') {
    await sectionHeader.click();
  }
}

/** Collapse the Docs dock panel so the requests pane fills the window. */
async function collapseDocsPanel(): Promise<void> {
  const docsTab = workbench.locator('[data-tool-window="docs"]').first();
  if ((await docsTab.getAttribute('aria-selected')) === 'true') {
    await docsTab.click();
  }
}

/** Click a seeded request row, expanding its collection first if hidden. */
async function openRequest(uid: string): Promise<void> {
  const row = workbench.locator(`[data-item-id="request-${uid}"]`);
  if (!(await row.isVisible().catch(() => false))) {
    const collections = workbench.locator('[data-item-id^="req-col-"]').filter({ visible: true });
    const count = await collections.count();
    for (let i = 0; i < count; i += 1) {
      if (await row.isVisible().catch(() => false)) break;
      await collections.nth(i).click();
      await row.waitFor({ state: 'visible', timeout: 2000 }).catch(() => {});
    }
  }
  await row.waitFor({ state: 'visible', timeout: 5000 });
  await row.scrollIntoViewIfNeeded();
  await row.click();
}

function scriptsTab(): Locator {
  return workbench
    .getByRole('tab', { name: /Scripts/ })
    .filter({ visible: true })
    .first();
}

function grantChip(): Locator {
  return workbench.getByTestId('oh-arrival-trust-tag').filter({ visible: true });
}

function grantBox(): Locator {
  return workbench.getByTestId('oh-arrival-trust-box').filter({ visible: true });
}

function modeChip(): Locator {
  return workbench.getByTestId('oh-script-mode-tag').filter({ visible: true });
}

function stripTag(): Locator {
  return workbench.getByTestId('oh-response-held-back').filter({ visible: true });
}

/** What a failed held send's panel says under its fact. */
function panelHoldLine(): Locator {
  return workbench.getByTestId('oh-response-error-held').filter({ visible: true });
}

/** The trust's press on a failed held send's panel; read with no box open, where it is the one press drawn. */
function panelPress(): Locator {
  return workbench.getByTestId('oh-arrival-trust-grant').filter({ visible: true });
}

/** The title of the strip tag's open box. */
function stripBoxTitle(): Locator {
  return workbench.locator('.oh-info-popover-title').filter({ visible: true });
}

/** The word the held collection's sidebar row carries while this device holds it back. */
function rowWord(): Locator {
  return workbench.locator(`[data-item-id="req-col-${heldCollectionUid}"]`).getByText('not trusted', { exact: true });
}

/**
 * The held collection's row `⋯` → "Stop trusting on this device". The
 * row shows its `⋯` under the pointer and the hidden window settles no
 * hover, so the press that opens the menu is dispatched.
 */
async function stopTrustingFromTheRow(): Promise<void> {
  await workbench
    .locator(`[data-item-id="req-col-${heldCollectionUid}"] .rules-sidebar-collection-actions .anticon-ellipsis`)
    .dispatchEvent('click');
  await workbench
    .locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item', {
      hasText: 'Stop trusting on this device',
    })
    .click();
}

/** The strip's tags open under the pointer. The hidden window settles no hover, so the pointer's arrival is dispatched. */
async function openStripBox(): Promise<Locator> {
  await stripTag().dispatchEvent('mouseover');
  const box = workbench.getByTestId('oh-left-out-box').filter({ visible: true });
  await expect(box).toHaveCount(1);
  return box;
}

async function closeStripBox(): Promise<void> {
  await stripTag().dispatchEvent('mouseout');
  await expect(workbench.getByTestId('oh-left-out-box').filter({ visible: true })).toHaveCount(0);
}

/** One press of the editor's Send; the headers the rig was reached with. */
async function sendAndReadHeaders(): Promise<http.IncomingHttpHeaders> {
  const before = reached.length;
  await workbench.getByRole('button', { name: /Send$/ }).filter({ visible: true }).click();
  await expect.poll(() => reached.length, { timeout: 10_000 }).toBe(before + 1);
  return reached[before];
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(120_000);
  rig = http.createServer((req, res) => {
    reached.push(req.headers);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{}');
  });
  await new Promise<void>((resolve) => rig.listen(0, '127.0.0.1', resolve));
  const rigUrl = `http://127.0.0.1:${(rig.address() as AddressInfo).port}/echo`;

  scratchDir = await mkdtemp(path.join(tmpdir(), 'oh-arrival-trust-e2e-'));
  const userData = path.join(scratchDir, 'profile');
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': { 'mcp.enabled': true, 'mcp.allowWrite': true, 'backend.bindPort': DAEMON_PORT },
      },
      secrets: {},
    }),
  );
  electronApp = await launchDesktopApp(APP_ROOT, userData, {}, SHOWN ? [] : ['--hidden']);
  workbench = await electronApp.firstWindow();

  // Engine-ready gate: the pre-engine rpc queue answers once the spine
  // is up, so one bridge round-trip is the readiness probe.
  await expect
    .poll(
      async () => {
        try {
          const res = await invoke<{ activeWorkspaceId: string | null }>({ type: 'getActiveWorkspaceId' });
          workspaceId = res.activeWorkspaceId ?? '';
          return workspaceId !== '';
        } catch {
          return false;
        }
      },
      { timeout: 45_000 },
    )
    .toBe(true);
  await expect
    .poll(
      async () => {
        try {
          return (await fetch(`${ORIGIN}/healthz`)).status;
        } catch {
          return 0;
        }
      },
      { timeout: 45_000 },
    )
    .toBe(200);
  const minted = await invoke<{ ok: boolean; secret?: string }>({
    type: 'oh.daemon.tokens.mint',
    label: 'arrival-trust-desktop-e2e',
  });
  expect(minted.ok).toBe(true);
  token = minted.secret ?? '';
  expect((await rpc('initialize', INITIALIZE_PARAMS)).status).toBe(200);

  const requestUid = await seedRequest({
    name: 'arrival trust: scripted',
    method: 'GET',
    url: rigUrl,
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    preRequestScript: "oh.setHeader('x-from-script', 'ran');",
  });
  await showRequestsView();
  await collapseDocsPanel();
  await openRequest(requestUid);
});

test.afterAll(async () => {
  await electronApp?.close();
  rig?.closeAllConnections();
  rig?.close();
  await Promise.all([httpsEcho?.close(), authProxy?.close()]);
  if (scratchDir) await rm(scratchDir, { recursive: true, force: true });
});

test('D1 — a request of the collection the tools made carries the grant’s chip on its Scripts tab; its press opens the collection’s box and switches no tab', async () => {
  const record = (await keptRecord()) as { heldCollections: string[] };
  expect(record).toEqual({ workspaceHeld: false, heldCollections: [expect.any(String)] });
  heldCollectionUid = record.heldCollections[0];
  await expect(rowWord()).toHaveCount(1);

  const chip = grantChip();
  await expect(chip).toHaveCount(1);
  await expect(chip).toHaveAttribute('aria-label', 'Not trusted on this device');
  await expect(modeChip()).toHaveCount(0);

  // The chip rides the label's own line: inside the tab, never under or beside it.
  const tabBox = await scriptsTab().boundingBox();
  const chipBox = await chip.boundingBox();
  if (tabBox === null || chipBox === null) throw new Error('the Scripts tab or its chip has no box');
  expect(chipBox.x).toBeGreaterThanOrEqual(tabBox.x);
  expect(chipBox.x + chipBox.width).toBeLessThanOrEqual(tabBox.x + tabBox.width);
  expect(chipBox.y).toBeGreaterThanOrEqual(tabBox.y);
  expect(chipBox.y + chipBox.height).toBeLessThanOrEqual(tabBox.y + tabBox.height);

  await expect(scriptsTab()).toHaveAttribute('aria-selected', 'false');
  await chip.click();
  const box = grantBox();
  await expect(box).toHaveCount(1);
  await expect(scriptsTab()).toHaveAttribute('aria-selected', 'false');

  await expect(box).toContainText('Not trusted on this device');
  await expect(box).toContainText(
    'Scripts in this collection do not run and its requests read no secret kept on this device until you trust it.',
  );
  await expect(box.getByTestId('oh-arrival-trust-scripts')).toHaveText(
    '1 script in this collection, its folders and its requests',
  );
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this collection');
  await expect(box.getByTestId('oh-arrival-trust-developer')).toHaveCount(0);
  // Its laid-out width: the box zooms in, so its drawn rectangle is narrower for a moment.
  expect(await box.evaluate((el: HTMLElement) => el.offsetWidth)).toBe(470);

  // The chip's second press closes its box.
  await chip.click();
  await expect(grantBox()).toHaveCount(0);
});

test('hold the window open with the box, the collection still held', async () => {
  test.skip(!HOLD, 'set OH_E2E_HOLD=1 to show the window and keep it open before the collection is trusted');
  test.setTimeout(0);
  await grantChip().click();
  await expect(grantBox()).toHaveCount(1);
  console.log('[arrival-trust-desktop] holding the window open — stop the runner to close it');
  await new Promise(() => {});
});

test('D2 — a Send while the collection is held goes without its script, and its response says so and offers the trust', async () => {
  const headers = await sendAndReadHeaders();
  expect(headers['x-from-script']).toBeUndefined();
  await expect(grantChip()).toHaveCount(1);

  await expect(stripTag()).toHaveText(ONE_NOT_RUN);
  await expect(stripTag()).toHaveClass(/ant-tag-warning/);
  const box = await openStripBox();
  await expect(stripBoxTitle()).toHaveText('Not trusted on this device');
  await expect(workbench.getByText(HOLD_SENTENCE)).toBeVisible();
  await expect(box.getByTestId('oh-left-out-script')).toHaveCount(1);
  await expect(box.getByTestId('oh-left-out-script')).toContainText('Not run');
  await expect(box.getByTestId('oh-left-out-script')).toContainText('Before request · Request');
  await expect(box).toContainText('Trust it, then try again.');
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this collection');
  await closeStripBox();
});

test('hold the window open on the response, its strip’s box open and the collection still held', async () => {
  test.skip(!HOLD_AT_STRIP, 'set OH_E2E_HOLD=strip to show the window and keep it open on a held send’s response');
  test.setTimeout(0);
  await openStripBox();
  console.log('[arrival-trust-desktop] holding the window open at the strip — stop the runner to close it');
  await new Promise(() => {});
});

test('D3 — the box’s press trusts the collection: the main process keeps it, the chip turns back, and the next Send runs the script', async () => {
  await grantChip().click();
  await grantBox().getByTestId('oh-arrival-trust-grant').click();

  await expect(modeChip()).toHaveCount(1);
  await expect(grantChip()).toHaveCount(0);
  await expect(grantBox()).toHaveCount(0);
  expect(await keptRecord()).toEqual({ workspaceHeld: false, heldCollections: [] });
  await expect(rowWord()).toHaveCount(0);

  // The response on the page is still the one that went without: its tag stays and says the past in the
  // neutral tone, and its box says so with a check, no press left in it.
  await expect(stripTag()).toHaveText(ONE_SENT_BEFORE);
  await expect(stripTag()).not.toHaveClass(/ant-tag-warning/);
  const box = await openStripBox();
  await expect(stripBoxTitle()).toHaveText(TITLE_SENT_BEFORE);
  await expect(box.getByTestId('oh-left-out-trusted')).toHaveText('Trusted now: try again.');
  await expect(box.getByTestId('oh-left-out-trusted').locator('.anticon-check-circle')).toHaveCount(1);
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveCount(0);
  await closeStripBox();

  const headers = await sendAndReadHeaders();
  expect(headers['x-from-script']).toBe('ran');
  await expect(stripTag()).toHaveCount(0);
});

test('D4 — the trust taken back from the row’s ⋯ menu holds the collection again, and the strip’s own press trusts it: the main process keeps each, the chip turns back, and the next Send runs the script', async () => {
  await stopTrustingFromTheRow();
  await expect(grantChip()).toHaveCount(1);
  await expect(rowWord()).toHaveCount(1);
  expect(await keptRecord()).toEqual({ workspaceHeld: false, heldCollections: [heldCollectionUid] });
  await expect(workbench.locator('.ant-modal').filter({ visible: true })).toHaveCount(0);

  const held = await sendAndReadHeaders();
  expect(held['x-from-script']).toBeUndefined();
  await expect(stripTag()).toHaveText(ONE_NOT_RUN);

  const box = await openStripBox();
  await box.getByTestId('oh-arrival-trust-grant').click();
  await expect(box.getByTestId('oh-left-out-trusted')).toHaveText('Trusted now: try again.');
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveCount(0);
  await expect(modeChip()).toHaveCount(1);
  await expect(grantChip()).toHaveCount(0);
  expect(await keptRecord()).toEqual({ workspaceHeld: false, heldCollections: [] });
  await expect(rowWord()).toHaveCount(0);
  await expect(stripTag()).toHaveText(ONE_SENT_BEFORE);
  await closeStripBox();

  const headers = await sendAndReadHeaders();
  expect(headers['x-from-script']).toBe('ran');
  await expect(stripTag()).toHaveCount(0);
});

test('D5 — a held Send that fails draws no strip: its header row carries the tag, and its box offers the trust', async () => {
  // Nothing listens on port 1: the send fails before any response head.
  const unreachableUid = await seedRequest({
    name: 'arrival trust: unreachable',
    method: 'GET',
    url: 'http://127.0.0.1:1/unreachable',
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    preRequestScript: "oh.setHeader('x-from-script', 'ran');",
  });
  expect(
    await invoke<{ success: boolean }>({
      type: 'oh.arrivalTrust.holdCollection',
      workspaceId,
      uid: heldCollectionUid,
    }),
  ).toEqual({ success: true });
  await openRequest(unreachableUid);
  await expect(grantChip()).toHaveCount(1);

  await workbench.getByRole('button', { name: /Send$/ }).filter({ visible: true }).click();
  await expect(stripTag()).toHaveText(ONE_NOT_RUN, { timeout: 15_000 });
  await expect(workbench.getByTestId('oh-response-status').filter({ visible: true })).toHaveCount(0);
  // The panel says the hold's sentence under the fact, and offers the same trust as the tag's box.
  await expect(panelHoldLine()).toHaveText(HOLD_SENTENCE);
  await expect(panelPress()).toHaveText('Trust this collection');
  const box = await openStripBox();
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this collection');
  await closeStripBox();
});

test('D6 — a held Send that names a proxy credential goes to its proxy without it and its box names the entry not read; trusted, the same Send authenticates', async () => {
  const material = await mintLocalhostCert(scratchDir);
  const echo = await startHttpsEcho(material);
  const proxy = await startConnectProxy(PROXY_PAIR);
  httpsEcho = echo;
  authProxy = proxy;

  const held = { workspaceHeld: false, heldCollections: [heldCollectionUid] };
  expect(await keptRecord()).toEqual(held);
  await importVaultEntries('e2e0at06', [{ uid: 'vlt0at06', kind: 'string', name: PROXY_ENTRY, value: PROXY_PAIR }]);
  expect(await keptRecord()).toEqual(held);

  const proxiedUid = await seedRequest({
    name: 'arrival trust: proxied',
    method: 'GET',
    url: `https://localhost:${echo.port}/`,
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    sslVerification: false,
    proxyMode: 'url',
    proxyUrl: `http://127.0.0.1:${proxy.port}`,
    proxyCredentialRef: PROXY_ENTRY,
  });
  await openRequest(proxiedUid);
  await expect(grantChip()).toHaveCount(1);

  // Held: the proxy is asked with no credential, and its 407 comes back as the transport's own fact, the
  // hold's sentence under it where the transport's advice would stand.
  await workbench.getByRole('button', { name: /Send$/ }).filter({ visible: true }).click();
  await expect(workbench.getByTestId('oh-response-error').filter({ visible: true })).toContainText(
    'requires authentication (407)',
    { timeout: 15_000 },
  );
  await expect(panelHoldLine()).toHaveText(HOLD_SENTENCE);
  await expect(workbench.getByTestId('oh-response-error-advice').filter({ visible: true })).toHaveCount(0);
  expect(proxy.tunnels).toEqual([]);
  await expect(stripTag()).toHaveText('Not trusted');
  const box = await openStripBox();
  const entryRow = box.getByTestId('oh-left-out-proxy-credential');
  await expect(entryRow).toHaveCount(1);
  await expect(entryRow).toContainText('Not read');
  await expect(entryRow).toContainText('Proxy credentials');
  await expect(entryRow).toContainText(PROXY_ENTRY);
  await expect(box.getByTestId('oh-left-out-certificate')).toHaveCount(0);
  await expect(box.getByTestId('oh-left-out-script')).toHaveCount(0);

  await closeStripBox();

  // Trusted by the panel's own press, its "Send again" carries the credential through the proxy.
  await panelPress().click();
  const trusted = workbench.getByTestId('oh-response-error-trusted').filter({ visible: true });
  await expect(trusted).toHaveText('Trusted now: try again.');
  await expect(trusted.locator('.anticon-check-circle')).toHaveCount(1);
  await expect(panelPress()).toHaveCount(0);
  await expect(stripTag()).toHaveText('Sent before trust');
  expect(await keptRecord()).toEqual({ workspaceHeld: false, heldCollections: [] });
  await workbench.getByTestId('oh-response-error-send-again').filter({ visible: true }).click();
  await expect(workbench.getByTestId('oh-response-status').filter({ visible: true })).toContainText('200', {
    timeout: 15_000,
  });
  expect(proxy.tunnels).toEqual([`localhost:${echo.port}`]);
  await expect(stripTag()).toHaveCount(0);
});

test('hold the window open on a held send that names a proxy credential and a client certificate, its strip’s box open', async () => {
  test.skip(
    !HOLD_AT_ENTRIES,
    'set OH_E2E_HOLD=entries to show the window and keep it open on a held send’s two entries not read',
  );
  test.setTimeout(0);
  if (httpsEcho === undefined || authProxy === undefined) throw new Error('D6 left no echo or no proxy');
  const client = await mintClientCert(scratchDir);
  await importVaultEntries('e2e0at07', [
    {
      uid: 'vlt0at07',
      kind: 'client-certificate',
      name: CERTIFICATE_ENTRY,
      cert: client.cert.toString(),
      key: client.key.toString(),
    },
  ]);
  const bothUid = await seedRequest({
    name: 'arrival trust: two entries',
    method: 'GET',
    url: `https://localhost:${httpsEcho.port}/`,
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    sslVerification: false,
    proxyMode: 'url',
    proxyUrl: `http://127.0.0.1:${authProxy.port}`,
    proxyCredentialRef: PROXY_ENTRY,
    clientCertificateRef: CERTIFICATE_ENTRY,
  });
  expect(
    await invoke<{ success: boolean }>({ type: 'oh.arrivalTrust.holdCollection', workspaceId, uid: heldCollectionUid }),
  ).toEqual({ success: true });
  await openRequest(bothUid);
  await expect(grantChip()).toHaveCount(1);

  await workbench.getByRole('button', { name: /Send$/ }).filter({ visible: true }).click();
  await expect(stripTag()).toHaveText('Not trusted', { timeout: 15_000 });
  const box = await openStripBox();
  await expect(box.getByTestId('oh-left-out-proxy-credential')).toHaveCount(1);
  await expect(box.getByTestId('oh-left-out-certificate')).toHaveCount(1);
  console.log('[arrival-trust-desktop] holding the window open at the two entries — stop the runner to close it');
  await new Promise(() => {});
});

test('D7 — the workspace’s trust taken back on its Workspace Manager row: the row says "Not trusted" and its button goes, the main process holds the workspace, and the collection’s sidebar row says so', async () => {
  expect(await keptRecord()).toEqual({ workspaceHeld: false, heldCollections: [] });
  await expect(rowWord()).toHaveCount(0);

  await workbench.locator('[aria-label*="editing workspace:"]').filter({ visible: true }).first().click();
  await workbench.getByText('Manage workspaces', { exact: true }).click();
  const row = workbench.getByTestId(`workspace-row-${workspaceId}`);
  const takeBack = row.getByRole('button', { name: 'Stop trusting on this device', exact: true });
  const mark = workbench.getByTestId(`workspace-not-trusted-${workspaceId}`);
  await expect(takeBack).toHaveCount(1);
  await expect(mark).toHaveCount(0);

  await takeBack.click();
  await expect(mark).toHaveText('Not trusted');
  await expect(takeBack).toHaveCount(0);
  expect(await keptRecord()).toEqual({ workspaceHeld: true, heldCollections: [] });
  await expect(workbench.locator('.ant-modal').filter({ visible: true })).toHaveCount(0);
  await expect(rowWord()).toHaveCount(1);
});
