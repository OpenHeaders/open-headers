/**
 * The desktop app's script editor by the shown workspace's script mode,
 * in the BUILT app — a workspace's scripts ride Safe (the engine's
 * room) or Developer (the full runtime) on this device, and the editor
 * says what the room has for the first alone. The mode is switched by
 * the Scripts tab's own chip, with the editor open.
 *
 *   E1  Safe: a use of `Intl` is underlined, and `crypto.subtle` is
 *       offered as hashing and HMAC signing.
 *   E2  Switched to Developer: the underline goes, and the whole of
 *       `crypto.subtle` is offered.
 *   E3  Switched back to Safe: the room's again, both.
 *
 * Requires `pnpm turbo build --filter=@openheaders/desktop` first. It
 * dials no playground and shows no window: the app starts hidden, as
 * from a login item, where presses and keys drive the workbench as in
 * a shown one. A hover does not settle in a window never shown, so the
 * underline's sentence is not read here: the extension's and the served
 * tab's legs hold it, off the same editor.
 *
 * The request is seeded through the real MCP `requests_save` write tool
 * (the http-version idiom).
 */

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
// Port etiquette: off every prior suite's ports.
const DAEMON_PORT = 23837;

const ORIGIN = `http://127.0.0.1:${DAEMON_PORT}`;
const MCP_URL = `${ORIGIN}/mcp`;

const INITIALIZE_PARAMS = {
  protocolVersion: '2025-06-18',
  capabilities: {},
  clientInfo: { name: 'openheaders-script-editor-desktop-client', version: '0.0.0' },
};

const ROOM_HAS = ['digest', 'sign', 'importKey'];
const ROOM_HAS_NOT = ['encrypt', 'deriveKey'];

let electronApp: ElectronApplication;
let workbench: Page;
let token: string;
let scratchDir: string;
let requestUid: string;

async function invoke<T>(message: Record<string, unknown>): Promise<T> {
  return (await workbench.evaluate(async (msg) => {
    const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
    return await bridge.invoke(msg);
  }, message)) as T;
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

// ── Workbench DOM helpers (the shared UI's selectors) ────────────────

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

// ── The script editor ────────────────────────────────────────────────

/** One line, inserted whole: typed keys would meet the editor's own bracket and indent rules. */
async function fillScript(text: string): Promise<void> {
  await workbench.locator('.monaco-editor').filter({ visible: true }).first().click();
  await workbench.keyboard.press('ControlOrMeta+A');
  await workbench.keyboard.press('Backspace');
  await workbench.keyboard.insertText(text);
}

function underline(): Locator {
  return workbench.locator('.monaco-editor .squiggly-warning').filter({ visible: true });
}

/** One use of `Intl`, and the word in a text and in a comment, which are no use. */
async function writeIntlLine(): Promise<void> {
  await fillScript(`const made = new Intl.NumberFormat('en'); const text = 'Intl'; // Intl`);
  await workbench.keyboard.press('Escape');
}

const suggestions = () => workbench.locator('.suggest-widget').filter({ visible: true }).first();
const offered = (name: string) =>
  suggestions()
    .locator('.monaco-list-row .label-name')
    .filter({ hasText: new RegExp(`^${name}$`) });

/** Which of `names` the editor offers after `crypto.subtle.`. */
async function subtleOffers(names: string[]): Promise<string[]> {
  await fillScript('crypto.subtle.');
  await workbench.keyboard.press('Control+Space');
  await suggestions().waitFor({ state: 'visible', timeout: 5_000 });
  await expect(offered('digest')).toHaveCount(1);
  const found: string[] = [];
  for (const name of names) if ((await offered(name).count()) === 1) found.push(name);
  await workbench.keyboard.press('Escape');
  return found;
}

function modeChip(): Locator {
  return workbench.getByTestId('oh-script-mode-tag').filter({ visible: true }).first();
}

/** Picks a mode in the chip's own chooser, and closes it by the chip. */
async function pickMode(mode: 'safe' | 'developer'): Promise<void> {
  await modeChip().click();
  const option = workbench.getByTestId(`oh-script-mode-option-${mode}`).filter({ visible: true }).first();
  await option.waitFor({ state: 'visible', timeout: 3_000 });
  await option.click();
  await expect(option).toHaveAttribute('aria-checked', 'true');
  await modeChip().click();
  await option.waitFor({ state: 'hidden', timeout: 3_000 });
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(120_000);
  scratchDir = await mkdtemp(path.join(tmpdir(), 'oh-script-editor-e2e-'));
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
  electronApp = await launchDesktopApp(APP_ROOT, userData, {}, ['--hidden']);
  workbench = await electronApp.firstWindow();

  // Engine-ready gate: the pre-engine rpc queue answers once the spine
  // is up, so one bridge round-trip is the readiness probe.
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
    label: 'script-editor-desktop-e2e',
  });
  expect(minted.ok).toBe(true);
  token = minted.secret ?? '';
  expect((await rpc('initialize', INITIALIZE_PARAMS)).status).toBe(200);

  requestUid = await seedRequest({
    name: 'script editor: modes',
    method: 'GET',
    url: 'https://api.openheaders.io/v1/ping',
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
  });
  await showRequestsView();
  await collapseDocsPanel();
  await openRequest(requestUid);
  await workbench
    .getByRole('tab', { name: /Scripts/ })
    .filter({ visible: true })
    .first()
    .click();
  // The collection the tool minted is held on this device, and its
  // Scripts tab carries the grant's chip until John trusts it: the
  // script mode's chip stands there after.
  await workbench.getByTestId('oh-arrival-trust-tag').filter({ visible: true }).click();
  await workbench.getByTestId('oh-arrival-trust-grant').filter({ visible: true }).click();
  await expect(modeChip()).toBeVisible();
});

test.afterAll(async () => {
  await electronApp?.close();
  if (scratchDir) await rm(scratchDir, { recursive: true, force: true });
});

test('E1 — a Safe workspace: crypto.subtle is offered as the room has it, and a use of Intl is underlined', async () => {
  expect(await subtleOffers([...ROOM_HAS, ...ROOM_HAS_NOT])).toEqual(ROOM_HAS);
  await writeIntlLine();
  await expect(underline()).toHaveCount(1);
});

test('E2 — switched to Developer mode by the chip: the underline goes from the same buffer, and the whole of crypto.subtle is offered', async () => {
  await pickMode('developer');
  await expect(underline()).toHaveCount(0);
  expect(await subtleOffers([...ROOM_HAS, ...ROOM_HAS_NOT])).toEqual([...ROOM_HAS, ...ROOM_HAS_NOT]);
  await writeIntlLine();
});

test('E3 — switched back to Safe: the underline comes to the same buffer with no edit, and the room’s crypto.subtle again', async () => {
  await pickMode('safe');
  await expect(underline()).toHaveCount(1);
  expect(await subtleOffers([...ROOM_HAS, ...ROOM_HAS_NOT])).toEqual(ROOM_HAS);
});
