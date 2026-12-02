/**
 * A person's side of a served tab: a browser profile of their own on the
 * server's address, signed in at its gate with the Workbench mounted, and
 * the Workbench steps a workflow spec takes there.
 *
 * Each profile is a device of its own — its storage, its copy of the
 * workspace, its wire to the server — so two profiles are two people, or
 * one person on two devices.
 */

import { type Browser, expect, type Page } from '@playwright/test';

const EMAIL_INPUT = 'input[data-testid=login-gate-email], [data-testid=login-gate-email] input';
const PASSWORD_INPUT = 'input[data-testid=login-gate-password], [data-testid=login-gate-password] input';

/** What an administrator tells a person they admitted, verbatim. */
export interface InvitedPerson {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

/** Open a fresh profile on the server's address and sign `person` in at the gate; the tab, its Workbench mounted. */
export async function signInOnNewDevice(browser: Browser, origin: string, person: InvitedPerson): Promise<Page> {
  // The specs pin the Workbench's English sentences, whatever this machine speaks.
  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();
  await page.goto(origin);
  await page.waitForSelector(EMAIL_INPUT);
  await page.fill(PASSWORD_INPUT, person.password);
  await page.fill(EMAIL_INPUT, person.email);
  await page.press(EMAIL_INPUT, 'Enter');
  await expect(page.getByRole('button', { name: 'Settings menu' })).toBeVisible({ timeout: 10_000 });
  return page;
}

/** Open the Workflows tool window, state-driven: the strip's tab, then its section. */
export async function showWorkflowsView(page: Page): Promise<void> {
  const viewTab = page.locator('[data-tool-window="workflows"][role="tab"]').first();
  if ((await viewTab.getAttribute('aria-selected')) !== 'true') await viewTab.click();
  const sectionHeader = page
    .getByRole('button', { name: /WORKFLOWS/ })
    .filter({ visible: true })
    .first();
  await sectionHeader.waitFor({ state: 'visible', timeout: 10_000 });
  if ((await sectionHeader.getAttribute('aria-expanded')) !== 'true') await sectionHeader.click();
}

/** Collapse the right sidebar until it stays collapsed — its layout hydrates after first paint. */
export async function collapseRightSidebar(page: Page): Promise<void> {
  const region = page.locator('[data-region="right"]');
  const toggle = page.getByRole('button', { name: 'Right sidebar' });
  let settled = 0;
  for (let attempt = 0; attempt < 20; attempt++) {
    if (await region.isVisible().catch(() => false)) {
      settled = 0;
      await toggle.click();
    } else if (++settled >= 2) return;
    await page.waitForTimeout(500);
  }
}
