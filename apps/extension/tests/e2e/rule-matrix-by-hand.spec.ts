/**
 * The rule matrix by hand: what a person does with a rule, done in the Workbench
 * itself, once for each rule type. The rule is made in its editor and saved into a
 * collection, switched off and on, edited, paused with its collection, and
 * deleted, while a page is open that it acts in; after each step the page asks
 * again. Then the DevTools panel is asked which rule a request met.
 *
 * `OH_MATRIX_EXT=<built extension>` runs it on another build. Needs the playground.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import { type Arrival, type How, type Item, PAGE_HOST, type PageSaw } from './fixtures/rule-matrix-cells';
import { forget, MatrixRig, plan, readLog } from './fixtures/rule-matrix-rig';

const COLLECTION = 'By hand';
const MODIFIER = process.platform === 'darwin' ? 'Meta' : 'Control';

interface Saw {
  page: PageSaw | undefined;
  arrivals: readonly Arrival[];
}

interface Recipe {
  /** As the menu of rule types says it. */
  menu: string;
  how: How;
  /** Fills the editor's action; `value` is what the rule puts in. */
  fill(editor: Page, value: string): Promise<void>;
  /** Puts another value in. */
  edit(editor: Page, value: string): Promise<void>;
  /** What the rule made of the request; `undefined` where it did nothing. */
  made(saw: Saw): string | undefined;
  /** What there is to see of it where that is not the value itself. */
  shows?(value: string): string;
  /** How often it acts on one request, where that is not once: a rule on every message acts on each. */
  actsPerRequest?: number;
  /** It acts only on a tab in Debug mode. */
  isDebugAlone?: true;
}

let rig: MatrixRig;
let editor: Page;

const said = ({ page }: Saw): string | undefined => {
  try {
    const { said: what } = JSON.parse(page?.text ?? '') as { said?: string };
    return what === 'plain' || what === 'locked' ? undefined : what;
  } catch {
    return undefined;
  }
};

async function typeInto(field: Locator, text: string): Promise<void> {
  await field.click();
  await editor.keyboard.press(`${MODIFIER}+A`);
  await editor.keyboard.press('Backspace');
  await editor.keyboard.insertText(text);
}

const field = (placeholder: string): Locator =>
  editor.locator(`[data-placeholder="${placeholder}"]`).filter({ visible: true }).first();

async function fillCode(text: string): Promise<void> {
  await typeInto(editor.locator('.monaco-editor').filter({ visible: true }).first(), text);
}

const press = (name: string | RegExp): Promise<void> =>
  editor.getByRole('button', { name }).filter({ visible: true }).first().click();

const reply = (value: string): string => `{"said":"${value}"}`;

const RECIPES: Recipe[] = [
  {
    menu: 'Modify Headers',
    how: 'fetch',
    async fill(_, value) {
      await press(/Add action$/);
      await typeInto(field('Header Name'), 'X-Made');
      await typeInto(field('Header Value'), value);
    },
    edit: (_, value) => typeInto(field('Header Value'), value),
    made: ({ arrivals }) => arrivals[0]?.headers['x-made'],
  },
  {
    menu: 'Modify API Request Body',
    how: 'fetch',
    fill: (_, value) => fillCode(reply(value)),
    edit: (_, value) => fillCode(reply(value)),
    made: ({ arrivals }) => (arrivals[0]?.body === 'plain' ? undefined : arrivals[0]?.body.replace(/\s/g, '')),
    shows: reply,
  },
  {
    menu: 'Modify API Response',
    how: 'xhr',
    fill: (_, value) => fillCode(reply(value)),
    edit: (_, value) => fillCode(reply(value)),
    made: said,
  },
  {
    menu: 'Modify Query Params',
    how: 'fetch',
    async fill(_, value) {
      await press(/Add action$/);
      await typeInto(field('Param Name'), 'made');
      await typeInto(field('Param Value'), value);
    },
    edit: (_, value) => typeInto(field('Param Value'), value),
    made: ({ arrivals }) => /[?&]made=(\w+)/.exec(arrivals[0]?.path ?? '')?.[1],
  },
  {
    menu: 'Modify WebSocket Messages',
    actsPerRequest: 2,
    how: 'ws',
    fill: (_, value) => fillCode(value),
    edit: (_, value) => fillCode(value),
    made: ({ page }) => page?.messages?.find((message) => message !== 'plain' && !message.startsWith('echo:')),
  },
  {
    menu: 'Modify Server-Sent Events',
    actsPerRequest: 2,
    how: 'sse',
    fill: (_, value) => fillCode(value),
    edit: (_, value) => fillCode(value),
    made: ({ page }) => page?.messages?.find((message) => message !== 'plain' && message !== 'last'),
  },
  {
    menu: 'Block Requests',
    how: 'fetch',
    fill: async () => undefined,
    edit: async () => undefined,
    made: ({ page, arrivals }) => (page?.error && arrivals.length === 0 ? 'blocked' : undefined),
    shows: () => 'blocked',
  },
  {
    menu: 'Redirect Requests',
    how: 'fetch',
    fill: (_, value) => typeInto(redirectTarget(), `http://${PAGE_HOST}/matrix/c/echo/hand/moved-${value}`),
    edit: (_, value) => typeInto(redirectTarget(), `http://${PAGE_HOST}/matrix/c/echo/hand/moved-${value}`),
    made: ({ arrivals }) => /moved-(\w+)$/.exec(arrivals[0]?.path ?? '')?.[1],
  },
  {
    menu: 'Delay Requests',
    how: 'fetch',
    fill: () => setDelay('700'),
    edit: () => setDelay('1100'),
    made: ({ page }) => {
      const took = page?.took ?? 0;
      return took >= 1_080 ? 'anew' : took >= 680 ? 'ran' : undefined;
    },
  },
  {
    menu: 'Answer Auth Challenge',
    how: 'fetch',
    isDebugAlone: true,
    async fill() {
      await typeInto(field('e.g. dev-user or {{env.PROXY_USER}}'), 'matrix');
      await typeInto(field('e.g. {{vault.STAGING_PW}}'), 'open');
    },
    edit: async () => undefined,
    made: ({ page }) => (page?.status === 200 ? 'let in' : undefined),
    shows: () => 'let in',
  },
];

function redirectTarget(): Locator {
  return editor.locator('[data-placeholder]').filter({ visible: true }).first();
}

async function setDelay(ms: string): Promise<void> {
  const knob = editor.getByRole('combobox').filter({ visible: true }).first();
  await knob.click();
  await editor.keyboard.press(`${MODIFIER}+A`);
  await editor.keyboard.insertText(ms);
  await editor.keyboard.press('Enter');
}

/** A new rule of the type, in its editor. */
async function newRule(menu: string): Promise<void> {
  const head = editor.getByRole('button', { name: /RULES/ }).filter({ visible: true }).first();
  await head.hover();
  await head.locator('.anticon-plus').click();
  const type = editor.getByRole('menuitem', { name: menu }).filter({ visible: true }).first();
  await type.click();
  const blank = editor
    .getByRole('menuitem', { name: /^Blank/ })
    .filter({ visible: true })
    .first();
  if (await blank.isVisible().catch(() => false)) await blank.click();
}

/** The breadcrumb takes the name of a new rule. */
async function nameIt(name: string): Promise<void> {
  const crumb = editor.locator('input:focus');
  await crumb.fill(name);
  await crumb.press('Enter');
}

async function setPattern(pattern: string): Promise<void> {
  await press(/Add condition$/);
  const rows = editor.locator('.ant-select').filter({ hasText: 'Request Domains' }).filter({ visible: true });
  await rows.first().click();
  await editor.locator('.ant-select-item-option').filter({ hasText: 'URL Pattern' }).filter({ visible: true }).click();
  await typeInto(field('*://api.openheaders.com/*'), pattern);
}

const save = (): Promise<void> => press(/Save$/);

async function saveInto(collection: string): Promise<void> {
  await save();
  const dialog = editor.getByRole('dialog').filter({ hasText: 'Save to' }).filter({ visible: true }).first();
  await dialog.getByRole('option').filter({ hasText: collection }).click();
  await dialog.getByRole('button', { name: /Save$/ }).click();
  await expect(dialog).toBeHidden();
}

const row = (name: string): Locator =>
  editor.locator('[data-item-id]').filter({ hasText: name }).filter({ visible: true }).first();

async function unfold(name: string, child: string): Promise<void> {
  const head = editor.getByRole('button', { name: /RULES/ }).filter({ visible: true }).first();
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
  if (
    !(await row(child)
      .isVisible()
      .catch(() => false))
  )
    await row(name).locator('.rules-sidebar-item-caret').click();
  await expect(row(child)).toBeVisible();
}

test.beforeAll(async () => {
  test.setTimeout(120_000);
  rig = await MatrixRig.launch();
  editor = rig.workbenchPage;
  await rig.workbench.seedCollection(COLLECTION);
  // The rig left the Workbench for a page that shows nothing; here it is the point.
  await editor.goto(`chrome-extension://${rig.extensionId}/workbench.html`);
  await editor.waitForFunction(() => (document.getElementById('root')?.children.length ?? 0) > 0);
  await rig.workbench.collapseRightSidebar();
});

test.afterAll(async () => {
  await rig?.close();
});

for (const [at, recipe] of RECIPES.entries()) {
  test(`${recipe.menu}: made, switched, edited, paused and deleted by hand`, async () => {
    test.setTimeout(150_000);
    const name = `by hand ${at}`;
    const token = `hand${at}z`;
    const page = await rig.openTab(recipe.isDebugAlone ? 'debug' : 'plain');
    const id = `hand-${at}`;
    await plan(id, []);
    const url = `http://${PAGE_HOST}/matrix/page/${id}`;
    await page.goto(url);
    const as = recipe.isDebugAlone ? 'login' : recipe.how === 'ws' ? 'socket' : recipe.how === 'sse' ? 'sse' : 'echo';
    let asked = 0;
    const ask = async (): Promise<string | undefined> => {
      asked += 1;
      // A browser that was let in sends the password by itself from then on:
      // each login is asked of a place of its own, so each is challenged.
      const key = recipe.isDebugAlone ? `hand-${asked}` : 'hand';
      const item: Item = {
        key,
        from: 'page',
        when: 'later',
        how: recipe.how,
        url: `http://${PAGE_HOST}/matrix/c/${as}/${key}/${token}`,
        method: 'POST',
        headers: { Accept: 'text/plain' },
        body: 'plain',
      };
      await forget();
      const seen = await page.evaluate(async (wanted) => {
        const { matrix } = window as unknown as {
          matrix: { seen: Record<string, PageSaw>; askAll(items: unknown[]): Promise<void> };
        };
        await matrix.askAll([wanted]);
        return matrix.seen;
      }, item);
      return recipe.made({ page: seen[key], arrivals: (await readLog())[key] ?? [] });
    };
    const shows = recipe.shows ?? ((value: string) => value);
    const nothing = async (): Promise<void> => {
      await expect.poll(ask, { timeout: 12_000 }).toBeUndefined();
    };
    const ran = async (value: string): Promise<void> => {
      await expect.poll(ask, { timeout: 12_000 }).toBe(shows(value));
    };
    const uid = async (): Promise<string> => {
      const { rules } = await rig.workbench.rpc<{ rules: { uid: string; name: string }[] }>('getLocalRules');
      return rules.find((rule) => rule.name === name)?.uid ?? '';
    };

    // A challenge no rule answers opens the browser's own dialog: there it is asked only with the rule on.
    if (!recipe.isDebugAlone) await nothing();
    await test.step('made in the editor', async () => {
      await editor.bringToFront();
      await newRule(recipe.menu);
      await nameIt(name);
      await recipe.fill(editor, 'ran');
      await setPattern(`/${token}`);
      await saveInto(COLLECTION);
      // The browser's own dialog answers a challenge asked before the rule is there, and stays.
      if (recipe.isDebugAlone) await editor.waitForTimeout(3_000);
      await ran('ran');
    });
    await test.step('counted once for each request', async () => {
      await page.bringToFront();
      await page.reload();
      expect(await ask()).toBe(shows('ran'));
      expect(await ask()).toBe(shows('ran'));
      const made = await uid();
      await expect
        .poll(async () => (await rig.counts(url))[made], { timeout: 5_000 })
        .toBe(2 * (recipe.actsPerRequest ?? 1));
      await editor.bringToFront();
    });
    if (recipe.isDebugAlone) {
      await page.close();
      return;
    }
    await test.step('switched off and on', async () => {
      const onOff = editor
        .getByRole('switch')
        .filter({ hasText: /Enabled|Disabled/ })
        .filter({ visible: true });
      await onOff.click();
      await nothing();
      await onOff.click();
      await ran('ran');
    });
    await test.step('edited and saved', async () => {
      if (recipe.shows?.('anew') === recipe.shows?.('ran') && recipe.shows) return;
      await recipe.edit(editor, 'anew');
      await save();
      await ran('anew');
    });
    const last = recipe.shows && recipe.shows('anew') === recipe.shows('ran') ? 'ran' : 'anew';
    await test.step('paused with its collection, and resumed', async () => {
      await unfold(COLLECTION, name);
      await row(COLLECTION).dblclick();
      await press(/Pause$/);
      await nothing();
      await press(/Resume$/);
      await ran(last);
    });
    await test.step('deleted', async () => {
      await unfold(COLLECTION, name);
      await row(name).hover();
      await row(name).locator('.rules-sidebar-item-menu').click();
      await editor
        .getByRole('menuitem', { name: /Delete$/ })
        .filter({ visible: true })
        .click();
      const confirm = editor
        .getByRole('dialog')
        .filter({ visible: true })
        .getByRole('button', { name: /Delete/ });
      await confirm.click();
      await nothing();
      await expect(row(name)).toBeHidden();
    });
    await page.close();
  });
}
