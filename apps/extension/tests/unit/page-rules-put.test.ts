/**
 * What a page is given with its rules: the script and the relay where they are
 * missing, the relay first, so nothing a rule does is told to no one; and
 * nothing beside the list where there is nothing to do.
 */

import type { DelayRule, Rule } from '@openheaders/core/types';
import { installPageRules, updatePageRules } from '@openheaders/rule-engine/inject';
import { compilePageRuleList, type DeliveryResult } from '@openheaders/rule-engine/page-rules';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_RULES_FILES } from '@/background/page-rules-script';

const rule: DelayRule = {
  schemaVersion: 5,
  uid: 'slow',
  path: 'rules/r',
  name: 'R',
  type: 'delay',
  enabled: true,
  conditions: [{ uid: 'c0', type: 'url-filter', values: ['api.openheaders.io/'] }],
  action: { delayMs: 5 },
};
const listOf = (...rules: Rule[]) => compilePageRuleList(rules, { pageUrl: 'https://app.openheaders.io/' });

const executeScript = vi.mocked(chrome.scripting.executeScript) as unknown as ReturnType<typeof vi.fn>;
const RELAY = [PAGE_RULES_FILES.relay];
const SCRIPT = [PAGE_RULES_FILES.list, PAGE_RULES_FILES.requests];

/** What went into the page, in order; a file is there a moment after it was asked for. */
let given: unknown[];
function openPage(had: DeliveryResult | null): void {
  given = [];
  executeScript.mockReset();
  executeScript.mockImplementation(async ({ files }: { files?: string[] }) => {
    if (files) await new Promise((resolve) => setTimeout(resolve, files.length === 1 ? 5 : 0));
    given.push(files ?? 'list');
    return [{ result: files ? null : had }];
  });
}

beforeEach(() => openPage(null));

describe('a page that is open', () => {
  it.each<[string, DeliveryResult | null, unknown[]]>([
    ['nothing of ours', null, ['list', RELAY, SCRIPT]],
    ['neither script nor relay', { isTaken: false, isHeard: false }, ['list', RELAY, SCRIPT]],
    ['a script no relay hears, as the debugger puts there', { isTaken: true, isHeard: false }, ['list', RELAY]],
    ['a script without a part its rules ask for', { isTaken: false, isHeard: true }, ['list', SCRIPT]],
    ['both', { isTaken: true, isHeard: true }, ['list']],
  ])('with %s is given what is missing', async (_what, had, expected) => {
    openPage(had);
    await updatePageRules(1, listOf(rule), PAGE_RULES_FILES);
    expect(given).toEqual(expected);
  });

  it('is given the list alone where no rule acts', async () => {
    await updatePageRules(1, listOf(), PAGE_RULES_FILES);
    expect(given).toEqual(['list']);
  });
});

it('a page that opens is given the script after its relay', async () => {
  await installPageRules(1, listOf(rule), PAGE_RULES_FILES);
  expect(given.filter((each) => each !== 'list')).toEqual([RELAY, SCRIPT]);
  const worlds = executeScript.mock.calls.map(([{ files, world }]) => [files?.[0], world]);
  expect(worlds).toContainEqual([PAGE_RULES_FILES.relay, undefined]);
  expect(worlds).toContainEqual([PAGE_RULES_FILES.list, 'MAIN']);
});
