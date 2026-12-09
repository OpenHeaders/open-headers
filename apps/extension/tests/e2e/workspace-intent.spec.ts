/**
 * Workspace Intent e2e — exercises the full Phase 9 pipeline:
 * `hashToIntent` / `parseIntent` → `useWorkspaceIntentRouter` →
 * existing openers (docs scroll, rule editor, etc.).
 *
 * Scenarios from the v5 foundation plan §Phase 9 verification:
 *   • Cold start — navigate to `workbench.html#/docs/system-status`
 *     → docs panel opens on that section (the panel is a paged
 *     reader: the requested section becomes the active page).
 *   • Warm start — with a workspace tab already open, dispatch
 *     `{ type: 'workspace-intent', intent }` from the SW via
 *     `chrome.tabs.sendMessage` (the exact path the navigator's warm
 *     path uses) → renderer's intent router routes it through the
 *     same opener → docs panel opens on the section.
 *
 * Requires `pnpm --filter @openheaders/extension build:chrome` before
 * running, same as the other e2e files.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test, type Worker } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

let context: BrowserContext;
let extensionId: string;
let serviceWorker: Worker;

test.beforeAll(async () => {
  context = await launchExtensionContext('', extensionPath);

  serviceWorker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  extensionId = serviceWorker.url().split('/')[2];
});

test.afterAll(async () => {
  await context.close();
});

// ── Helpers ─────────────────────────────────────────────────────────

async function openWorkspace(hash = ''): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/workbench.html${hash}`);
  await page.waitForFunction(
    () => {
      const root = document.getElementById('root');
      return root !== null && root.children.length > 0;
    },
    { timeout: 5_000 },
  );
  return page;
}

async function expectDocsPanelVisible(page: Page): Promise<void> {
  const docsPanel = page.locator('.rules-right-panel--docs');
  await expect(docsPanel).toBeVisible({ timeout: 5_000 });
}

/**
 * Wait for the docs panel to show the requested section. The panel is
 * a paged reader (one section at a time) and stamps the active section
 * id on its root as `data-active-section`.
 */
async function expectActiveSection(page: Page, sectionId: string): Promise<void> {
  const panel = page.locator(`.rules-right-panel--docs[data-active-section="${sectionId}"]`);
  await expect(panel).toBeVisible({ timeout: 5_000 });
}

// ── Cold-start ──────────────────────────────────────────────────────

test.describe('Workspace Intent — cold start', () => {
  test('hash #/docs/system-status opens the docs panel on the section', async () => {
    const page = await openWorkspace('#/docs/system-status');
    try {
      await expectDocsPanelVisible(page);
      await expectActiveSection(page, 'system-status');
    } finally {
      await page.close();
    }
  });

  test('hash #/docs/multi-tab opens the docs panel on the multi-tab section', async () => {
    const page = await openWorkspace('#/docs/multi-tab');
    try {
      await expectDocsPanelVisible(page);
      await expectActiveSection(page, 'multi-tab');
    } finally {
      await page.close();
    }
  });

  test('hash #/docs/url-regex opens Conditions at that part of the page', async () => {
    const page = await openWorkspace('#/docs/url-regex');
    try {
      await expectDocsPanelVisible(page);
      await expectActiveSection(page, 'conditions');
      await expect(page.locator('.rules-right-panel--docs #url-regex')).toBeInViewport();
    } finally {
      await page.close();
    }
  });
});

// ── The Docs window's home ──────────────────────────────────────────
//
// The workbench holds several areas, so its Docs window is home to a
// card an area. A page opened by a hash has its area's list above it
// and home above that: Back goes up, never to another page.

test.describe('Docs — home by area', () => {
  test('Back goes up from a page to its area’s list, then to a card an area; a card opens its own list, a card of one page the page', async () => {
    const page = await openWorkspace('#/docs/conditions');
    try {
      await expectActiveSection(page, 'conditions');
      const docs = page.locator('.rules-right-panel--docs');
      const back = docs.getByRole('button', { name: 'Back' });
      const cards = docs.locator('[data-docs-area]');
      const rows = docs.locator('[data-docs-row]');
      await expect(docs.locator('.oh-docs-kicker')).toHaveText('Browser Interceptor · Concepts');
      // The page draws its area's mark before its head.
      const pageMark = docs.locator('.oh-docs-page-head > .oh-docs-area-head-mark');
      await expect(pageMark).toBeVisible();
      await expect(docs.locator('.oh-docs-page-head')).toContainText('Conditions');

      // Back goes up: the page's area's own list, the page read marked.
      await back.click();
      await expect(docs.locator('.oh-docs-area-head-name')).toHaveText('Browser Interceptor');
      await expect(docs.locator('.oh-docs-row--read')).toHaveAttribute('data-docs-row', 'conditions');

      // Home: the areas by the app's own names, every card whole in
      // view, the area of the page read marked, and no page listed.
      await back.click();
      await expect(cards.locator('.oh-docs-area-name')).toHaveText([
        'Open Headers',
        'Browser Interceptor',
        'API Requests',
        'Workflows',
        'Variables',
        'The workbench',
      ]);
      for (const card of await cards.all()) await expect(card).toBeInViewport({ ratio: 1 });
      await expect(docs.locator('.oh-docs-area-new')).toHaveCount(0);
      // Open Headers' mark is the app's own logo, and its file is found.
      const logo = docs.locator('[data-docs-area="open-headers"] .oh-docs-area-mark > img.oh-docs-logo-mark');
      await expect(logo).toBeVisible();
      expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      await expect(docs.locator('.oh-docs-area--read .oh-docs-area-name')).toHaveText('Browser Interceptor');
      await expect(docs.locator('[data-docs-area="http-rules"] .oh-docs-area-count')).toHaveText('14 pages ›');
      await expect(rows).toHaveCount(0);
      await expect(back).toHaveCount(0);

      // A card opens its area's own list, the keys in the box; they
      // start from the page read last.
      await docs.locator('[data-docs-area="http-rules"]').click();
      await expect(docs.locator('.oh-docs-area-head-name')).toHaveText('Browser Interceptor');
      await expect(rows).toHaveCount(14);
      await expect(docs.locator('.oh-docs-row--read .oh-docs-row-title')).toHaveText('Conditions');
      await expect(docs.getByRole('textbox', { name: 'Search docs' })).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      await expect(docs.locator('.oh-docs-row--lit .oh-docs-row-title')).toHaveText('Actions');
      await page.keyboard.press('Enter');
      await expectActiveSection(page, 'actions');

      // → turns the page; Back goes up from the page shown to the list —
      // not to the page read before — then to the cards.
      await page.keyboard.press('ArrowRight');
      await expectActiveSection(page, 'request-tracking');
      await back.click();
      await expect(docs.locator('.oh-docs-area-head-name')).toHaveText('Browser Interceptor');
      await expect(docs.locator('.oh-docs-row--read')).toHaveAttribute('data-docs-row', 'request-tracking');
      await back.click();
      await expect(cards).toHaveCount(6);

      // An area of one page: its card opens the page itself.
      await expect(docs.locator('[data-docs-area="variables"] .oh-docs-area-count')).toHaveText('1 page ›');
      await docs.locator('[data-docs-area="variables"]').click();
      await expectActiveSection(page, 'variables');
      await expect(docs.locator('.oh-docs-kicker')).toHaveText('Variables');
      await back.click();
      await expect(cards).toHaveCount(6);

      // An area new to the window opens on its Overview: a card a part,
      // and its link to the other new area lands on that area's own.
      await expect(docs.locator('[data-docs-area="api-requests"] .oh-docs-area-count')).toHaveText('1 page ›');
      await docs.locator('[data-docs-area="api-requests"]').click();
      await expectActiveSection(page, 'api-requests-overview');
      await expect(docs.locator('.oh-docs-kicker')).toHaveText('API Requests');
      await expect(docs.locator('.oh-docs-title')).toHaveText('Overview');
      await expect(docs.locator('.oh-docs-card-title')).toHaveText([
        'Requests in the sidebar',
        'Request editor',
        'What a request can do',
      ]);
      await docs.locator('[data-doc-link="workflows-overview"]').click();
      await expectActiveSection(page, 'workflows-overview');
      await expect(docs.locator('.oh-docs-kicker')).toHaveText('Workflows');
      await expect(docs.locator('.oh-docs-card-title')).toHaveText(['Workflows in the sidebar', 'Steps', 'Runs']);
      // Back goes up from the page shown — alone in its area, so home —
      // and not to the page that linked to it.
      await back.click();
      await expect(cards).toHaveCount(6);
      await expect(docs.locator('.oh-docs-area--read .oh-docs-area-name')).toHaveText('Workflows');
      await expect(back).toHaveCount(0);
    } finally {
      await page.close();
    }
  });

  test('an area’s mark is the text’s own grey in the dark theme and the accent in the light one — before a page, over a list, on a card', async () => {
    const page = await openWorkspace('#/docs/conditions');
    try {
      await expectActiveSection(page, 'conditions');
      const docs = page.locator('.rules-right-panel--docs');
      const colour = (selector: string): Promise<string> =>
        docs
          .locator(selector)
          .first()
          .evaluate((el) => getComputedStyle(el).color);
      const theme = async (scheme: 'dark' | 'light'): Promise<void> => {
        await page.emulateMedia({ colorScheme: scheme });
        await expect(page.locator('[data-theme]').first()).toHaveAttribute('data-theme', scheme);
      };
      const drawnAsText = async (mark: string, text: string): Promise<void> => {
        await theme('dark');
        expect(await colour(mark)).toBe(await colour(text));
        await theme('light');
        expect(await colour(mark)).not.toBe(await colour(text));
      };
      await drawnAsText('.oh-docs-page-head > .oh-docs-area-head-mark', '.oh-docs-title');
      await docs.getByRole('button', { name: 'Back' }).click();
      await drawnAsText('.oh-docs-area-head > .oh-docs-area-head-mark', '.oh-docs-area-head-name');
      await docs.getByRole('button', { name: 'Back' }).click();
      await drawnAsText(
        '[data-docs-area="http-rules"] .oh-docs-area-mark',
        '[data-docs-area="http-rules"] .oh-docs-area-name',
      );
      // The logo keeps its colours in both themes.
      await theme('dark');
      const logo = docs.locator('[data-docs-area="open-headers"] img.oh-docs-logo-mark');
      expect(await logo.evaluate((img) => getComputedStyle(img).filter)).toBe('none');
    } finally {
      await page.close();
    }
  });

  test('Back from the last page of a long area shows that page’s row in view', async () => {
    const page = await openWorkspace('#/docs/limitations');
    try {
      await page.setViewportSize({ width: 1280, height: 640 });
      await expectActiveSection(page, 'limitations');
      const docs = page.locator('.rules-right-panel--docs');
      await docs.getByRole('button', { name: 'Back' }).click();
      const read = docs.locator('.oh-docs-row--read');
      await expect(read).toHaveAttribute('data-docs-row', 'limitations');
      // The list is longer than its window: the row is in view because
      // it was brought there. Its height is no whole number of pixels,
      // so the browser counts a fraction of one as out of view.
      const list = docs.locator('.oh-docs-scroll');
      expect(await list.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
      await expect(read).toBeInViewport({ ratio: 0.95 });
    } finally {
      await page.close();
    }
  });
});

// ── Warm-path via chrome.tabs.sendMessage ───────────────────────────
//
// Mirrors exactly what `workspace-navigator.ts` does on the warm path:
// `tabs.sendMessage(tabId, { type: 'workspace-intent', intent })`.
// We don't need the full navigator here — we're verifying the
// renderer's side of the wire. The navigator's cold/warm selection,
// retry, and URL fallback are exercised by the unit tests in
// `workspace-navigator.test.ts`.

test.describe('Workspace Intent — warm path', () => {
  test('workspace-intent message delivered to an open tab dispatches open-docs', async () => {
    // Step 1: open a plain workspace tab (no hash) and wait for the
    // intent router's subscription to mount.
    const page = await openWorkspace();
    try {
      // Give the renderer a frame to attach `chrome.runtime.onMessage`
      // via `bridge.subscribe('workspace-intent', ...)`.
      await page.waitForTimeout(200);

      // Step 2: ask the SW to fire `tabs.sendMessage` on this tab —
      // the exact wire the navigator's warm path uses. We don't
      // observe the sendMessage resolution here (Chrome reports
      // "message port closed" whenever a listener doesn't
      // synchronously respond — which is expected for the pub-sub
      // `bridge.subscribe` pattern the renderer uses). Instead we
      // assert the side effect — the docs panel opens + scrolls —
      // which is what production code paths actually depend on.
      await serviceWorker.evaluate(
        async ({ workspaceUrl }: { workspaceUrl: string }) => {
          const tabs: chrome.tabs.Tab[] = await new Promise((resolve) => {
            chrome.tabs.query({ url: `${workspaceUrl}*` }, (found) => resolve(found));
          });
          if (tabs.length === 0) return;
          const tabId = tabs[0].id;
          if (typeof tabId !== 'number') return;
          // Swallow the channel-closed rejection — see comment above.
          try {
            await new Promise<void>((resolve) => {
              chrome.tabs.sendMessage(
                tabId,
                { type: 'workspace-intent', intent: { kind: 'open-docs', section: 'system-status' } },
                () => {
                  // Read lastError to quiet Chrome's "Unchecked
                  // runtime.lastError" warning; we don't care about
                  // the response since the listener is pub-sub.
                  void chrome.runtime.lastError;
                  resolve();
                },
              );
            });
          } catch {
            // Ignore — the listener still received the message.
          }
        },
        { workspaceUrl: `chrome-extension://${extensionId}/workbench.html` },
      );

      // Step 3: the renderer's intent router received the message,
      // called `openDocs('system-status')`, and the docs panel opened
      // on that section.
      await expectDocsPanelVisible(page);
      await expectActiveSection(page, 'system-status');
    } finally {
      await page.close();
    }
  });
});

// ── Multi-window navigator — selectTargetTab in real Chromium ───────
//
// The navigator's Phase 9 §Edge-cases rule: prefer tabs in the
// CALLER's window; if the caller's window has NO workspace tab, fall
// through to the cold path rather than yanking focus across windows.
// These e2e cases exercise the full navigator + registry + renderer
// stack with two Chrome windows alive at once.

test.describe('Workspace Intent — multi-window navigator', () => {
  test('same-window preference: caller window tab gets the intent; other-window tab is untouched', async () => {
    // Window 1 — Playwright's default window.
    const page1 = await openWorkspace();

    // Window 2 — spawned via chrome.windows.create from the SW. The
    // workbench.html URL seeds the tab into the navigator's query.
    const { win2Id, win1Id } = await serviceWorker.evaluate(
      async ({ workspaceUrl }: { workspaceUrl: string }) => {
        const created = await chrome.windows.create({ url: workspaceUrl, focused: false });
        if (!created || typeof created.id !== 'number') throw new Error('chrome.windows.create returned no id');
        // Identify window 1 as "every window besides the newly-created one."
        const all = await chrome.windows.getAll({});
        const win2Id = created.id;
        const others = all.filter((w) => w.id !== win2Id).map((w) => w.id as number);
        return { win2Id, win1Id: others[0] };
      },
      { workspaceUrl: `chrome-extension://${extensionId}/workbench.html` },
    );

    // Wait for window 2's workspace renderer to mount too — both tabs
    // must have their intent listener attached before we dispatch,
    // otherwise the "untouched" assertion could succeed vacuously.
    const page2 = await context.waitForEvent('page');
    await page2
      .waitForFunction(
        () => {
          const root = document.getElementById('root');
          return root !== null && root.children.length > 0;
        },
        { timeout: 5_000 },
      )
      .catch(() => {
        // Some Playwright builds surface the new window as a page-in-
        // context without firing 'page' again. Fall back to scanning.
      });
    await page1.waitForTimeout(300);

    try {
      // Dispatch through the actual navigator RPC, with callerWindowId
      // = window 1. The navigator's same-window preference must send
      // the intent to page1's tab, NOT page2's.
      //
      // We invoke from a non-workspace page (a blank tab, i.e. "the
      // popup simulation") rather than from the SW: `chrome.runtime.
      // sendMessage` invoked from the SW does NOT fire the SW's own
      // onMessage listener (Chrome excludes the sender's frame), so
      // the navigator handler would never run. Popups and sidepanels
      // are the real callers in production, and they do trigger the
      // handler normally.
      const caller = await context.newPage();
      await caller.goto(`chrome-extension://${extensionId}/popup.html`);
      const result = await caller.evaluate(
        async ({ callerWindowId }: { callerWindowId: number }) =>
          new Promise<unknown>((resolve) => {
            chrome.runtime.sendMessage(
              {
                type: 'openWorkspaceIntent',
                intent: { kind: 'open-docs', section: 'multi-tab' },
                callerContext: { callerWindowId },
              },
              (response) => {
                void chrome.runtime.lastError;
                resolve(response);
              },
            );
          }),
        { callerWindowId: win1Id },
      );
      await caller.close();

      // Sanity: navigator acknowledged delivery (warm path).
      expect(result).toMatchObject({ ok: true, path: 'warm' });

      // page1 should have received the intent and opened its docs
      // panel on the multi-tab section.
      await expectDocsPanelVisible(page1);
      await expectActiveSection(page1, 'multi-tab');

      // page2 in the other window must be untouched. The default
      // layout opens the Docs dock on every fresh workbench, so
      // "untouched" means the panel was never navigated: it must NOT
      // be showing the dispatched section.
      const page2Navigated = await page2.locator('.rules-right-panel--docs[data-active-section="multi-tab"]').count();
      expect(page2Navigated).toBe(0);
    } finally {
      await page1.close();
      await page2.close();
      // Close window 2 explicitly in case context.close() leaves
      // orphan windows.
      await serviceWorker
        .evaluate(async (id: number) => {
          try {
            await chrome.windows.remove(id);
          } catch {
            /* already closed */
          }
        }, win2Id)
        .catch(() => {});
    }
  });

  test('cross-window cold fallback: caller window has no workspace tab → cold path (no focus steal)', async () => {
    // Only window 2 has a workspace tab. A popup in window 1 asking
    // for the workspace must open a fresh tab rather than activating
    // window 2's — same principle Chrome's own DevTools follows
    // (one panel per window).

    // Window 1 exists but has no workspace tab — use Playwright's
    // default page for something else. (We still need an open non-
    // workspace page so the window stays alive.)
    const noiseTab = await context.newPage();
    await noiseTab.goto('about:blank');

    // Open the only workspace tab in a fresh window (window 2).
    const { win2Id, win1Id, workspaceTabIdInWin2 } = await serviceWorker.evaluate(
      async ({ workspaceUrl }: { workspaceUrl: string }) => {
        const created = await chrome.windows.create({ url: workspaceUrl, focused: false });
        if (!created || typeof created.id !== 'number') throw new Error('chrome.windows.create returned no id');
        const all = await chrome.windows.getAll({});
        const win2Id = created.id;
        const others = all.filter((w) => w.id !== win2Id).map((w) => w.id as number);
        // The workspace tab is the only tab in win2.
        const wsTabs = await chrome.tabs.query({ windowId: win2Id, url: `${workspaceUrl}*` });
        return {
          win2Id,
          win1Id: others[0],
          workspaceTabIdInWin2: wsTabs[0]?.id as number | undefined,
        };
      },
      { workspaceUrl: `chrome-extension://${extensionId}/workbench.html` },
    );

    try {
      // Dispatch intent with callerWindowId = win1 (no workspace tab
      // there). Navigator should fall through to cold path and create
      // a new tab — the win2 tab must NOT be activated or mutated.
      //
      // See note in the previous test: invoking `chrome.runtime.
      // sendMessage` from the SW would skip the SW's own listener, so
      // we dispatch from a popup.html page in window 1.
      const caller = await context.newPage();
      await caller.goto(`chrome-extension://${extensionId}/popup.html`);
      const result = await caller.evaluate(
        async ({ callerWindowId }: { callerWindowId: number }) =>
          new Promise<unknown>((resolve) => {
            chrome.runtime.sendMessage(
              {
                type: 'openWorkspaceIntent',
                intent: { kind: 'open-docs', section: 'system-status' },
                callerContext: { callerWindowId },
              },
              (response) => {
                void chrome.runtime.lastError;
                resolve(response);
              },
            );
          }),
        { callerWindowId: win1Id },
      );
      await caller.close();

      expect(result).toMatchObject({ ok: true, path: 'cold' });

      // The newly-created cold-path tab must NOT be the existing win2
      // tab — that's the whole point of the same-window preference.
      if ((result as { tabId?: number }).tabId !== undefined) {
        expect((result as { tabId: number }).tabId).not.toBe(workspaceTabIdInWin2);
      }
    } finally {
      await noiseTab.close();
      // Tear down everything we created.
      await serviceWorker
        .evaluate(async (id: number) => {
          try {
            await chrome.windows.remove(id);
          } catch {
            /* already closed */
          }
        }, win2Id)
        .catch(() => {});
      // Close any workspace tabs that the cold path created.
      await serviceWorker
        .evaluate(
          async ({ workspaceUrl }: { workspaceUrl: string }) => {
            const tabs = await chrome.tabs.query({ url: `${workspaceUrl}*` });
            for (const t of tabs) {
              if (typeof t.id === 'number') {
                try {
                  await chrome.tabs.remove(t.id);
                } catch {
                  /* already closed */
                }
              }
            }
          },
          { workspaceUrl: `chrome-extension://${extensionId}/workbench.html` },
        )
        .catch(() => {});
    }
  });
});

// ── The jumps a launch surface makes ────────────────────────────────
//
// A surface outside the workbench opens one of its areas by the tool
// window's id, and asks for a new workflow. On a fresh profile the
// left pane's lower dock shows API Requests, with Workflows behind it.

function toolWindowTab(page: Page, id: 'api-requests' | 'workflows'): Locator {
  return page.locator(`[data-tool-window="${id}"][role="tab"]`).first();
}

test.describe('Workspace Intent — the launch jumps', () => {
  test('hash #/tool-window/workflows fronts Workflows; an ask for API Requests through the navigator fronts that one in the same tab', async () => {
    const page = await openWorkspace('#/tool-window/workflows');
    try {
      await expect(toolWindowTab(page, 'workflows')).toHaveAttribute('aria-selected', 'true');
      await expect(toolWindowTab(page, 'api-requests')).toHaveAttribute('aria-selected', 'false');

      const caller = await context.newPage();
      await caller.goto(`chrome-extension://${extensionId}/popup.html`);
      const result = await caller.evaluate(
        async () =>
          new Promise<unknown>((resolve) => {
            chrome.windows.getCurrent((current) => {
              chrome.runtime.sendMessage(
                {
                  type: 'openWorkspaceIntent',
                  intent: { kind: 'open-tool-window', window: 'api-requests' },
                  callerContext: { callerWindowId: current.id },
                },
                (response) => {
                  void chrome.runtime.lastError;
                  resolve(response);
                },
              );
            });
          }),
      );
      await caller.close();

      expect(result).toMatchObject({ ok: true, path: 'warm' });
      await expect(toolWindowTab(page, 'api-requests')).toHaveAttribute('aria-selected', 'true');
      await expect(toolWindowTab(page, 'workflows')).toHaveAttribute('aria-selected', 'false');
    } finally {
      await page.close();
    }
  });

  test('the popup’s home: a press on Workflows fronts it, on API Requests that one, and neither opens a second workspace tab', async () => {
    await serviceWorker.evaluate(
      async () =>
        new Promise<void>((resolve) => {
          chrome.storage.local.set({ onboardingCompleted: true }, () => resolve());
        }),
    );
    const page = await openWorkspace();
    const home = await context.newPage();
    try {
      await expect(toolWindowTab(page, 'api-requests')).toHaveAttribute('aria-selected', 'true');
      await home.goto(`chrome-extension://${extensionId}/popup.html`);
      await expect(home.locator('.oh-home')).toBeVisible();
      const workspaceTabs = (): number =>
        context.pages().filter((each) => each.url().includes('/workbench.html')).length;
      expect(workspaceTabs()).toBe(1);

      await home.locator('[data-companion="workflows"] > .oh-home-press').click();
      await expect(toolWindowTab(page, 'workflows')).toHaveAttribute('aria-selected', 'true');
      await expect(toolWindowTab(page, 'api-requests')).toHaveAttribute('aria-selected', 'false');

      await home.bringToFront();
      await home.locator('[data-pillar="api-requests"] .oh-home-card-face > .oh-home-press').click();
      await expect(toolWindowTab(page, 'api-requests')).toHaveAttribute('aria-selected', 'true');
      await expect(toolWindowTab(page, 'workflows')).toHaveAttribute('aria-selected', 'false');

      await home.bringToFront();
      await home.locator('.oh-home-open-workspace').click();
      await expect.poll(() => page.evaluate(() => document.visibilityState)).toBe('visible');
      expect(workspaceTabs()).toBe(1);
    } finally {
      await home.close();
      await page.close();
    }
  });

  test('the popup’s home: the plus beside Workflows opens a new workflow’s draft in the workspace', async () => {
    const page = await openWorkspace();
    const home = await context.newPage();
    try {
      await home.goto(`chrome-extension://${extensionId}/popup.html`);
      await home.locator('[data-companion="workflows"] .oh-home-create').click();

      await expect(page.getByTestId('wf-graph-add-step').filter({ visible: true }).first()).toBeVisible();
      await expect
        .poll(async () =>
          page.evaluate(() => {
            const el = document.activeElement;
            return el instanceof HTMLInputElement ? el.value : '';
          }),
        )
        .toMatch(/^New Workflow/);
    } finally {
      await home.close();
      await page.close();
    }
  });

  test('hash #/create-live-workflow opens a new workflow’s draft, its name ready to type over', async () => {
    const page = await openWorkspace('#/create-live-workflow');
    try {
      await expect(page.getByTestId('wf-graph-add-step').filter({ visible: true }).first()).toBeVisible();
      await expect
        .poll(async () =>
          page.evaluate(() => {
            const el = document.activeElement;
            return el instanceof HTMLInputElement ? el.value : '';
          }),
        )
        .toMatch(/^New Workflow/);
    } finally {
      await page.close();
    }
  });
});
