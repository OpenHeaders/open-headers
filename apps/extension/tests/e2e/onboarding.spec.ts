/**
 * The onboarding page of the built extension: its six cards, a way out
 * into the workspace, and the two ways that open it again — the popup's
 * key and the gear of the DevTools panel. Asked for while a tab already
 * shows it, that tab comes to the front and no second one opens.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

const TITLES = [
  'Keep Open Headers one click away',
  'Rules change what a page sends and gets back',
  'See every request of the tab, live',
  'Build and send requests of your own',
  'Chain requests into a workflow',
  'It all lives in the workspace',
];

/** How long a would-be onboarding tab is given to land after the build is loaded. */
const INSTALL_SETTLE_MS = 2_000;

let context: BrowserContext;
let extensionId: string;
let errors: string[];
let loadedAt: number;

const onboardingUrl = (): string => `chrome-extension://${extensionId}/onboarding.html`;

async function openOnboarding(): Promise<Page> {
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(onboardingUrl());
  await expect(page.locator('.onb-card')).toBeVisible({ timeout: 5_000 });
  return page;
}

/** Every tab that shows the page, as the browser lists them: whether each is in front of its window. */
async function onboardingTabsInFront(): Promise<boolean[]> {
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  return worker.evaluate(async (url) => (await chrome.tabs.query({ url })).map((tab) => tab.active), onboardingUrl());
}

test.beforeAll(async () => {
  context = await launchExtensionContext('', extensionPath);
  loadedAt = Date.now();
  const serviceWorker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  extensionId = serviceWorker.url().split('/')[2];
});

test.beforeEach(() => {
  errors = [];
});

test.afterAll(async () => {
  await context.close();
});

test('the six cards are walked by Next, each with its own title', async () => {
  const page = await openOnboarding();
  const card = page.locator('.onb-card');
  const seen: string[] = [];
  for (let at = 0; at < TITLES.length; at++) {
    await expect(card.locator('h2')).toHaveText(TITLES[at]);
    seen.push(await card.locator('h2').innerText());
    if (at < TITLES.length - 1) await page.getByRole('button', { name: 'Next' }).click();
  }
  expect(seen).toEqual(TITLES);
  await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open workspace' })).toBeVisible();
  expect(errors).toEqual([]);
  await page.close();
});

test('"Create my first rule" opens the workspace on a new header rule', async () => {
  const page = await openOnboarding();
  await page.getByRole('button', { name: 'Browser Interceptor' }).click();
  const arriving = context.waitForEvent('page', { timeout: 5_000 });
  await page.getByRole('button', { name: 'Create my first rule' }).click();
  const workspace = await arriving;
  await expect(workspace).toHaveURL(/\/workbench\.html#\/ws\/[^/]+\/create\/header/, { timeout: 5_000 });
  expect(errors).toEqual([]);
  await workspace.close();
  await page.close();
});

test("the popup's Shift+T opens the page in a tab of its own, and a second press brings that tab back", async () => {
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.locator('.oh-home')).toBeVisible({ timeout: 5_000 });
  const arriving = context.waitForEvent('page', { timeout: 5_000 });
  await popup.keyboard.press('Shift+T');
  const opened = await arriving;
  await expect(opened).toHaveURL(onboardingUrl(), { timeout: 5_000 });
  await expect(opened.locator('.onb-card h2')).toHaveText(TITLES[0], { timeout: 5_000 });
  // The popup drawn as a tab stays open: the person goes back to it and asks again.
  await popup.bringToFront();
  await expect.poll(onboardingTabsInFront, { timeout: 5_000 }).toEqual([false]);
  await popup.keyboard.press('Shift+T');
  await expect.poll(onboardingTabsInFront, { timeout: 5_000 }).toEqual([true]);
  await opened.close();
  await popup.close();
});

test('the gear\'s "Tour guide" in the DevTools panel opens the page in a tab of its own', async () => {
  // No driver reaches a real DevTools window: the panel is opened as a page, on a tab of its own to inspect.
  const inspected = await context.newPage();
  await inspected.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(inspected.locator('.oh-home')).toBeVisible({ timeout: 5_000 });
  const tabId = await inspected.evaluate(async () => (await chrome.tabs.getCurrent())?.id);
  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/panel.html?ohInspectTabId=${tabId}`);
  await panel.getByRole('button', { name: 'Settings menu', exact: true }).click();
  const arriving = context.waitForEvent('page', { timeout: 5_000 });
  // The gear's entries are buttons; the accessible name leads with the icon's own label.
  await panel.getByRole('button', { name: /Tour guide$/ }).click();
  const opened = await arriving;
  await expect(opened).toHaveURL(onboardingUrl(), { timeout: 5_000 });
  await expect(opened.locator('.onb-card h2')).toHaveText(TITLES[0], { timeout: 5_000 });
  await opened.close();
  await panel.close();
  await inspected.close();
});

// Asked last: every tab the legs above opened is closed. After a failed leg the build has only
// just been loaded again, so a would-be tab is given its beat to land before counting.
test('a build loaded from a folder opened no onboarding tab by itself', async () => {
  const stillLanding = loadedAt + INSTALL_SETTLE_MS - Date.now();
  if (stillLanding > 0) await new Promise((resolve) => setTimeout(resolve, stillLanding));
  expect(context.pages().filter((page) => page.url() === onboardingUrl())).toHaveLength(0);
});
