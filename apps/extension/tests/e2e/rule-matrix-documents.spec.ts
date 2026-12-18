/**
 * The rule matrix on a page's own document: each rule type that can act on the
 * address a tab goes to, with Debug mode off and on. The tab is sent to the
 * address, and what it shows, what reached the server and what the popup counts
 * on that page are read.
 *
 * What is right comes from the same table as `rule-matrix.spec.ts`, and so do
 * `OH_MATRIX_EXT` and `OH_MATRIX_OUT`. `OH_MATRIX_ONLY=<regex>` sends the tab
 * to the addresses of the cells whose id it finds; every rule stands all the
 * same. Needs the playground.
 */

import { expect, type Page, test } from '@playwright/test';
import {
  type Arrival,
  type Cell,
  CONDITIONS,
  type ConditionCase,
  cellOf,
  type Item,
  type Mode,
  type PageSaw,
  type Variant,
  variantNamed,
} from './fixtures/rule-matrix-cells';
import { countDue, faults, rowsOf, writeDown } from './fixtures/rule-matrix-judge';
import { forget, MatrixRig, readLog } from './fixtures/rule-matrix-rig';

const ONLY = process.env.OH_MATRIX_ONLY ? new RegExp(process.env.OH_MATRIX_ONLY, 'i') : undefined;
const MODES: Mode[] = ['plain', 'debug'];

/** Says so in the page, whether it comes before the page's text or after. */
const INJECTED = `(function say() {
  var said = document.getElementById('said');
  if (said) said.textContent = 'ran';
  else document.addEventListener('DOMContentLoaded', say);
})();`;

const INJECT: Variant = {
  name: 'inject, script',
  type: 'inject',
  plane: 'browser',
  isBeforeReply: false,
  isJudged: true,
  hows: ['page'],
  action: () => ({ injectType: 'script', code: INJECTED, source: 'code', position: 'head', bypassCSP: false }),
  changed: (plain) => ({ ...plain, said: 'ran' }),
};

const VARIANTS: Variant[] = [
  ...['header, override', 'header, append', 'header, remove', 'block', 'redirect', 'query param', 'reply, static'].map(
    variantNamed,
  ),
  INJECT,
];

/** A document is its own first party, so what a rule asks of the party is left to the requests of a page. */
const ASKED = ['pattern: text', 'request domain, and text', 'method', 'resource type', 'resource type, another'].map(
  (name) => CONDITIONS.find((condition) => condition.name === name) as ConditionCase,
);

const CELLS: Cell[] = VARIANTS.flatMap((variant) =>
  ASKED.map((condition) => cellOf({ group: 'documents', variant, condition, how: 'page', when: 'later' })),
);

let rig: MatrixRig;
let uids = new Map<string, string>();
const wrong: string[] = [];

test.describe.configure({ timeout: 600_000 });

test.beforeAll(async () => {
  test.setTimeout(120_000);
  rig = await MatrixRig.launch();
  uids = await rig.importRules(CELLS.flatMap(({ rule, judge }) => (judge ? [rule, judge] : [rule])));
  await rig.workbenchPage.waitForTimeout(3_000);
});

test.afterAll(async () => {
  await rig?.close();
});

/** A script put into a page comes a moment after the page has loaded, or never. */
const INJECT_MOMENT_MS = 1_500;

/** What the page says; where a script may be put into it, once that had its moment to come. */
async function saidBy(page: Page, isAwaited: boolean): Promise<string | undefined> {
  const until = Date.now() + (isAwaited ? INJECT_MOMENT_MS : 0);
  for (;;) {
    const said = await page.evaluate(() => document.getElementById('said')?.textContent ?? undefined);
    if (said === 'ran' || Date.now() >= until) return said;
    await page.waitForTimeout(100);
  }
}

/** Sends the tab to the address and says what it shows there. */
async function goTo(page: Page, { url }: Item, isInjected: boolean): Promise<PageSaw> {
  const startedAt = Date.now();
  try {
    await page.goto(url);
    const said = await saidBy(page, isInjected);
    return { at: 0, took: Date.now() - startedAt, said };
  } catch {
    return { at: 0, took: Date.now() - startedAt, error: 'the page did not open' };
  }
}

for (const mode of MODES) {
  test(`a rule on the page's own document, Debug mode ${mode === 'debug' ? 'on' : 'off'}`, async () => {
    const page = await rig.openTab(mode);
    const home = page.url();
    await page.bringToFront();
    for (const cell of CELLS.filter(({ id }) => !ONLY || ONLY.test(id))) {
      const uid = uids.get(cell.rule.name) ?? '';
      const seen: Record<string, PageSaw> = {};
      const log: Record<string, Arrival[]> = {};
      let count = 0;
      await forget();
      for (const { item, isTaken } of cell.probes) {
        // Each from a page that opened: a count is of the page a tab is on, and one the browser would not open is none.
        await page.goto(home);
        const saw = await goTo(page, item, cell.variant.type === 'inject');
        seen[item.key] = saw;
        // A page the browser would not open keeps the address it was sent to.
        const at = saw.error ? item.url : page.url();
        const due = isTaken && countDue(cell, mode) > 0 ? 1 : 0;
        count += (await rig.settledCounts(at, (counts) => (counts[uid] ?? 0) >= due))[uid] ?? 0;
      }
      Object.assign(log, await readLog());
      const rows = rowsOf([cell], mode, { seen, log, counts: {}, errors: [] }, () => count);
      writeDown(rows);
      wrong.push(...faults(rows));
    }
    await page.close();
  });
}

// Last and alone: a test that fails ends its browser.
test('every row is right', () => {
  expect(wrong).toEqual([]);
});
