/**
 * A spec's editor on the desktop host — the built app on an empty
 * workspace, where the rules do not check a spec's text:
 *
 *   S1  the SPECS section with no spec holds the Rules file row alone; a
 *       spec from the section's menu opens its tab under its name, with
 *       the toolbar row, and its outline stands under its row — a row
 *       puts the caret on its part.
 *   S2  Lint opens by the keyboard and its panel holds focus; In this
 *       editor says the rules did not check the text here and names the
 *       command that does; Command prints the line for the spec's own
 *       file; CI prints a provider's file around that line, picked by
 *       the keyboard; the panel's press opens the rules file.
 *   S3  the Rules file row is the first of Specs; its tab starts a rules
 *       file and saves it, with no strip where no rules run; the row's
 *       menu is Delete alone, behind the sidebar's confirm, and the row
 *       stays. Preview in a spec's header brings the Spec Preview window
 *       forward.
 *
 * Deliberately NOT here (the extension's `graphql-workbench.spec.ts`
 * holds them where the rules run): a rule's finding in the list, a
 * refused rules file, the Spec Preview window's cards, Generate Collection.
 *
 * Nothing is seeded and nothing is sent. Requires
 * `pnpm turbo build --filter=@openheaders/desktop`.
 */

import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Page, test } from '@playwright/test';
import { WorkbenchPage } from '../../../extension/tests/e2e/pages/workbench-page';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
// Port etiquette: fresh port off every prior suite (ledger through 23337).
const DAEMON_PORT = 23437;

const SPEC_NAME = 'Notes OpenAPI';
const NOT_CHECKED_HERE = 'The OpenAPI rules did not check this text here; the command oh spec lint does.';
const NO_RULES_FILE = 'This workspace has no spec rules of its own.';
// A house rule a spec's info must keep.
const HOUSE_RULES_TEXT =
  '{"extends":["spectral:oas"],"rules":{"house-owner":{"given":"$.info","severity":"error","then":{"field":"x-owner","function":"truthy"}}}}';

let electronApp: ElectronApplication;
let page: Page;
let workbench: WorkbenchPage;

const focused = () => page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? null);
const copiedText = () => page.evaluate(() => (window as unknown as { __ohCopiedText?: string }).__ohCopiedText ?? '');

function specRow() {
  return page.locator('[data-item-id^="spec-"]').filter({ hasText: SPEC_NAME }).filter({ visible: true }).first();
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(90_000);
  const userData = await mkdtemp(path.join(tmpdir(), 'oh-specs-desktop-e2e-'));
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: { 'oh.settings.user': { 'backend.bindPort': DAEMON_PORT } },
      secrets: {},
    }),
  );

  electronApp = await launchDesktopApp(APP_ROOT, userData);
  page = await electronApp.firstWindow();
  await expect
    .poll(
      async () => {
        try {
          const res = await page.evaluate(async () => {
            const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
            return (await bridge.invoke({ type: 'getActiveWorkspaceId' })) as { activeWorkspaceId: string | null };
          });
          return typeof res.activeWorkspaceId === 'string';
        } catch {
          return false;
        }
      },
      { timeout: 60_000 },
    )
    .toBe(true);

  // Capture-the-write clipboard stub: the text the app hands the platform
  // API is recorded, and the machine's own clipboard stays as it was.
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text: string) => {
      (window as unknown as { __ohCopiedText?: string }).__ohCopiedText = text;
      return Promise.resolve();
    };
  });

  workbench = new WorkbenchPage(page);
  const notifications = page.locator('[role="tab"][data-tool-window="notifications"]').first();
  if ((await notifications.getAttribute('aria-selected')) === 'true') await notifications.click();
  await workbench.showRequestsSection();
});

test.afterAll(async () => {
  await electronApp?.close().catch(() => undefined);
});

// ── S1: the section, a spec's tab and its outline ───────────────────

test('S1 — Specs with no spec holds the Spec rules row alone; a spec from the menu opens its tab with the toolbar row and its outline under its row', async () => {
  // A fresh profile has Specs folded. Opened, it holds the one row and draws no empty block of its own.
  const emptyBlocks = page.locator('.rules-sidebar-empty-state').filter({ visible: true });
  const emptyBefore = await emptyBlocks.count();
  const specsHeader = page.getByRole('button', { name: /SPECS/ }).filter({ visible: true }).first();
  if ((await specsHeader.getAttribute('aria-expanded')) !== 'true') await specsHeader.click();
  await expect(page.locator('[data-item-id="rules-file"]').filter({ visible: true })).toHaveText('LINTSpec rules');
  await expect(page.locator('[data-item-id^="spec-"]')).toHaveCount(0);
  await expect(emptyBlocks).toHaveCount(emptyBefore);

  await page.getByTestId('sidebar-create-spec').filter({ visible: true }).first().click();
  await page
    .locator('.ant-dropdown')
    .filter({ visible: true })
    .getByRole('menuitem', { name: /OpenAPI 3\.1/ })
    .first()
    .click();
  // The create gesture's rename arrives focused with the default label selected.
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const el = document.activeElement;
          return el instanceof HTMLInputElement ? el.value : '';
        }),
      { timeout: 5_000 },
    )
    .toMatch(/^New Specification/);
  await page.keyboard.type(SPEC_NAME);
  await page.keyboard.press('Enter');

  // The header names the spec; Lint leads its buttons; the marks sit on the row under it.
  await expect(page.getByTestId('spec-header-name').filter({ visible: true }).first()).toHaveText(SPEC_NAME);
  await expect(page.getByTestId('spec-lint').filter({ visible: true })).toHaveText('Lint');
  const toolbar = page.getByTestId('spec-toolbar').filter({ visible: true }).first();
  await expect(toolbar.getByTestId('spec-format')).toHaveText('OpenAPI 3.1');
  await expect(toolbar.getByTestId('spec-syntax-label')).toHaveText('YAML');
  await expect(toolbar.getByTestId('spec-toolbar-buttons').getByRole('button')).toHaveText([
    'Go to symbol',
    'Find',
    'Replace',
    'Format',
    'Editor',
    'Copy',
  ]);

  // The starter text reads, and on this host the strip says so with no word of the rules.
  await expect(page.getByTestId('spec-problems-clean').filter({ visible: true })).toHaveText('No problems found');
  await expect(page.getByTestId('spec-rules-sentence').filter({ visible: true })).toHaveCount(0);

  // The outline stands under the spec's row, a row a group that ends with no count.
  const specRowId = await specRow().getAttribute('data-item-id');
  await expect(page.locator(`[data-item-id^="${specRowId}:"]`).filter({ visible: true })).toHaveText([
    /^Servers$/,
    /^Paths \/ Endpoints$/,
    /^Components$/,
    /^Tags$/,
    /^Security$/,
    /^Files$/,
  ]);
  // A group's row puts the caret of the spec's tab on its part — the section bar marks it.
  await expect(page.locator('.oh-spec-nav-section')).toHaveCount(0);
  await page.locator(`[data-item-id="${specRowId}:paths"]`).filter({ visible: true }).first().click();
  await expect(page.locator('.oh-spec-nav-section').filter({ visible: true }).first()).toBeVisible();
});

// ── S2: the Lint button ─────────────────────────────────────────────

test('S2 — Lint opens by the keyboard and holds focus; In this editor says the rules did not check the text here; Command and CI print the line for the spec’s own file; the panel’s press opens the rules file', async () => {
  const lint = page.getByTestId('spec-lint').filter({ visible: true });
  const panel = page.getByTestId('spec-lint-panel').filter({ visible: true });
  await expect(lint).toHaveAttribute('aria-expanded', 'false');

  // Enter on the button opens the panel, and the panel holds focus.
  await lint.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toHaveCount(1);
  await expect.poll(focused).toBe('spec-lint-panel');
  await expect(lint).toHaveAttribute('aria-expanded', 'true');

  // In this editor, the first of the switch's three views: the strip's count, and that the rules did not
  // check the text on this host with the command that does. The foot says the workspace has no rules file.
  await expect(panel.locator('[data-testid^="spec-lint-view-"]')).toHaveText(['In this editor', 'Command', 'CI']);
  await expect(panel.getByTestId('spec-lint-counts')).toHaveText('No problems found');
  await expect(panel.getByTestId('spec-lint-not-checked-here')).toHaveText(NOT_CHECKED_HERE);
  await expect(panel.getByTestId('spec-rules-sentence')).toHaveCount(0);
  await expect(panel.getByTestId('spec-lint-foot').getByTestId('spec-lint-no-rules-file')).toHaveText(NO_RULES_FILE);

  // Escape closes the panel and the button holds focus again.
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect.poll(focused).toBe('spec-lint');
  await expect(lint).toHaveAttribute('aria-expanded', 'false');

  // Command, by the press beside the sentence: the line for this spec's own saved file, whole in its block,
  // and a copy mark that hands it over.
  await lint.click();
  await panel.getByTestId('spec-lint-show-command').click();
  await expect(panel.getByTestId('spec-lint-command-how')).toHaveText(
    'Run from the workspace folder’s root to check the saved file.',
  );
  const line = panel.getByTestId('spec-lint-command-line');
  // The folder keeps the name the spec was made with.
  await expect(line).toHaveText(/^oh spec lint specs\/new-specification-[a-z0-9]{8}\/index\.yaml$/);
  expect(await line.evaluate((block) => block.scrollWidth <= block.clientWidth)).toBe(true);
  await expect(panel.getByTestId('spec-lint-command-held')).toHaveCount(0);
  const copy = panel.getByTestId('spec-lint-command-copy');
  await copy.click();
  await expect(copy.locator('.anticon-check')).toBeVisible();
  const lintLine = (await line.textContent()) ?? '';
  expect(await copiedText()).toBe(lintLine);

  // Run in Terminal: this host has a terminal, and this workspace no folder on disk for the line to be run
  // in, so the press is drawn greyed and says why at a hover.
  const run = panel.getByTestId('spec-lint-command-run');
  await expect(run).toHaveText('Run in Terminal');
  await expect(run).toBeDisabled();
  await run.hover({ force: true });
  await expect(page.getByText('This workspace has no folder on disk.')).toBeVisible();

  // CI: the first provider's file under its name, around the same line. The list by the keyboard: Enter opens
  // it, Tab steps into it, an arrow moves, Enter picks; the list then stays closed and the picker holds focus.
  // The list moves its focus a frame after the arrow, so the leg waits for the row it means before the Enter.
  await panel.getByTestId('spec-lint-view-ci').click();
  const provider = panel.getByTestId('spec-lint-ci-provider');
  const file = panel.getByTestId('spec-lint-ci-file');
  const fileName = panel.getByTestId('spec-lint-ci-file-name');
  await expect(provider).toHaveText('GitHub Actions');
  await expect(fileName).toHaveText('.github/workflows/spec-lint.yml');
  await expect(file).toContainText('- uses: OpenHeaders/setup-oh@v1');
  await expect(file).toContainText(`- run: ${lintLine}`);
  const listed = page.getByRole('menuitem').filter({ visible: true });
  await provider.focus();
  await page.keyboard.press('Enter');
  await expect(listed).toHaveCount(8);
  await page.keyboard.press('Tab');
  await expect(listed.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(listed.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(provider).toHaveText('Jenkins');
  await expect(fileName).toHaveText('Jenkinsfile');
  await expect(listed).toHaveCount(0);
  await expect(panel).toHaveCount(1);
  await expect.poll(focused).toBe('spec-lint-ci-provider');
  await expect(file).toContainText('curl -fsSL https://updates.openheaders.com/install.sh | sh');
  await expect(file).toContainText(lintLine);
  // A long file's lines wrap inside the block, and the block scrolls it: the panel does not grow with it.
  expect(await file.evaluate((block) => block.scrollWidth <= block.clientWidth)).toBe(true);
  expect(await file.evaluate((block) => block.scrollHeight > block.clientHeight)).toBe(true);
  const copyFile = panel.getByTestId('spec-lint-ci-copy');
  await copyFile.click();
  await expect(copyFile.locator('.anticon-check')).toBeVisible();
  expect(await copiedText()).toBe(await file.textContent());

  // The foot's press, under this view as under the others, closes the panel and opens the rules file's tab.
  await panel.getByTestId('spec-lint-open-rules-file').click();
  await expect(panel).toHaveCount(0);
  await expect(
    page.getByTestId('rules-file-tab').filter({ visible: true }).getByTestId('rules-file-empty'),
  ).toBeVisible();
});

// ── S3: the workspace's rules file ──────────────────────────────────

test('S3 — the Spec rules row is the first of Specs; its tab starts and saves a rules file with no strip where no rules run; Delete on the row takes the file and the row stays', async () => {
  const rulesRow = page.locator('[data-item-id="rules-file"]').filter({ visible: true });
  const rulesRowMenu = rulesRow.locator('.rules-sidebar-item-menu');
  const rulesTab = page.getByTestId('rules-file-tab').filter({ visible: true });
  const lint = page.getByTestId('spec-lint').filter({ visible: true });
  const panel = page.getByTestId('spec-lint-panel').filter({ visible: true });

  // Leg S2 ended on the rules file's tab: its row is the selected one, the first of Specs, and with no rules
  // file it has no menu.
  await expect(page.locator('[data-item-id="rules-file"], [data-item-id^="spec-"]').first()).toHaveAttribute(
    'data-item-id',
    'rules-file',
  );
  await expect(rulesRow).toHaveClass(/(^|\s)selected(\s|$)/);
  await rulesRow.hover();
  await expect(rulesRowMenu).toHaveCount(0);
  await expect(rulesTab.getByTestId('rules-file-header-name')).toHaveText('Spec rules');
  await expect(rulesTab.getByTestId('rules-file-empty-title')).toHaveText('No spec rules yet');

  // Start writes the starter into the editor; where no rules run the tab draws no strip under it.
  await rulesTab.getByTestId('rules-file-start-built-in').click();
  await expect.poll(() => workbench.monacoText(0), { timeout: 5_000 }).toContain('spectral:oas');
  await expect(rulesTab.locator('[data-testid^="spec-problems"]')).toHaveCount(0);

  // A house rule saved: the workspace has a rules file and the row its menu.
  await workbench.fillMonaco(0, HOUSE_RULES_TEXT);
  await page.getByRole('button', { name: /Save$/ }).filter({ visible: true }).first().click();
  await page
    .getByRole('button', { name: /Saved$/ })
    .filter({ visible: true })
    .first()
    .waitFor({ state: 'visible', timeout: 5_000 });
  await rulesRow.hover();
  await expect(rulesRowMenu).toHaveCount(1);

  // The spec's tab: the house rule is not asked here, and the Lint panel says so and no longer says the
  // workspace has no rules file.
  await specRow().click();
  await expect(page.getByTestId('spec-problems-clean').filter({ visible: true })).toHaveText('No problems found');
  await lint.click();
  await panel.getByTestId('spec-lint-view-here').click();
  await expect(panel.getByTestId('spec-lint-not-checked-here')).toHaveText(NOT_CHECKED_HERE);
  await expect(panel.getByTestId('spec-lint-no-rules-file')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  // Delete is the row's whole menu, behind the sidebar's confirm: the file goes, the row stays with no menu
  // and the tab is back at its start.
  await rulesRow.hover();
  await rulesRowMenu.click();
  const menuItems = page.locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item');
  await expect(menuItems).toHaveText(['Delete']);
  await menuItems.first().click();
  // A click while the confirm still moves in lands on the moving layer.
  await expect(page.locator('.ant-modal[class*="zoom-"]')).toHaveCount(0);
  await page.locator('.ant-modal-confirm .ant-btn-dangerous').click();
  await expect(rulesRow).toHaveCount(1);
  await rulesRow.hover();
  await expect(rulesRowMenu).toHaveCount(0);
  await rulesRow.click();
  await expect(rulesTab.getByTestId('rules-file-empty')).toBeVisible();

  // Preview in the spec's header brings the Spec Preview window forward, on the card of this spec's text.
  const preview = page.getByTestId('spec-preview').filter({ visible: true });
  await specRow().click();
  await expect(preview).toHaveCount(0);
  await page.getByTestId('spec-preview-open').filter({ visible: true }).click();
  await expect(preview).toHaveCount(1);
  await expect(preview.getByTestId('spec-preview-empty')).toHaveCount(0);
  await expect(preview.getByTestId('spec-preview-unread')).toHaveCount(0);
});
