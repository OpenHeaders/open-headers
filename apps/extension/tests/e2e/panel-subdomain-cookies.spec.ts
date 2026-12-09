/**
 * Panel e2e for a site of several hosts — a page on one subdomain whose
 * requests go to its sibling subdomains and carry cookies:
 *
 *   1. The page (`app.`) and two siblings (`api.`, `cdn.`) each set two
 *      host-only cookies; the page also sets two for the whole domain.
 *      A credentialed request to a sibling sends the domain's cookies
 *      and that sibling's own, never the page's host-only ones.
 *   2. More filters → "Subdomain requests" leaves the sibling rows and
 *      drops the page's own host and the other site.
 *   3. Storage → Cookies lists every host the page reached — the
 *      page, its siblings, a redirect hop's — and its hosts menu
 *      narrows the list to the page or to the hosts ticked by name.
 *   4. A request's "Show in Storage" adds its own host to the list and
 *      marks every cookie the request sent.
 *   5. In a request's Cookies tab a sibling host's cookies are the
 *      site's own; a cookie of another site says "3rd-party".
 *
 * `OH_E2E_HOLD=1` keeps the window open after the legs, for a look.
 *
 * The hosts are mapped to the playground in the browser alone
 * (`--host-resolver-rules`). Panel recipe: `panel.html?ohInspectTabId=N`
 * + the CDP tab pin — a real DevTools window is unreachable from
 * Playwright.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

const SITE = 'oh-e2e.test';
const PORT = 3000;
const PAGE_ORIGIN = `http://app.${SITE}:${PORT}`;
const API_ORIGIN = `http://api.${SITE}:${PORT}`;
const CDN_ORIGIN = `http://cdn.${SITE}:${PORT}`;
const SSO_ORIGIN = `http://sso.${SITE}:${PORT}`;
const OTHER_SITE_ORIGIN = `http://127.0.0.1:${PORT}`;
const SITE_COOKIES_PATH = '/storage/site-cookies';

let context: BrowserContext;
let workbench: WorkbenchPage;
let sitePage: Page;
let panelPage: Page;

interface SiteCookiesAnswer {
  host: string;
  cookie: string;
}

/** A credentialed read of a host's cookie endpoint from the page; `leg`
 *  names the row in the request list. */
function siteCookies(origin: string, leg: string, domain?: string): Promise<SiteCookiesAnswer> {
  const query = domain ? `leg=${leg}&domain=${domain}` : `leg=${leg}`;
  return sitePage.evaluate(
    (url: string) => fetch(url, { credentials: 'include' }).then((r) => r.json()),
    `${origin}${SITE_COOKIES_PATH}?${query}`,
  );
}

function rows(leg: string): Locator {
  return panelPage.locator('.dt-row').filter({ hasText: `leg=${leg}` });
}

interface CdpSnapshotEntry {
  context?: { tabs?: { tabId: number }[] };
}

/** The `cdp` Status entry via the production snapshot RPC. */
async function cdpStatus(): Promise<CdpSnapshotEntry> {
  const res = await workbench.rpc<{ snapshot?: { cdp?: CdpSnapshotEntry } }>('getStatusSnapshot');
  return res.snapshot?.cdp ?? {};
}

/** The Cookies section's hosts menu trigger — it reads the choice itself. */
function hostsTrigger(): Locator {
  return panelPage.locator('.dt-storage-scope-bar .dt-toolbar-dropdown');
}

function hostCheckbox(host: string): Locator {
  return panelPage.locator('.dt-scope-menu label').filter({ hasText: host }).getByRole('checkbox');
}

function jarRow(name: string): Locator {
  return panelPage.locator('.dt-storage-row').filter({ has: panelPage.locator(`.dt-storage-key[title="${name}"]`) });
}

async function setSubdomainFilter(checked: boolean): Promise<void> {
  await panelPage.locator('.dt-toolbar .dt-toolbar-dropdown').filter({ hasText: 'More filters' }).click();
  await panelPage.getByLabel('Subdomain requests', { exact: true }).setChecked(checked);
  await panelPage.keyboard.press('Escape');
}

test.beforeAll(async () => {
  test.setTimeout(90_000);
  context = await launchExtensionContext('', extensionPath, [
    `--host-resolver-rules=MAP *.${SITE} 127.0.0.1`,
    // Suppress the debugging infobar so attach commits without layout shifts.
    '--silent-debugger-extension-api',
  ]);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2]!;

  const workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, extensionId);

  // Seed flags from the PAGE context (shared extension-origin storage).
  // `inspection.cdpEnabled` defaults OFF — the attach must be an explicit
  // user choice — so the spec opts in through the persisted user-settings
  // dict, the same write any settings surface makes.
  await workbenchPage.evaluate(
    () =>
      new Promise<void>((resolve) => {
        chrome.storage.local.set(
          {
            onboardingCompleted: true,
            panelOnboardingCompleted: true,
            'oh.settings.user': { 'inspection.cdpEnabled': true },
          },
          () => resolve(),
        );
      }),
  );

  sitePage = await context.newPage();
  await sitePage.goto(`${PAGE_ORIGIN}/`);
  const tabId = await workbench.tabIdForUrl(`${PAGE_ORIGIN}/`);

  // A pin sent while the background is still starting is dropped — pin
  // until the tab shows in the attach roster, and only then open the panel.
  await expect(async () => {
    await workbench.rpc('setCdpTabPin', { tabId, pinned: true });
    expect((await cdpStatus()).context?.tabs?.some((t) => t.tabId === tabId)).toBe(true);
  }).toPass({ timeout: 20_000 });

  panelPage = await context.newPage();
  // A crashed panel fails every locator with a bare not-found — surface
  // the page error itself.
  panelPage.on('pageerror', (err) => console.error('[panel pageerror]', err.stack ?? err.message));
  await panelPage.goto(`chrome-extension://${extensionId}/panel.html?ohInspectTabId=${tabId}`);
  await panelPage.locator('.dt-panel-root').waitFor({ state: 'visible', timeout: 5_000 });

  // The page loads again under the panel: its own document becomes a
  // row and the panel learns the page's origin, which the filter needs.
  await sitePage.reload();
  await expect(panelPage.locator('.dt-row').first()).toBeVisible();
});

test.afterAll(async () => {
  await context.close();
});

test('requests to sibling subdomains send the domain’s cookies and their own', async () => {
  await siteCookies(PAGE_ORIGIN, 'app', SITE);
  await expect(rows('app')).toHaveCount(1);

  // The first read of a sibling sets its host-only pair; the second sends it.
  const apiFirst = await siteCookies(API_ORIGIN, 'api');
  const apiSecond = await siteCookies(API_ORIGIN, 'api');
  await siteCookies(CDN_ORIGIN, 'cdn');
  const cdnSecond = await siteCookies(CDN_ORIGIN, 'cdn');
  await sitePage.evaluate((url: string) => fetch(url).then((r) => r.text()), `${OTHER_SITE_ORIGIN}/api/echo?leg=other`);

  expect(apiFirst.host).toBe(`api.${SITE}`);
  for (const sent of [apiFirst.cookie, apiSecond.cookie, cdnSecond.cookie]) {
    expect(sent).toContain('oh_site=shared');
    expect(sent).toContain('oh_site_http=jar-only');
    expect(sent).not.toContain('oh_host_app=');
  }
  expect(apiFirst.cookie).not.toContain('oh_host_api=');
  expect(apiSecond.cookie).toContain(`oh_host_api=api.${SITE}`);
  expect(apiSecond.cookie).toContain('oh_host_http_api=jar-only');
  expect(apiSecond.cookie).not.toContain('oh_host_cdn=');
  expect(cdnSecond.cookie).toContain(`oh_host_cdn=cdn.${SITE}`);

  await expect(rows('api')).toHaveCount(2);
  await expect(rows('cdn')).toHaveCount(2);
  await expect(rows('other')).toHaveCount(1);
});

test('More filters → Subdomain requests leaves the sibling rows alone', async () => {
  await setSubdomainFilter(true);
  await expect(rows('api')).toHaveCount(2);
  await expect(rows('cdn')).toHaveCount(2);
  await expect(rows('app')).toHaveCount(0);
  await expect(rows('other')).toHaveCount(0);

  await setSubdomainFilter(false);
  await expect(rows('app')).toHaveCount(1);
  await expect(rows('other')).toHaveCount(1);
});

test('Storage → Cookies lists every host the page reached, not the page’s alone', async () => {
  const storageTab = panelPage.locator('[data-tool-window="storage"]').first();
  if ((await storageTab.getAttribute('aria-selected')) !== 'true') {
    await storageTab.click();
  }
  await panelPage.getByRole('navigation', { name: 'Storage type' }).getByText('Cookies').click();

  await expect(hostsTrigger()).toContainText('All hosts');
  for (const name of [
    'oh_host_app',
    'oh_host_http_app',
    'oh_site',
    'oh_site_http',
    'oh_host_api',
    'oh_host_http_api',
    'oh_host_cdn',
    'oh_host_http_cdn',
  ]) {
    await expect(jarRow(name)).toHaveCount(1);
  }
  await expect(panelPage.locator('.dt-storage-row')).toHaveCount(8);

  // The menu offers the hosts that hold cookies, by their relation to
  // the page; the other site sent none and is not a row to read past.
  await hostsTrigger().click();
  const menu = panelPage.locator('.dt-scope-menu');
  await expect(menu.locator('.dt-scope-menu-group')).toHaveText(['This page', 'Same site']);
  await expect(menu.locator('.dt-scope-menu-name')).toHaveText([`app.${SITE}`, `api.${SITE}`, `cdn.${SITE}`]);
  await expect(menu.locator('.dt-scope-menu-count')).toHaveText(['4', '4', '4']);
  await hostsTrigger().click();
});

test('the hosts menu narrows the list to the page, then to the hosts ticked by name', async () => {
  await hostsTrigger().click();
  await panelPage.locator('.dt-scope-menu').getByLabel('All hosts').setChecked(false);
  await expect(hostsTrigger()).toContainText(`app.${SITE}`);
  await expect(panelPage.locator('.dt-storage-row')).toHaveCount(4);
  await expect(jarRow('oh_host_api')).toHaveCount(0);

  await hostCheckbox(`api.${SITE}`).setChecked(true);
  await expect(hostsTrigger()).toContainText('Hosts');
  await expect(hostsTrigger().locator('.dt-toolbar-dropdown-count')).toHaveText('2');
  await expect(panelPage.locator('.dt-storage-row')).toHaveCount(6);
  await expect(jarRow('oh_host_api')).toHaveCount(1);
  await expect(jarRow('oh_host_cdn')).toHaveCount(0);

  await hostCheckbox(`api.${SITE}`).setChecked(false);
  await expect(panelPage.locator('.dt-storage-row')).toHaveCount(4);
  await hostsTrigger().click();
});

test('Show in Storage from a sibling’s request lists that host and marks every cookie it sent', async () => {
  await rows('cdn').last().click();
  await panelPage.getByRole('tab', { name: 'Headers', exact: true }).click();
  const cookieHeader = panelPage.locator('.dt-kv-row').filter({ hasText: 'oh_site=shared' }).first();
  await cookieHeader.hover();
  await cookieHeader.getByRole('button', { name: 'Show in Storage' }).click();

  // The page stays listed; the request's host joins it.
  await expect(hostsTrigger()).toContainText('Hosts');
  await expect(hostsTrigger().locator('.dt-toolbar-dropdown-count')).toHaveText('2');
  await expect(panelPage.getByRole('button', { name: /Highlighted: 4/ })).toBeVisible();
  for (const name of ['oh_site', 'oh_site_http', 'oh_host_cdn', 'oh_host_http_cdn']) {
    await expect(jarRow(name)).toHaveClass(/dt-storage-row--highlighted/);
  }
  await expect(jarRow('oh_host_app')).not.toHaveClass(/dt-storage-row--highlighted/);
});

test('a redirect hop’s host is one of the page’s hosts, though the request ended elsewhere', async () => {
  const landing = `${CDN_ORIGIN}${SITE_COOKIES_PATH}?leg=landed`;
  await sitePage.evaluate(
    (url: string) => fetch(url, { mode: 'no-cors', credentials: 'include' }).then(() => undefined),
    `${SSO_ORIGIN}${SITE_COOKIES_PATH}?leg=hop&next=${encodeURIComponent(landing)}`,
  );
  await expect(rows('landed')).toHaveCount(1);

  await hostsTrigger().click();
  await expect(panelPage.locator('.dt-scope-menu-name').filter({ hasText: `sso.${SITE}` })).toBeVisible();
  await panelPage.locator('.dt-scope-menu').getByLabel('All hosts').setChecked(true);
  await hostsTrigger().click();

  await expect(hostsTrigger()).toContainText('All hosts');
  await expect(jarRow('oh_host_sso')).toHaveCount(1);
  await expect(jarRow('oh_host_http_sso')).toHaveCount(1);
});

test('a sibling’s cookies are the site’s own in a request’s Cookies tab; another site’s say "3rd-party"', async () => {
  // A cookie the other site holds, sent to it across sites.
  await workbench.rpc('setCookieForUrl', {
    cookie: {
      name: 'oh_third',
      value: 'other-site',
      domain: '127.0.0.1',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
      sameSite: 'no_restriction',
    },
  });
  expect((await siteCookies(OTHER_SITE_ORIGIN, 'third')).cookie).toContain('oh_third=other-site');
  await expect(rows('third')).toHaveCount(1);

  // The shown request's own rows: an opened request's tab stays mounted, hidden.
  const sentCookie = (name: string): Locator =>
    panelPage
      .locator('.dt-cookie-section[data-direction="request"]:visible tr.dt-cookie-row')
      .filter({ has: panelPage.locator('.dt-cookie-name-text', { hasText: new RegExp(`^${name}$`) }) });
  const thirdPartyChip = (name: string): Locator =>
    sentCookie(name).locator('.dt-cookie-chip', { hasText: '3rd-party' });

  await rows('third').last().click();
  await panelPage.getByRole('tab', { name: 'Cookies', exact: true }).click();
  await expect(sentCookie('oh_third')).toHaveCount(1);
  await expect(thirdPartyChip('oh_third')).toHaveCount(1);

  await rows('api').last().click();
  await panelPage.getByRole('tab', { name: 'Cookies', exact: true }).click();
  for (const name of ['oh_host_api', 'oh_host_http_api', 'oh_site', 'oh_site_http']) {
    await expect(sentCookie(name)).toHaveCount(1);
    await expect(thirdPartyChip(name)).toHaveCount(0);
  }
});

test('hold the panel open for a look', async () => {
  test.skip(process.env.OH_E2E_HOLD !== '1', 'set OH_E2E_HOLD=1 to keep the window open after the run');
  test.setTimeout(0);
  await rows('api').last().click();
  await panelPage.getByRole('tab', { name: 'Cookies', exact: true }).click();
  console.log('[subdomain-cookies] holding the panel open — stop the runner to tear down');
  await new Promise(() => {});
});
