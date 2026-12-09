/**
 * E2E Tests for OpenHeaders Browser Extension (standalone — no desktop app required)
 *
 * Tests popup UI structure, disconnected state, theme, and static pages.
 * For connected-state tests (rules sync, sources), see extension-connected.spec.ts.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

let context: BrowserContext;
let extensionId: string;
let page: Page;

test.beforeAll(async () => {
  context = await launchExtensionContext('', extensionPath);

  const serviceWorker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  extensionId = serviceWorker.url().split('/')[2];

  // Mark the onboarding tour as completed BEFORE opening the popup.
  // On a fresh profile, `OnboardingTour` auto-shows a modal `Tour`
  // whose transparent mask blocks clicks to the rest of the popup
  // (see `OnboardingTour.tsx` — reads `UI.onboardingCompleted` from
  // `chrome.storage.local`). Seeding the flag in the SW context keeps
  // the popup's real UI interactive from first paint.
  await serviceWorker.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        chrome.storage.local.set({ onboardingCompleted: true }, () => resolve());
      }),
  );

  page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);

  await page.waitForFunction(
    () => {
      const root = document.getElementById('root');
      return root && root.children.length > 0;
    },
    { timeout: 5_000 },
  );
});

test.afterAll(async () => {
  await context.close();
});

// ---------------------------------------------------------------------------
// Extension Load & Service Worker
// ---------------------------------------------------------------------------
test.describe('Extension Load', () => {
  test('service worker is registered with valid extension ID', () => {
    expect(extensionId).toBeTruthy();
    expect(extensionId.length).toBeGreaterThan(10);
  });

  test('popup page has correct title', async () => {
    const title = await page.title();
    expect(title).toContain('Open Headers');
  });

  test('React app renders with children in #root', async () => {
    const root = page.locator('#root');
    await expect(root).toBeVisible();
    const children = await root.locator('> *').count();
    expect(children).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Popup Layout Structure
// ---------------------------------------------------------------------------
test.describe('Popup Layout', () => {
  test('app container with data-theme is present', async () => {
    const appContainer = page.locator('.app-container');
    await expect(appContainer).toBeVisible({ timeout: 5000 });
    const theme = await appContainer.getAttribute('data-theme');
    expect(['light', 'dark']).toContain(theme);
  });

  test('has header, content, and footer sections', async () => {
    await expect(page.locator('.header')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.content')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.footer')).toBeVisible({ timeout: 5000 });
  });

  test('popup body is 800 wide and as tall as the home: 12 under the cards, then the footer', async () => {
    await expect(page.locator('.oh-home-switch button')).toBeVisible();
    const size = await page.evaluate(() => {
      const style = window.getComputedStyle(document.body);
      const box = (selector: string): DOMRect => {
        const found = document.querySelector(selector);
        if (!found) throw new Error(`${selector} is not drawn`);
        return found.getBoundingClientRect();
      };
      return {
        width: parseInt(style.width, 10),
        height: parseInt(style.height, 10),
        homeBottom: box('.oh-home').bottom,
        footer: box('.footer').height,
      };
    });
    expect(size.width).toBe(800);
    expect(size.height).toBe(378);
    expect(size.footer).toBe(48);
    expect(Math.round(size.height - size.footer - size.homeBottom)).toBe(12);
  });
});

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------
test.describe('Header', () => {
  test('displays "Open Headers" title', async () => {
    const header = page.locator('.header');
    const text = await header.textContent();
    expect(text).toContain('Open Headers');
  });

  test('has interactive controls (buttons or switches)', async () => {
    const header = page.locator('.header');
    const controls = await header.locator('button, .ant-switch, .ant-dropdown-trigger').count();
    expect(controls).toBeGreaterThanOrEqual(1);
  });
});

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------
test.describe('Footer', () => {
  test('holds no Network Debug button: the way to the panel is on the home', async () => {
    await expect(page.locator('.footer .footer-system-status')).toBeVisible();
    await expect(page.locator('.footer button').filter({ hasText: 'Network Debug' })).toHaveCount(0);
  });

  test('has the system-status pill', async () => {
    const statusPill = page.locator('.footer .footer-system-status');
    await expect(statusPill).toBeVisible();
  });

  test('has the keyboard-shortcuts help key', async () => {
    const helpKey = page.locator('.footer .oh-help-shortcut');
    await expect(helpKey).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Disconnected State (no desktop app)
// ---------------------------------------------------------------------------
test.describe('Disconnected State', () => {
  test('popup renders content despite no app connection', async () => {
    const content = page.locator('.content');
    await expect(content).toBeVisible();
    const text = await content.textContent();
    expect(text).toBeTruthy();
  });

  test('the home is present: its main actions first, then the two pillars as cards', async () => {
    const home = page.locator('.content .oh-home');
    await expect(home).toBeVisible();
    await expect(home).toHaveAttribute('data-layout', 'card');
    await expect(home.locator('> *').first()).toHaveClass('oh-home-actions');
    await expect(home.locator('.oh-home-actions > *').first()).toHaveClass(/oh-home-open-workspace/);
    await expect(home.locator('.oh-home-open-workspace')).toContainText('Open workspace');
    await expect(home.locator('.oh-home-actions .oh-home-inspect')).toContainText('Inspect this tab');
    await expect(home.locator('.oh-home-card')).toHaveCount(2);
    await expect(home.locator('[data-pillar="interceptor"] .oh-home-card-name')).toHaveText('Browser Interceptor');
    await expect(home.locator('[data-pillar="api-requests"] .oh-home-card-name')).toHaveText('API Requests');
  });

  test('the home holds no tab, no table and no search box', async () => {
    await expect(page.locator('.oh-home')).toBeVisible();
    await expect(page.locator('.content [role="tab"]')).toHaveCount(0);
    await expect(page.locator('.content table')).toHaveCount(0);
    await expect(page.locator('.content input')).toHaveCount(0);
  });

  test('the two cards stand side by side, under Open workspace, inside the popup', async () => {
    const box = async (selector: string): Promise<{ x: number; y: number; width: number; height: number }> => {
      const found = await page.locator(selector).boundingBox();
      if (!found) throw new Error(`${selector} is not drawn`);
      return found;
    };
    const open = await box('.oh-home-open-workspace');
    const interceptor = await box('[data-pillar="interceptor"]');
    const requests = await box('[data-pillar="api-requests"]');

    expect(interceptor.y).toBeGreaterThanOrEqual(open.y + open.height);
    expect(Math.abs(interceptor.y - requests.y)).toBeLessThan(1);
    expect(requests.x).toBeGreaterThanOrEqual(interceptor.x + interceptor.width);
    expect(Math.abs(interceptor.width - requests.width)).toBeLessThan(1);
    expect(requests.x + requests.width).toBeLessThanOrEqual(800);
  });

  test('Open workspace and Inspect this tab stand side by side, each as wide as the card under it', async () => {
    const box = async (selector: string): Promise<{ x: number; y: number; width: number; height: number }> => {
      const found = await page.locator(selector).boundingBox();
      if (!found) throw new Error(`${selector} is not drawn`);
      return found;
    };
    const open = await box('.oh-home-open-workspace');
    const inspect = await box('.oh-home-inspect');
    const interceptor = await box('[data-pillar="interceptor"]');
    const requests = await box('[data-pillar="api-requests"]');

    expect(Math.abs(open.y - inspect.y)).toBeLessThan(1);
    expect(Math.abs(open.height - inspect.height)).toBeLessThan(1);
    expect(Math.abs(open.x - interceptor.x)).toBeLessThan(1);
    expect(Math.abs(open.width - interceptor.width)).toBeLessThan(1);
    expect(Math.abs(inspect.x - requests.x)).toBeLessThan(1);
    expect(Math.abs(inspect.width - requests.width)).toBeLessThan(1);
    await expect(page.locator('[data-companion="devtools"] .ant-btn')).toHaveCount(0);
  });

  test('the DevTools panel row opens the card that says how to reach the panel', async () => {
    await page.locator('[data-companion="devtools"] > .oh-home-press').click();
    const card = page.locator('.ant-modal').filter({ visible: true });
    await expect(card).toContainText('Debug Network');
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// The popup's window: the home's height, and a dialog's while one is open
// ---------------------------------------------------------------------------
test.describe("The popup's window", () => {
  const bodyHeight = (): Promise<number> =>
    page.evaluate(() => parseInt(window.getComputedStyle(document.body).height, 10));

  test('is 600 tall while the Debug Network card is open, and 378 again when it has left', async () => {
    await page.locator('[data-companion="devtools"] > .oh-home-press').click();
    await expect(page.locator('.ant-modal').filter({ visible: true })).toContainText('Debug Network');
    expect(await bodyHeight()).toBe(600);
    await page.keyboard.press('Escape');
    await expect.poll(bodyHeight).toBe(378);
  });

  test('is 600 tall while the New rule palette is open, and 378 again when it has left', async () => {
    await page.locator('[data-pillar="interceptor"] .oh-home-create').click();
    await expect(page.locator('.oh-add-rule-palette').filter({ visible: true })).toHaveCount(1);
    expect(await bodyHeight()).toBe(600);
    await page.keyboard.press('Escape');
    await expect.poll(bodyHeight).toBe(378);
  });

  test('is 600 tall while the shortcut list is shown, and 378 again after', async () => {
    await page.locator('.footer .oh-help-shortcut').click();
    await expect(page.locator('.keyboard-shortcuts-overlay')).toBeVisible();
    expect(await bodyHeight()).toBe(600);
    await page.keyboard.press('Escape');
    await expect(page.locator('.keyboard-shortcuts-overlay')).toHaveCount(0);
    expect(await bodyHeight()).toBe(378);
  });

  test('is 600 tall while the tour is shown, and 378 again after', async () => {
    await page.keyboard.press('Shift+T');
    const tour = page.locator('.ant-tour').filter({ visible: true });
    await expect(tour).toHaveCount(1);
    expect(await bodyHeight()).toBe(600);
    await tour.locator('.ant-tour-close').click();
    await expect(tour).toHaveCount(0);
    expect(await bodyHeight()).toBe(378);
  });

  test('the System popover stays inside the window: its body scrolls under its title', async () => {
    await page.locator('.footer .footer-system-status').hover();
    const popover = page.locator('.ant-popover').filter({ visible: true });
    await expect(popover).toHaveCount(1);
    await expect(popover.locator('.ant-popover-title')).toBeVisible();
    const read = await popover.evaluate((el) => {
      const content = el.querySelector('.ant-popover-content');
      const container = el.querySelector('.ant-popover-container');
      if (!content || !container) throw new Error('the popover has no body');
      return {
        height: container.getBoundingClientRect().height,
        shown: content.clientHeight,
        whole: content.scrollHeight,
      };
    });
    expect(read.height).toBeLessThanOrEqual(378 - 48);
    expect(read.whole).toBeGreaterThan(read.shown);
    expect(await bodyHeight()).toBe(378);
    await page.mouse.move(5, 5);
    await expect(popover).toHaveCount(0);
  });

  test("the workspace list's rows give way to the window", async () => {
    await page.locator('.oh-workspace-pill').click();
    const rows = page.getByTestId('workspace-dropdown-rows');
    await expect(rows).toBeVisible();
    expect(await rows.evaluate((el) => window.getComputedStyle(el).maxHeight)).toBe('166px');
    expect(await bodyHeight()).toBe(378);
    await page.locator('.oh-workspace-pill').click();
    await expect(rows).toBeHidden();
  });
});

// ---------------------------------------------------------------------------
// The tour: four steps over the home, and a first open
// ---------------------------------------------------------------------------
test.describe('The tour', () => {
  type Box = { x: number; y: number; width: number; height: number };
  const tour = () => page.locator('.ant-tour').filter({ visible: true });
  const bodyHeight = (): Promise<number> =>
    page.evaluate(() => parseInt(window.getComputedStyle(document.body).height, 10));
  const marked = (): Promise<boolean> =>
    page.evaluate(() => document.documentElement.hasAttribute('data-oh-first-open'));
  const tourSeen = (): Promise<boolean> =>
    page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          chrome.storage.local.get('onboardingCompleted', (stored) => resolve(stored.onboardingCompleted === true));
        }),
    );
  const boxOf = async (selector: string): Promise<Box> => {
    const found = await page.locator(selector).filter({ visible: true }).first().boundingBox();
    if (!found) throw new Error(`${selector} is not drawn`);
    return found;
  };
  const apart = (a: Box, b: Box): boolean =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  /** The step's card is whole inside the popup's window, and leaves what it points at uncovered. */
  const expectCardBeside = async (pointedAt: string): Promise<void> => {
    await expect
      .poll(async () => {
        const card = await boxOf('.ant-tour .ant-tour-section');
        const target = await boxOf(pointedAt);
        return (
          card.x >= 0 && card.y >= 0 && card.x + card.width <= 800 && card.y + card.height <= 600 && apart(card, target)
        );
      })
      .toBe(true);
  };

  // The welcome is centred in the window and a card is as wide as the window lets it be: the legs are driven
  // in a window of the popup's own size, where a tab's would be wider.
  test.beforeAll(async () => {
    await page.setViewportSize({ width: 800, height: 600 });
  });

  test('is four steps: the welcome with both pillars side by side, each pillar lit beside its step, then the workspace', async () => {
    await page.keyboard.press('Shift+T');
    const title = tour().locator('.ant-tour-title');
    await expect(title).toHaveText('Welcome to Open Headers');
    await expect(tour()).toContainText('Step 1 of 4');
    await expect(tour().locator('[data-example="rule"]')).toBeVisible();
    await expect(tour().locator('[data-example="request"]')).toBeVisible();
    const [left, right] = [await boxOf('.oh-tour-tile >> nth=0'), await boxOf('.oh-tour-tile >> nth=1')];
    expect(Math.abs(left.y - right.y)).toBeLessThan(1);
    expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
    expect(right.x + right.width).toBeLessThanOrEqual(800);

    await tour().locator('.ant-tour-next-btn').click();
    await expect(title).toHaveText('Browser Interceptor');
    await expect(tour().locator('[data-example="rule"]')).toBeVisible();
    await expect(tour().locator('[data-example="panel"]')).toBeVisible();
    await expectCardBeside('.oh-home-card[data-pillar="interceptor"]');

    await tour().locator('.ant-tour-next-btn').click();
    await expect(title).toHaveText('API Requests');
    await expect(tour().locator('[data-example="request"]')).toBeVisible();
    await expect(tour().locator('[data-example="workflow"]')).toBeVisible();
    await expectCardBeside('.oh-home-card[data-pillar="api-requests"]');

    await tour().locator('.ant-tour-next-btn').click();
    await expect(title).toHaveText('It all lives in the workspace');
    await expect(tour()).toContainText('Step 4 of 4');
    await expect(tour().locator('.oh-tour-workspace .oh-tour-also-area')).toHaveText([
      'Variables',
      'Git · Version Control',
      'Traffic',
    ]);
    await expectCardBeside('.oh-home-open-workspace');

    await tour()
      .getByRole('button', { name: /^Finish/ })
      .click();
    await expect(tour()).toHaveCount(0);
  });

  test("a first open is drawn with the tour and at a dialog's height, and is the home's once the tour is closed", async () => {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          chrome.storage.local.remove('onboardingCompleted', () => resolve());
        }),
    );
    try {
      await page.reload();
      await expect(tour().locator('.ant-tour-title')).toHaveText('Welcome to Open Headers');
      expect(await marked()).toBe(true);
      expect(await bodyHeight()).toBe(600);

      await tour().locator('.ant-tour-close').click();
      await expect(tour()).toHaveCount(0);
      expect(await marked()).toBe(false);
      expect(await bodyHeight()).toBe(378);
      await expect.poll(tourSeen).toBe(true);

      await page.reload();
      await expect(page.locator('.oh-home')).toBeVisible();
      expect(await marked()).toBe(false);
      await expect(tour()).toHaveCount(0);
      expect(await bodyHeight()).toBe(378);

      // The mark alone is the height: it is on the document before the tour is drawn.
      await page.evaluate(() => document.documentElement.setAttribute('data-oh-first-open', ''));
      expect(await bodyHeight()).toBe(600);
      await page.evaluate(() => document.documentElement.removeAttribute('data-oh-first-open'));
      expect(await bodyHeight()).toBe(378);
    } finally {
      // The legs after this one drive the home: the tour is never left up.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            chrome.storage.local.set({ onboardingCompleted: true }, () => resolve());
          }),
      );
      await page.reload();
      await expect(page.locator('.oh-home')).toBeVisible();
    }
  });
});

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------
test.describe('Theme', () => {
  test('app container has styled background', async () => {
    const bgColor = await page.locator('.app-container').evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(bgColor).toBeTruthy();
    expect(bgColor).not.toBe('');
  });

  test('footer has a border-top style', async () => {
    const borderTop = await page.locator('.footer').evaluate((el) => window.getComputedStyle(el).borderTop);
    expect(borderTop).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Manifest & Extension Assets
// ---------------------------------------------------------------------------
test.describe('Extension Assets', () => {
  test('manifest.json is accessible and valid', async () => {
    const manifestPage = await context.newPage();
    await manifestPage.goto(`chrome-extension://${extensionId}/manifest.json`);

    const text = await manifestPage.textContent('body');
    expect(text).toBeTruthy();

    const manifest = JSON.parse(text!);
    expect(manifest.name).toBe('__MSG_extName__');
    expect(manifest.default_locale).toBe('en');
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);

    await manifestPage.close();
  });

  test('default-locale messages resolve the manifest placeholders', async () => {
    const messagesPage = await context.newPage();
    await messagesPage.goto(`chrome-extension://${extensionId}/_locales/en/messages.json`);

    const text = await messagesPage.textContent('body');
    expect(text).toBeTruthy();

    const messages = JSON.parse(text!);
    expect(messages.extName.message).toBe('Open Headers');
    expect(messages.extDesc.message.length).toBeLessThanOrEqual(132);

    await messagesPage.close();
  });
});
