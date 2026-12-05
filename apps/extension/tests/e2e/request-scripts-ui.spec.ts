/**
 * Request-scripts UI e2e — the DOM counterpart to
 * `request-scripts.spec.ts`.
 *
 * Types a script into the Scripts tab's Monaco editor → Send → asserts
 * the outcome surfaces through the UI: a pre-request mutation lands on
 * the wire (read back from `/api/echo`), console output shows in the
 * response Console tab, and post-response `oh.test` results show in the
 * response Assertions tab (PASS / FAIL).
 *
 * The editor's own word is held here too: where a script runs in the
 * engine's room, the Scripts tab offers `crypto.subtle` as that room has
 * it and underlines `Intl`, which the room has not.
 *
 * This is also the regression guard for the Send-drops-scripts bug:
 * `handleSend` must carry `preRequestScript` / `postResponseScript` into
 * the executed draft, or none of these assertions hold.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { API_ECHO_URL } from '../../../../playground/scripts/api-client-matrix';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

let context: BrowserContext;
let extensionId: string;
let workbench: WorkbenchPage;
let page: Page;
const uids = new Map<string, string>();

const SEEDS = [
  'scripts-ui-pre',
  'scripts-ui-console',
  'scripts-ui-pass',
  'scripts-ui-fail',
  'scripts-ui-csp',
  'scripts-ui-room',
];

test.beforeAll(async () => {
  context = await launchExtensionContext('', extensionPath);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  extensionId = sw.url().split('/')[2]!;

  page = await context.newPage();
  workbench = await WorkbenchPage.open(page, extensionId);

  for (const name of SEEDS) {
    uids.set(
      name,
      await workbench.seedRequest({
        name,
        method: 'POST',
        url: API_ECHO_URL,
        auth: { type: 'none' },
        body: { type: 'none' },
      }),
    );
  }
  await workbench.reload();
  await workbench.showRequestsView();
  await workbench.collapseRightSidebar();
});

test.afterAll(async () => {
  await context.close();
});

interface Echo {
  headers: Record<string, string | string[] | undefined>;
}

test.describe('Request editor — the Scripts tab says what a script has in its room', () => {
  const suggestions = () => page.locator('.suggest-widget').filter({ visible: true }).first();
  const offered = (name: string) =>
    suggestions()
      .locator('.monaco-list-row .label-name')
      .filter({ hasText: new RegExp(`^${name}$`) });

  test('crypto.subtle is offered as hashing and HMAC signing, and nothing past them', async () => {
    await workbench.openRequest(uids.get('scripts-ui-room')!);
    await workbench.openEditorTab(/Scripts/);
    await workbench.fillMonaco(0, 'crypto.subtle.');
    await page.keyboard.press('Control+Space');
    await suggestions().waitFor({ state: 'visible', timeout: 5_000 });
    for (const name of ['digest', 'sign', 'verify', 'generateKey', 'importKey', 'exportKey']) {
      await expect(offered(name), name).toHaveCount(1);
    }
    for (const name of ['encrypt', 'decrypt', 'deriveBits', 'deriveKey']) {
      await expect(offered(name), name).toHaveCount(0);
    }
    await page.keyboard.press('Escape');
  });

  test('a use of Intl is underlined with its sentence; the word in a text or a comment is not, and Intl is still offered', async () => {
    await workbench.openRequest(uids.get('scripts-ui-room')!);
    await workbench.openEditorTab(/Scripts/);
    await workbench.fillMonaco(0, `const made = new Intl.NumberFormat('en'); const text = 'Intl'; // Intl`);
    const underline = page.locator('.monaco-editor .squiggly-warning').filter({ visible: true });
    await expect(underline).toHaveCount(1);

    await page
      .locator('.monaco-editor .view-line span')
      .filter({ hasText: /^Intl$/ })
      .first()
      .hover();
    await expect(page.locator('.monaco-hover').filter({ visible: true }).first()).toContainText(
      'A script has no Intl here.',
    );

    // A script already there when its tab opens is marked with no edit.
    await workbench.openEditorTab(/Body/);
    await expect(underline).toHaveCount(0);
    await workbench.openEditorTab(/Scripts/);
    await expect(underline).toHaveCount(1);

    await workbench.fillMonaco(0, 'Int');
    await page.keyboard.press('Control+Space');
    await suggestions().waitFor({ state: 'visible', timeout: 5_000 });
    await expect(offered('Intl')).toHaveCount(1);
    await page.keyboard.press('Escape');
    // No use is left in the buffer: the underline goes with it.
    await expect(underline).toHaveCount(0);
  });
});

test.describe('Request editor — scripts written in the DOM run on Send', () => {
  test('a pre-request script mutates the outgoing request', async () => {
    await workbench.openRequest(uids.get('scripts-ui-pre')!);
    await workbench.openEditorTab(/Scripts/);
    await workbench.fillMonaco(0, `oh.setHeader('X-Pre', 'from-ui-script');`);
    await workbench.send();
    const echo = await workbench.responseEcho<Echo>();
    expect(echo.headers['x-pre']).toBe('from-ui-script');
  });

  test('pre-request console output shows in the response Console tab', async () => {
    await workbench.openRequest(uids.get('scripts-ui-console')!);
    await workbench.openEditorTab(/Scripts/);
    await workbench.fillMonaco(0, `console.log('hello from pre'); oh.setHeader('X-Log', 'on');`);
    await workbench.send();
    await workbench.responseStatusText(); // wait for the response to render
    await workbench.openResponseTab(/Console/);
    await expect(workbench.responseRegion().getByText('hello from pre')).toBeVisible();
  });

  test('a passing post-response assertion shows in the Assertions tab', async () => {
    await workbench.openRequest(uids.get('scripts-ui-pass')!);
    await workbench.openEditorTab(/Scripts/);
    await workbench.selectScriptRail('After response');
    await workbench.fillMonaco(0, `oh.test('status ok', () => oh.expect(oh.response.status).toBe(200));`);
    await workbench.send();
    await workbench.responseStatusText();
    await workbench.openResponseTab(/Assertions/);
    await expect(workbench.responseRegion().getByText('PASS', { exact: true })).toBeVisible();
    await expect(workbench.responseRegion().getByText('status ok')).toBeVisible();
  });

  test('a failing post-response assertion shows in the Assertions tab', async () => {
    await workbench.openRequest(uids.get('scripts-ui-fail')!);
    await workbench.openEditorTab(/Scripts/);
    await workbench.selectScriptRail('After response');
    await workbench.fillMonaco(0, `oh.test('always fails', () => oh.expect(1).toBe(2));`);
    await workbench.send();
    await workbench.responseStatusText();
    await workbench.openResponseTab(/Assertions/);
    await expect(workbench.responseRegion().getByText('FAIL', { exact: true })).toBeVisible();
    await expect(workbench.responseRegion().getByText('always fails')).toBeVisible();
  });

  test('a raw fetch from a script is blocked; the Console tab shows BLOCKED', async () => {
    // The sandbox CSP (`connect-src 'none'`) refuses a script's own fetch.
    // Driven through the editor end-to-end: type the script → Send → the
    // Console tab surfaces the BLOCKED outcome. `/api/echo` is CORS-open,
    // so without the CSP this would log ALLOWED instead.
    await workbench.openRequest(uids.get('scripts-ui-csp')!);
    await workbench.openEditorTab(/Scripts/);
    // Single line on purpose: typed into Monaco via insertText, a multi-line
    // script trips the editor's auto-indent / auto-close-brackets and lands
    // a stray `}`. One statement keeps the inserted text verbatim.
    await workbench.fillMonaco(
      0,
      `try { await fetch('${API_ECHO_URL}?raw=1'); console.log('raw-fetch-outcome', 'ALLOWED'); } catch (e) { console.log('raw-fetch-outcome', 'BLOCKED', e instanceof Error ? e.message : String(e)); }`,
    );
    await workbench.send();
    await workbench.responseStatusText();
    await workbench.openResponseTab(/Console/);
    await expect(workbench.responseRegion().getByText(/raw-fetch-outcome BLOCKED/)).toBeVisible();
  });
});
