/**
 * The rule matrix over time: each rule type on a page that is open while the rule
 * comes, is edited, is switched off and on, while all rules are paused and go on,
 * and is deleted; on a page taken into Debug mode while open, and let go; on a page
 * whose opening is what wakes the extension's worker; and two rules at once on one
 * request.
 *
 * What is right comes from the same table as `rule-matrix.spec.ts`, and so do
 * `OH_MATRIX_EXT` and `OH_MATRIX_OUT`. Needs the playground.
 */

import { expect, type Page, test } from '@playwright/test';
import {
  type Cell,
  cellOf,
  differenceOf,
  type Facts,
  factsOf,
  type How,
  type Item,
  knownLimit,
  type Mode,
  PAGE_HOST,
  type PageSaw,
  plainFacts,
  type RuleSpec,
  VARIANTS,
  type Variant,
} from './fixtures/rule-matrix-cells';
import { effectOf, type Row, writeDown } from './fixtures/rule-matrix-judge';
import { forget, listenToConsole, MatrixRig, plan, readLog, type Told } from './fixtures/rule-matrix-rig';

const MODES: Mode[] = ['plain', 'debug'];
const RULE_ARRIVES_MS = 3_000;

let rig: MatrixRig;
const wrong: string[] = [];

test.describe.configure({ timeout: 300_000 });

test.beforeAll(async () => {
  test.setTimeout(120_000);
  rig = await MatrixRig.launch();
});

test.afterAll(async () => {
  await rig?.close();
});

/** One cell per variant, in the first way it can be asked. */
const oneEach = (group: string, variants: readonly Variant[] = VARIANTS): Cell[] =>
  variants.map((variant) => cellOf({ group, variant, how: variant.hows[0] as How }));

const itemsOf = (cells: readonly Cell[]): Item[] => cells.flatMap(({ probes }) => probes.map(({ item }) => item));

/** Has the open page send `items` now. */
async function ask(page: Page, items: readonly Item[]): Promise<Pick<Told, 'seen' | 'log'>> {
  await forget();
  const seen = await page.evaluate(async (wanted) => {
    const { matrix } = window as unknown as {
      matrix: { seen: Record<string, PageSaw>; askAll(items: unknown[]): Promise<void> };
    };
    await matrix.askAll(wanted);
    return matrix.seen;
  }, items as Item[]);
  return { seen, log: await readLog() };
}

async function openPage(mode: Mode, id: string): Promise<{ page: Page; url: string }> {
  const page = await rig.openTab(mode);
  await plan(id, []);
  const url = `http://${PAGE_HOST}/matrix/page/${id}`;
  await page.goto(url);
  await page.waitForFunction(() => 'matrixDone' in window);
  return { page, url };
}

/** Judges one step of a page's life: `isStanding` says whether the rules are there. */
function judge(
  step: string,
  mode: Mode,
  cells: readonly Cell[],
  told: Pick<Told, 'seen' | 'log'>,
  isStanding: boolean,
) {
  const rows = cells.flatMap((cell) =>
    cell.probes.map((probe, at): Row => {
      const asked = { ...probe, isTaken: probe.isTaken && isStanding };
      const { effect, note } = effectOf(cell, asked, told);
      const isRight = effect === (asked.isTaken ? 'ran' : 'plain');
      const limit = asked.isTaken ? knownLimit(cell, mode) : undefined;
      if (!isRight && !limit) wrong.push(`${mode} · ${step} · ${cell.variant.name} · ${at}: ${effect} (${note})`);
      return {
        id: `${step} · ${cell.id}`,
        group: step,
        variant: cell.variant.name,
        condition: cell.condition,
        how: cell.how,
        from: cell.from,
        when: cell.when,
        mode,
        probe: at,
        isTaken: asked.isTaken,
        effect,
        isRight,
        ...(limit ? { limit } : {}),
        ...(isRight ? {} : { note }),
      };
    }),
  );
  writeDown(rows);
}

for (const mode of MODES) {
  const named = `Debug mode ${mode === 'debug' ? 'on' : 'off'}`;

  test(`a rule comes to an open page, is switched, paused and deleted there, ${named}`, async () => {
    const cells = oneEach(`life-${mode}`);
    const items = itemsOf(cells);
    const { page } = await openPage(mode, `life-${mode}`);
    const errors = listenToConsole(page);
    const step = async (name: string, isStanding: boolean): Promise<void> => {
      await page.waitForTimeout(RULE_ARRIVES_MS);
      judge(name, mode, cells, await ask(page, items), isStanding);
    };

    await step('before the rule', false);
    const uids = [...(await rig.importRules(cells.map(({ rule }) => rule))).values()];
    await step('the rule came', true);
    await rig.setFields(uids.map((uid) => ({ uid, path: 'enabled', value: false })));
    await step('switched off', false);
    await rig.setFields(uids.map((uid) => ({ uid, path: 'enabled', value: true })));
    await step('switched on', true);
    await rig.setPaused(true);
    await step('paused', false);
    await rig.setPaused(false);
    await step('resumed', true);
    await rig.deleteRules(uids);
    await step('deleted', false);
    if (errors.stop().length > 0) wrong.push(`${mode} · life: the page's console said ${errors.stop().join(' | ')}`);
    await page.close();
  });

  test(`a rule edited while the page is open does the new thing and no more the old, ${named}`, async () => {
    const edits: Array<{ variant: string; path: string; value: unknown; facts: Facts }> = [
      {
        variant: 'request body, static',
        path: 'action.requestBody',
        value: 'anew',
        facts: { sentBody: 'anew', echoed: 'anew' },
      },
      { variant: 'reply, static', path: 'action.responseBody', value: '{"said":"anew"}', facts: { said: 'anew' } },
      { variant: 'mock, static', path: 'action.responseBody', value: '{"said":"anew"}', facts: { said: 'anew' } },
      { variant: 'socket, modify', path: 'action.payload', value: 'anew', facts: { messages: ['anew', 'echo:ask'] } },
      { variant: 'stream, modify', path: 'action.payload', value: 'anew', facts: { messages: ['anew', 'last'] } },
      { variant: 'redirect', path: 'enabled', value: true, facts: {} },
    ];
    const cells = oneEach(
      `edit-${mode}`,
      edits.map(({ variant }) => VARIANTS.find(({ name }) => name === variant) as Variant),
    );
    const { page } = await openPage(mode, `edit-${mode}`);
    const uids = await rig.importRules(cells.map(({ rule }) => rule));
    await page.waitForTimeout(RULE_ARRIVES_MS);
    judge('before the edit', mode, cells, await ask(page, itemsOf(cells)), true);
    await rig.setFields(
      edits.map(({ path, value }, at) => ({ uid: uids.get(cells[at]?.rule.name ?? '') as string, path, value })),
    );
    await page.waitForTimeout(RULE_ARRIVES_MS);
    const told = await ask(page, itemsOf(cells));
    cells.forEach((cell, at) => {
      const { item } = cell.probes[0] as Cell['probes'][number];
      const due = { ...cell.variant.changed(plainFacts(item), item.how), ...edits[at]?.facts };
      const note = differenceOf(due, factsOf(item, told.seen[item.key], told.log[item.key] ?? []));
      if (note) wrong.push(`${mode} · edited · ${cell.variant.name}: ${note}`);
    });
    await rig.deleteRules([...uids.values()]);
    await page.close();
  });

  test(`a page whose opening wakes the worker meets its rules from its first request on, ${named}`, async () => {
    const cells = oneEach(`asleep-${mode}`);
    const uids = await rig.importRules(cells.map(({ rule }) => rule));
    const page = await rig.openTab(mode);
    await page.waitForTimeout(RULE_ARRIVES_MS);
    // A tab in the debugger holds its worker: let go by force it is another matter.
    if (mode === 'plain') await rig.stopWorker(page);
    const id = `asleep-${mode}`;
    await forget();
    await plan(id, itemsOf(cells));
    await page.goto(`http://${PAGE_HOST}/matrix/page/${id}`);
    await page.waitForFunction(() => 'matrixDone' in window, undefined, { timeout: 20_000 });
    const seen = await page.evaluate(
      () => (window as unknown as { matrix: { seen: Record<string, PageSaw> } }).matrix.seen,
    );
    judge(
      mode === 'plain' ? 'the worker asleep' : 'the worker awake',
      mode,
      cells,
      { seen, log: await readLog() },
      true,
    );
    await rig.workbenchPage.reload();
    await rig.deleteRules([...uids.values()]);
    await page.close();
  });
}

test('a page is taken into Debug mode while open, and let go', async () => {
  const cells = oneEach('taken');
  const items = itemsOf(cells);
  const uids = await rig.importRules(cells.map(({ rule }) => rule));
  await rig.workbenchPage.waitForTimeout(RULE_ARRIVES_MS);
  const { page, url } = await openPage('plain', 'taken');
  judge('not yet taken', 'plain', cells, await ask(page, items), true);
  await rig.setDebugMode(url, true);
  await page.waitForTimeout(1_000);
  judge('taken while open', 'debug', cells, await ask(page, items), true);
  await page.reload();
  await page.waitForFunction(() => 'matrixDone' in window);
  judge('loaded anew in Debug mode', 'debug', cells, await ask(page, items), true);
  await rig.setDebugMode(url, false);
  await page.waitForTimeout(1_000);
  judge('let go while open', 'plain', cells, await ask(page, items), true);
  await rig.deleteRules([...uids.values()]);
  await page.close();
});

// ── Two rules on one request ─────────────────────────────────────

const PAIRED = [
  'header, override',
  'header, of the reply',
  'header, merge',
  'header, merge into the reply',
  'block',
  'redirect',
  'query param',
  'delay',
  'request body, static',
  'request body, scripted',
  'reply, static',
  'reply, scripted',
  'mock, static',
].map((name) => VARIANTS.find((variant) => variant.name === name) as Variant);

const isAtNetworkLayer = ({ name }: Variant): boolean => /^(request body|reply|mock)/.test(name);

/** Why two rules are known not to act both, in Debug mode. */
function knownPairLimit(a: Variant, b: Variant, mode: Mode): string | undefined {
  if (mode !== 'debug') return undefined;
  if (isAtNetworkLayer(a) && isAtNetworkLayer(b))
    return 'in Debug mode one rule of the network layer acts on a request';
  const other = a.type === 'redirect' ? b : b.type === 'redirect' ? a : undefined;
  return other && isAtNetworkLayer(other)
    ? 'in Debug mode the browser redirects before the network layer sees the request'
    : undefined;
}

const isAtServer = ({ name }: Variant): boolean =>
  /^header, (override|merge)$|^redirect$|^query param$|^request body/.test(name);

/** What two rules together make of a request; `undefined` where the order of two alike decides, which is no promise. */
function together(a: Variant, b: Variant, plain: Facts, how: How): Facts | undefined {
  const both = [a, b];
  const has = (name: string): Variant | undefined => both.find((each) => each.name.startsWith(name));
  if (a.type === b.type && a.type !== 'header') return undefined;
  if (has('reply') && has('mock')) return undefined;
  if (has('delay') && has('mock')) return undefined;
  // Both send the request on to another address, and the browser takes one of them first.
  if (has('redirect') && has('query param')) return undefined;
  const block = has('block');
  if (block) return block.changed(plain, how);
  const mock = has('mock');
  const other = both.find((each) => each !== mock) as Variant;
  if (mock && (isAtServer(other) || other.name === 'header, of the reply')) return mock.changed(plain, how);
  // The request goes to another address, which the header rule does not name.
  if (has('redirect') && has('header, o')) return has('redirect')?.changed(plain, how);
  // What makes the reply's body goes last: it says what the page reads of it.
  const [first, last] = /^(reply|mock)/.test(a.name) ? [b, a] : [a, b];
  const made = last.changed(first.changed(plain, how), how);
  return mock && other.name === 'header, merge into the reply' ? { ...made, flag: 'ran' } : made;
}

test('two rules on one request each do their part', async () => {
  test.setTimeout(400_000);
  const pairs = PAIRED.flatMap((a, at) => PAIRED.slice(at + 1).map((b): [Variant, Variant] => [a, b])).flatMap(
    ([a, b], at) => {
      const how = (['fetch', 'xhr', 'request'] as const)[at % 3] as How;
      const cell = cellOf({ group: `pair ${a.name} + ${b.name}`, variant: a, how });
      const { item } = cell.probes[0] as Cell['probes'][number];
      const due = together(a, b, plainFacts(item), how);
      if (!due) return [];
      const redirectTo = `http://${PAGE_HOST}/matrix/c/echo/${item.key}/moved`;
      const ruleOf = (variant: Variant): RuleSpec => ({
        ...cell.rule,
        name: `${cell.rule.name} · ${variant.name}`,
        type: variant.type,
        action: variant.type === 'redirect' ? { redirectTo } : variant.action(how),
      });
      return [{ a, b, item, due, rules: [ruleOf(a), ruleOf(b)] }];
    },
  );
  const uids = await rig.importRules(pairs.flatMap(({ rules }) => rules));
  await rig.workbenchPage.waitForTimeout(RULE_ARRIVES_MS);
  for (const mode of MODES) {
    const { page } = await openPage(mode, `pairs-${mode}`);
    for (let from = 0; from < pairs.length; from += 24) {
      const part = pairs.slice(from, from + 24);
      const told = await ask(
        page,
        part.map(({ item }) => item),
      );
      const rows = part.map(({ a, b, item, due }): Row => {
        const note = differenceOf(due, factsOf(item, told.seen[item.key], told.log[item.key] ?? []));
        const limit = note ? knownPairLimit(a, b, mode) : undefined;
        if (note && !limit) wrong.push(`${mode} · ${a.name} + ${b.name} · ${item.how}: ${note}`);
        return {
          id: `pair · ${a.name} + ${b.name}`,
          group: 'two rules',
          variant: `${a.name} + ${b.name}`,
          condition: 'pattern: text',
          how: item.how,
          from: 'page',
          when: 'later',
          mode,
          probe: 0,
          isTaken: true,
          effect: note ? 'other' : 'ran',
          isRight: note === '',
          ...(limit ? { limit } : {}),
          ...(note ? { note } : {}),
        };
      });
      writeDown(rows);
    }
    await page.close();
  }
  await rig.deleteRules([...uids.values()]);
});

// Last and alone: a test that fails ends its browser.
test('every row is right', () => {
  expect(wrong).toEqual([]);
});
