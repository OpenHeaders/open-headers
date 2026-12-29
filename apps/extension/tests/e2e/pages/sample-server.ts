/**
 * The sample collection pointed at a server of the suite's own — the
 * playground's notes sample — as a person points it at theirs: the
 * collection's tab, Variables, `baseUrl`, Save.
 *
 * The sample arrives dialling its mock, and nothing runs a mock for a
 * browser alone: a spec that reads answers points the sample here first.
 * The playground takes the key the sample's press adds to the vault.
 */

import { expect, type Page } from '@playwright/test';
import type { WorkbenchPage } from './workbench-page';

/** The playground, as `baseUrl` holds an address: a host and a port. */
const SAMPLE_SERVER = 'localhost:3000';

export async function pointSampleAtItsServer(page: Page, workbench: WorkbenchPage): Promise<void> {
  await workbench.showRequestsView();
  await page.locator('[data-item-id^="req-col-"]').first().click();
  await page
    .getByRole('tab', { name: /^Variables/ })
    .filter({ visible: true })
    .first()
    .click();
  const value = page.getByPlaceholder('Value').filter({ visible: true }).first();
  // The address the press wrote: the sample's mock, on this computer.
  await expect(value).toHaveValue(/^localhost:\d+$/);
  await value.fill(SAMPLE_SERVER);
  await page.getByRole('button', { name: /Save$/ }).filter({ visible: true }).first().click();
  await page
    .getByRole('button', { name: /Saved$/ })
    .filter({ visible: true })
    .first()
    .waitFor({ state: 'visible' });
}
