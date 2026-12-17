/**
 * The whole matrix of rules: every type in every variant, under every condition,
 * asked in every way a page can ask, at each moment of a page, from frames and a
 * worker, in Debug mode and out of it, before the rule came and after it went.
 *
 * What is right is worked out from the rule itself (`fixtures/rule-matrix-cells`),
 * and for what the browser can do the browser is the judge: a header rule with the
 * same conditions stands beside the rule under test. Of each request it is asked
 * what the page was told, what reached the server, how often the popup counts it,
 * and that one no rule takes is left alone and not held.
 *
 * The same matrix runs on another build: `OH_MATRIX_EXT=<built extension>`.
 * `OH_MATRIX_OUT=<file>` adds every row to it, for a table of two builds.
 * `OH_MATRIX_ONLY=<regex>` keeps the cells whose id it finds.
 *
 * Needs the playground, which serves every host the rules name.
 */

import { expect, type Page, test } from '@playwright/test';
import { type Cell, conditionCells, leavingCells, type Mode, placeCells, wayCells } from './fixtures/rule-matrix-cells';
import { countDue, faults, type Row, rowsOf, writeDown } from './fixtures/rule-matrix-judge';
import { EXTENSION_PATH, MatrixRig, readLog } from './fixtures/rule-matrix-rig';

const ONLY = process.env.OH_MATRIX_ONLY ? new RegExp(process.env.OH_MATRIX_ONLY, 'i') : undefined;
const PER_PAGE = 24;
const MODES: Mode[] = ['plain', 'debug'];

let rig: MatrixRig | undefined;
function hands(): MatrixRig {
  if (!rig) throw new Error('no browser is open');
  return rig;
}
/** A cell's rule and the judge beside it, by their names. */
let uids = new Map<string, string>();
const wrong: string[] = [];

const wanted = (cells: Cell[]): Cell[] => (ONLY ? cells.filter(({ id }) => ONLY.test(id)) : cells);
const GROUPS = {
  conditions: wanted(conditionCells()),
  ways: wanted(wayCells()),
  places: wanted(placeCells()),
  leaving: wanted(leavingCells()),
};

/** Pages of requests, the rules of which stand already. */
async function runCells(page: Page, mode: Mode, cells: readonly Cell[], isCounted = true): Promise<Row[]> {
  const rows: Row[] = [];
  await page.bringToFront();
  for (let from = 0; from < cells.length; from += PER_PAGE) {
    const part = cells.slice(from, from + PER_PAGE);
    const items = part.flatMap(({ probes }) => probes.map(({ item }) => item));
    const settled = (counts: Record<string, number>): boolean =>
      part.every((cell) => (counts[uids.get(cell.rule.name) ?? ''] ?? 0) >= countDue(cell, mode));
    const told = await hands().send(page, `${part[0]?.group}-${mode}-${from}`, items, isCounted ? settled : () => true);
    if (part[0]?.group === 'leaving') {
      await page.goto('about:blank');
      await page.waitForTimeout(300);
      told.log = await readLog();
    }
    const countOf = isCounted ? (cell: Cell): number => told.counts[uids.get(cell.rule.name) ?? ''] ?? 0 : undefined;
    const made = rowsOf(part, mode, told, countOf);
    if (told.errors.length > 0) console.log(`   the page's console, ${part[0]?.group} ${mode} ${from}:`, told.errors);
    rows.push(...made);
    writeDown(made);
  }
  return rows;
}

test.describe.configure({ mode: 'default', timeout: 900_000 });

/** A rule written costs the more the more stand, so the matrix is given browsers of a few hundred each. */
const PER_BROWSER = 300;

/** A browser in which the rules of `cells` stand. */
async function open(cells: readonly Cell[]): Promise<void> {
  rig = await MatrixRig.launch();
  uids = await rig.importRules(cells.flatMap(({ rule, judge }) => (judge ? [rule, judge] : [rule])));
  await rig.workbenchPage.waitForTimeout(3_000);
}

test.beforeAll(() => {
  console.log(`the build under test: ${EXTENSION_PATH}`);
});

test.afterEach(async () => {
  await rig?.close();
  rig = undefined;
});

for (const [group, cells] of Object.entries(GROUPS)) {
  for (let from = 0; from < cells.length; from += PER_BROWSER) {
    const part = cells.slice(from, from + PER_BROWSER);
    test(`${group}, ${from + 1} to ${from + part.length} of ${cells.length}`, async () => {
      await open(part);
      for (const mode of MODES) {
        const startedAt = Date.now();
        const page = await hands().openTab(mode);
        const rows = await runCells(page, mode, part, group !== 'leaving');
        await page.close();
        console.log(`   ${mode}: ${rows.length} requests in ${Math.round((Date.now() - startedAt) / 1000)} s`);
        wrong.push(...faults(rows));
      }
    });
  }
}

// Last and alone: a test that fails ends its browser, and the matrix stands in one.
test('every row is right', () => {
  expect(wrong).toEqual([]);
});
